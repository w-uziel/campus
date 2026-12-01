import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { currentSession, type LaunchSession } from "@/lib/lti/auth";
import { getConfig, LtiError, SESSION_COOKIE, type LtiConfig } from "@/lib/lti/config";
import { cookie, field, HEADERS, readCookie } from "@/lib/lti/http";
import { createStore, digest, isToken, randomToken, type Store } from "@/lib/lti/store";
import { apiConfig, jsonGet, tokenRequest, type ApiConfig, type ApiToken } from "./client";

const FLOW_TTL = 600;
const CONNECTION_TTL = 30 * 86400;
export function ownerKey(session: LaunchSession) { return digest(JSON.stringify([session.issuer, session.clientId, session.deploymentId, session.subject])); }
export function seal(value: unknown, config: ApiConfig, owner: string) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", Buffer.from(config.encryptionKey, "base64url"), iv);
  cipher.setAAD(Buffer.from(owner));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(b => b.toString("base64url")).join(".");
}
export function unseal<T>(value: string, config: ApiConfig, owner: string): T {
  try {
    const parts = value.split("."); if (parts.length !== 3) throw new Error();
    const [iv, tag, ciphertext] = parts.map(v => Buffer.from(v, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", Buffer.from(config.encryptionKey, "base64url"), iv);
    decipher.setAAD(Buffer.from(owner)); decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8"));
  } catch { throw new LtiError(401, "Please reconnect your Schoology account."); }
}
export async function context(request: Request) {
  const lti = getConfig(), store = createStore(lti);
  const session = await currentSession(request, lti, store);
  if (!session) throw new LtiError(401, "Launch School View from Schoology before connecting your data.");
  return { lti, store, session, api: apiConfig(), owner: ownerKey(session) };
}
export type Context = Awaited<ReturnType<typeof context>>;
type Flow = { request: ApiToken; sessionHash: string; browserHash: string; createdAt: number };
export type Connection = { credentials: ApiToken; uid: string; createdAt: number; expiresAt: number };
export const apiFlowCookie = (state: string) => `__Host-schoolview-api-${state}`;
export function apiUserId(session: LaunchSession) {
  // LTI sub is opaque in real Schoology launches. The custom parameter is added
  // only after Schoology's JWT signature and deployment have been verified.
  const signed = session.schoologyUserId;
  if (signed !== undefined) {
    if (/^[1-9]\d{0,31}$/.test(signed)) return signed;
    throw new LtiError(403, "The signed Schoology API user identifier is invalid.");
  }
  // Preserve compatibility for platforms whose signed subject already is the UID.
  if (/^[1-9]\d{0,31}$/.test(session.subject)) return session.subject;
  throw new LtiError(409, "This launch is missing Schoology's signed API user ID. Launch School View again from Schoology after its user-ID configuration is saved.");
}
export function assertSameOrigin(request: Request, lti: LtiConfig) {
  if (request.headers.get("origin") !== lti.origin) throw new LtiError(403, "Start this action from School View.");
}
export async function begin(request: Request, ctx: Context) {
  assertSameOrigin(request, ctx.lti);
  apiUserId(ctx.session);
  const state = randomToken(), browser = randomToken();
  const callback = `${ctx.lti.origin}/schoology/callback?state=${state}`;
  const credentials = await tokenRequest("oauth/request_token", ctx.api, undefined, { oauth_callback: callback });
  const flow: Flow = { request: credentials, sessionHash: digest(readCookie(request, SESSION_COOKIE) ?? ""), browserHash: digest(browser), createdAt: Math.floor(Date.now() / 1000) };
  if (!await ctx.store.put(`api:flow:${digest(state)}`, seal(flow, ctx.api, ctx.owner), FLOW_TTL)) throw new LtiError(503, "Please try connecting again.");
  const url = new URL("/oauth/authorize", ctx.api.authorizationOrigin);
  url.search = new URLSearchParams({ oauth_token: credentials.token, oauth_callback: callback }).toString();
  return new Response(null, { status: 303, headers: { ...HEADERS, Location: url.href, "Set-Cookie": cookie(apiFlowCookie(state), browser, FLOW_TTL) } });
}
export async function finish(request: Request, ctx: Context) {
  const params = new URL(request.url).searchParams;
  const state = field(params, "state"), token = field(params, "oauth_token");
  const verifier = field(params, "oauth_verifier", false);
  const browser = isToken(state) ? readCookie(request, apiFlowCookie(state)) : undefined;
  if (!isToken(state) || !isToken(browser)) throw new LtiError(401, "This connection request expired or does not match this browser.");
  const key = `api:flow:${digest(state)}`, raw = await ctx.store.get(key);
  if (!raw) throw new LtiError(401, "This connection request expired or was already used.");
  const flow = unseal<Flow>(raw, ctx.api, ctx.owner);
  if (flow.request.token !== token || flow.browserHash !== digest(browser) || flow.sessionHash !== digest(readCookie(request, SESSION_COOKIE) ?? "") || Date.now() / 1000 - flow.createdAt > FLOW_TTL) throw new LtiError(401, "This connection does not match the signed-in Schoology session.");
  if (!await ctx.store.consume(key, raw)) throw new LtiError(401, "This connection request was already used.");
  const credentials = await tokenRequest("oauth/access_token", ctx.api, flow.request, verifier ? { oauth_verifier: verifier } : {});
  const profile = await jsonGet("users/me", ctx.api, credentials);
  const uid = String(profile.uid ?? "");
  // Compare against Schoology's signed custom UID, not its opaque LTI subject.
  if (!/^\d+$/.test(uid) || uid !== apiUserId(ctx.session)) throw new LtiError(403, "The authorized API account does not match your Schoology launch. Use the same account for both steps.");
  const now = Math.floor(Date.now() / 1000);
  const connection: Connection = { credentials, uid, createdAt: now, expiresAt: now + CONNECTION_TTL };
  const accountKey = `api:account:${ctx.owner}`;
  await ctx.store.delete(accountKey);
  if (!await ctx.store.put(accountKey, seal(connection, ctx.api, ctx.owner), CONNECTION_TTL)) throw new LtiError(503, "Schoology connected, but the connection could not be saved. Please reconnect.");
  return new Response(null, { status: 303, headers: { ...HEADERS, Location: `${ctx.lti.origin}/schoology/courses`, "Set-Cookie": cookie(apiFlowCookie(state), "", 0) } });
}
export async function connection(ctx: Pick<Context, "store" | "owner" | "api">): Promise<Connection | null> {
  const raw = await ctx.store.get(`api:account:${ctx.owner}`);
  if (!raw) return null;
  const saved = unseal<Connection>(raw, ctx.api, ctx.owner);
  if (saved.expiresAt <= Math.floor(Date.now() / 1000)) { await ctx.store.delete(`api:account:${ctx.owner}`); return null; }
  return saved;
}
export async function disconnect(ctx: Pick<Context, "store" | "owner">) { await ctx.store.delete(`api:account:${ctx.owner}`); }
// Use the existing persistent store only; no token data enters localStorage.
export type ApiStore = Store;
