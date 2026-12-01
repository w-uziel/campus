import "server-only";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { AUTHORIZATION_URL, CLAIM, FLOW_TTL, ISSUER, JWKS_URL, LtiError, SESSION_COOKIE, SESSION_TTL, type LtiConfig } from "./config";
import { cookie, field, HEADERS, readCookie } from "./http";
import { digest, isToken, randomToken, type Store } from "./store";

// Only Schoology's documented HTTPS JWKS endpoint is trusted. A JWT's jku/x5u is never used.
const schoologyKeys = createRemoteJWKSet(new URL(JWKS_URL), { timeoutDuration: 5000, cooldownDuration: 30000, cacheMaxAge: 600000 });
type Transaction = { nonce: string; browserHash: string; target: string; createdAt: number };
export type LaunchSession = {
  issuer: string; clientId: string; deploymentId: string; subject: string;
  schoologyUserId?: string;
  roles: string[]; resourceLinkId: string; createdAt: number; expiresAt: number;
};
export const flowCookie = (state: string) => `__Host-schoolview-flow-${state}`;

export async function initiate(params: URLSearchParams, config: LtiConfig, store: Store) {
  const issuer = field(params, "iss");
  const clientId = field(params, "client_id", false);
  const loginHint = field(params, "login_hint");
  const target = field(params, "target_link_uri");
  const messageHint = field(params, "lti_message_hint", false);
  const deployment = field(params, "lti_deployment_id", false);
  if (issuer !== ISSUER || (clientId !== undefined && clientId !== config.clientId) || target !== config.target || (deployment !== undefined && !config.deployments.includes(deployment))) {
    throw new LtiError(400, "This Schoology registration or launch destination is not configured.");
  }
  const state = randomToken(), nonce = randomToken(), browser = randomToken();
  const transaction: Transaction = { nonce, browserHash: digest(browser), target, createdAt: Math.floor(Date.now() / 1000) };
  if (!await store.put(`state:${digest(state)}`, JSON.stringify(transaction), FLOW_TTL)) throw new LtiError(503, "Please launch again from Schoology.");
  const url = new URL(AUTHORIZATION_URL);
  url.search = new URLSearchParams({ scope: "openid", response_type: "id_token", response_mode: "form_post", prompt: "none", client_id: config.clientId, redirect_uri: config.callback, login_hint: loginHint, state, nonce }).toString();
  if (messageHint) url.searchParams.set("lti_message_hint", messageHint);
  return new Response(null, { status: 303, headers: { ...HEADERS, Location: url.href, "Set-Cookie": cookie(flowCookie(state), browser, FLOW_TTL) } });
}

export async function complete(request: Request, params: URLSearchParams, config: LtiConfig, store: Store, keys: JWTVerifyGetKey = schoologyKeys) {
  const state = field(params, "state");
  if (!isToken(state)) throw new LtiError(401, "This launch has expired or cannot be verified. Launch again from Schoology.");
  const browser = readCookie(request, flowCookie(state));
  if (!isToken(browser)) throw new LtiError(401, "The sign-in cookie was blocked or expired. Open School View from Schoology in a new tab or window and launch again.");
  const stateKey = `state:${digest(state)}`;
  const raw = await store.get(stateKey);
  if (!raw) throw new LtiError(401, "This launch has expired or was already used. Launch again from Schoology.");
  const transaction = JSON.parse(raw) as Transaction;
  const now = Math.floor(Date.now() / 1000);
  if (transaction.browserHash !== digest(browser) || transaction.createdAt > now || now - transaction.createdAt >= FLOW_TTL) throw new LtiError(401, "This launch does not match this browser or has expired.");
  if (field(params, "error", false)) {
    await store.consume(stateKey, raw);
    throw new LtiError(401, "Schoology did not authorize this launch. Return to Schoology and try again.");
  }
  const token = field(params, "id_token");
  const { payload, protectedHeader } = await jwtVerify(token, keys, {
    algorithms: ["RS256"], issuer: ISSUER, audience: config.clientId,
    requiredClaims: ["iss", "aud", "sub", "iat", "exp", "nonce"],
    clockTolerance: 5, maxTokenAge: "5m",
  });
  if (!protectedHeader.kid || payload.nonce !== transaction.nonce ||
      (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== config.clientId) ||
      (payload.azp !== undefined && payload.azp !== config.clientId) ||
      typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 1024 ||
      typeof payload.iat !== "number" || typeof payload.exp !== "number" || payload.exp <= payload.iat ||
      payload[`${CLAIM}version`] !== "1.3.0" || payload[`${CLAIM}message_type`] !== "LtiResourceLinkRequest" ||
      payload[`${CLAIM}target_link_uri`] !== transaction.target) throw new LtiError(401, "The Schoology launch claims could not be verified.");
  const deploymentId = payload[`${CLAIM}deployment_id`];
  const resource = payload[`${CLAIM}resource_link`] as { id?: unknown } | undefined;
  const roles = payload[`${CLAIM}roles`];
  if (typeof deploymentId !== "string" || !config.deployments.includes(deploymentId) ||
      !resource || typeof resource.id !== "string" || !resource.id || resource.id.length > 1024 ||
      !Array.isArray(roles) || roles.length === 0 || roles.length > 100 || !roles.every(r => typeof r === "string" && r.length <= 512)) throw new LtiError(401, "This installation or LTI resource is not authorized.");
  const custom = payload[`${CLAIM}custom`];
  const rawUserId = custom && typeof custom === "object" && !Array.isArray(custom)
    ? (custom as Record<string, unknown>).schoology_user_id : undefined;
  // Custom claims can encode an ID as a JSON integer. Normalize only exact,
  // positive safe integers; never round an identifier or coerce another type.
  const schoologyUserId = typeof rawUserId === "number" && Number.isSafeInteger(rawUserId) && rawUserId > 0 ? String(rawUserId) : rawUserId;
  if (schoologyUserId !== undefined && (typeof schoologyUserId !== "string" || !/^[1-9]\d{0,31}$/.test(schoologyUserId))) {
    const detail = typeof rawUserId === "string" && rawUserId.includes("$")
      ? "The Schoology custom user-ID variable was not resolved. Check its organization configuration."
      : "Schoology did not supply a valid signed API user identifier.";
    throw new LtiError(401, detail);
  }
  // Validate fully before atomically consuming state. Never accept a second callback,
  // including on another server instance, or a JWT reused with another transaction.
  if (!await store.consume(stateKey, raw)) throw new LtiError(401, "This launch was already used. Launch again from Schoology.");
  if (!await store.put(`nonce:${digest(transaction.nonce)}`, "used", FLOW_TTL + 10)) throw new LtiError(401, "This launch was already used.");
  const session: LaunchSession = { issuer: ISSUER, clientId: config.clientId, deploymentId, subject: payload.sub, roles, resourceLinkId: resource.id, createdAt: now, expiresAt: now + SESSION_TTL };
  if (typeof schoologyUserId === "string") session.schoologyUserId = schoologyUserId;
  const sessionToken = randomToken();
  if (!await store.put(`session:${digest(sessionToken)}`, JSON.stringify(session), SESSION_TTL)) throw new LtiError(503, "Please launch again from Schoology.");
  // Rotate the browser session and revoke its previous token on successful login.
  const previous = readCookie(request, SESSION_COOKIE);
  if (isToken(previous)) await store.delete(`session:${digest(previous)}`);
  const headers = new Headers({ ...HEADERS, Location: config.target });
  headers.append("Set-Cookie", cookie(SESSION_COOKIE, sessionToken, SESSION_TTL));
  headers.append("Set-Cookie", cookie(flowCookie(state), "", 0));
  return new Response(null, { status: 303, headers });
}

export async function currentSession(request: Request, config: LtiConfig, store: Store): Promise<LaunchSession | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!isToken(token)) return null;
  const raw = await store.get(`session:${digest(token)}`);
  if (!raw) return null;
  const session = JSON.parse(raw) as LaunchSession;
  if (session.issuer !== ISSUER || session.clientId !== config.clientId || !config.deployments.includes(session.deploymentId) || session.expiresAt <= Math.floor(Date.now() / 1000)) return null;
  return session;
}
