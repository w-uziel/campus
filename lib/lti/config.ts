import "server-only";

export const ISSUER = "https://schoology.schoology.com";
export const AUTHORIZATION_URL = "https://lti-service.svc.schoology.com/lti-service/authorize-redirect";
export const JWKS_URL = "https://lti-service.svc.schoology.com/lti-service/.well-known/jwks";
export const CLAIM = "https://purl.imsglobal.org/spec/lti/claim/";
export const FLOW_TTL = 300;
export const SESSION_TTL = 3600;
export const SESSION_COOKIE = "__Host-schoolview-lti";

export class LtiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

export function getConfig() {
  const origin = process.env.LTI_ORIGIN;
  const clientId = process.env.SCHOOLOGY_LTI_CLIENT_ID;
  const deployments = (process.env.SCHOOLOGY_LTI_DEPLOYMENT_IDS ?? "").split(",").map(s => s.trim()).filter(Boolean);
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!origin || !clientId || !deployments.length || !redisUrl || !redisToken) {
    throw new LtiError(503, "Schoology sign-in is awaiting server configuration. Your demo data is still available.");
  }
  try {
    const url = new URL(origin);
    const redis = new URL(redisUrl);
    if (url.protocol !== "https:" || url.origin !== origin || redis.protocol !== "https:" || redis.username || redis.password || redis.search || redis.hash) throw new Error();
  } catch { throw new LtiError(503, "Schoology sign-in configuration needs attention."); }
  return { origin, clientId, deployments, redisUrl, redisToken, callback: `${origin}/lti/callback`, target: `${origin}/lti/launch` };
}
export type LtiConfig = ReturnType<typeof getConfig>;
