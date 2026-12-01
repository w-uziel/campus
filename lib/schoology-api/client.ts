import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { LtiError } from "@/lib/lti/config";

export const API = "https://api.schoology.com/v1/";
export type ApiToken = { token: string; secret: string };
export type ApiConfig = { consumerKey: string; consumerSecret: string; encryptionKey: string; authorizationOrigin: string };
export function apiConfig(): ApiConfig {
  const consumerKey = process.env.SCHOOLOGY_API_CONSUMER_KEY;
  const consumerSecret = process.env.SCHOOLOGY_API_CONSUMER_SECRET;
  const encryptionKey = process.env.SCHOOLOGY_API_TOKEN_KEY;
  const authorizationOrigin = process.env.SCHOOLOGY_API_AUTHORIZATION_ORIGIN ?? "https://app.schoology.com";
  if (!consumerKey || !consumerSecret || !encryptionKey || !/^[A-Za-z0-9_-]{43}$/.test(encryptionKey)) throw new LtiError(503, "Schoology data access is awaiting server configuration.");
  // This is administrator configuration, never a browser-supplied URL or launch hint.
  const origin = new URL(authorizationOrigin);
  if (origin.protocol !== "https:" || origin.origin !== authorizationOrigin || !/(^|\.)schoology\.com$/.test(origin.hostname)) throw new LtiError(503, "The Schoology authorization domain needs configuration.");
  return { consumerKey, consumerSecret, encryptionKey, authorizationOrigin };
}
export const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export function authorization(url: URL, config: Pick<ApiConfig, "consumerKey" | "consumerSecret">, token?: ApiToken, extra: Record<string, string> = {}, timestamp = Math.floor(Date.now() / 1000).toString(), nonce = randomBytes(24).toString("hex")) {
  const oauth: Record<string, string> = { oauth_consumer_key: config.consumerKey, oauth_nonce: nonce, oauth_signature_method: "HMAC-SHA1", oauth_timestamp: timestamp, oauth_token: token?.token ?? "", oauth_version: "1.0", ...extra };
  const pairs = [...url.searchParams.entries(), ...Object.entries(oauth)].map(([k, v]) => [encode(k), encode(v)]);
  pairs.sort(([ak, av], [bk, bv]) => ak < bk ? -1 : ak > bk ? 1 : av < bv ? -1 : av > bv ? 1 : 0);
  const normalized = pairs.map(([k, v]) => `${k}=${v}`).join("&");
  const base = ["GET", encode(url.origin + url.pathname), encode(normalized)].join("&");
  oauth.oauth_signature = createHmac("sha1", `${encode(config.consumerSecret)}&${encode(token?.secret ?? "")}`).update(base).digest("base64");
  return `OAuth realm="Schoology API", ${Object.entries(oauth).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${encode(k)}="${encode(v)}"`).join(", ")}`;
}

export function safeApiUrl(value: string) {
  const url = new URL(value, API);
  if (url.origin !== "https://api.schoology.com" || !url.pathname.startsWith("/v1/") || url.username || url.password || url.hash) throw new LtiError(502, "Schoology returned an unexpected API address.");
  return url;
}

export async function signedGet(path: string, config: ApiConfig, token?: ApiToken, extra: Record<string, string> = {}) {
  let url = safeApiUrl(path);
  for (let redirects = 0; redirects < 4; redirects++) {
    let response: Response;
    try { response = await fetch(url, { method: "GET", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(15000), headers: { Authorization: authorization(url, config, token, extra), Accept: "application/json" } }); }
    catch { throw new LtiError(502, "Schoology could not be reached. Please try again."); }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      // users/me redirects to users/{uid}. Re-sign every hop; never reuse a nonce.
      const next = response.headers.get("location");
      if (!next) throw new LtiError(502, "Schoology returned an incomplete redirect.");
      url = safeApiUrl(new URL(next, url).href);
      continue;
    }
    if (response.status === 401 || response.status === 403) throw new LtiError(response.status, "Schoology denied API access. The authorization may have expired, or this app may not have permission for this account or organization.");
    if (response.status === 429) throw new LtiError(429, "Schoology is limiting requests. Please wait before refreshing.");
    if (!response.ok) throw new LtiError(502, "Schoology could not return the requested data.");
    // Bound responses even when the upstream omits or understates Content-Length.
    const reader = response.body?.getReader();
    if (!reader) throw new LtiError(502, "Schoology returned an empty response.");
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 2_000_000) { await reader.cancel(); throw new LtiError(502, "Schoology returned too much data for one request."); } chunks.push(value); }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new LtiError(502, "Schoology returned too many redirects.");
}
export async function tokenRequest(path: "oauth/request_token" | "oauth/access_token", config: ApiConfig, token?: ApiToken, extra: Record<string, string> = {}): Promise<ApiToken> {
  const params = new URLSearchParams(await signedGet(path, config, token, extra));
  const key = params.getAll("oauth_token"), secret = params.getAll("oauth_token_secret");
  if (key.length !== 1 || secret.length !== 1 || !key[0] || !secret[0] || key[0].length > 4096 || secret[0].length > 4096) throw new LtiError(502, "Schoology did not issue valid authorization credentials.");
  return { token: key[0], secret: secret[0] };
}
export async function jsonGet(path: string, config: ApiConfig, token: ApiToken): Promise<Record<string, unknown>> {
  try { const data = JSON.parse(await signedGet(path, config, token)); if (!data || Array.isArray(data) || typeof data !== "object") throw new Error(); return data; }
  catch (error) { if (error instanceof LtiError) throw error; throw new LtiError(502, "Schoology returned an unreadable response."); }
}
