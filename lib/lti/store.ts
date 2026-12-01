import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { LtiError, type LtiConfig } from "./config";

export const randomToken = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const isToken = (value: string | undefined | null): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

export interface Store {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, ttl: number): Promise<boolean>;
  consume(key: string, expected: string): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export function createStore(config: LtiConfig): Store {
  // Namespace by origin and registration, including across shared Redis databases.
  const prefix = `schoolview:lti:${digest(`${config.origin}|${config.clientId}`)}:`;
  async function command(args: (string | number)[]) {
    try {
      const response = await fetch(config.redisUrl, {
        method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
        headers: { Authorization: `Bearer ${config.redisToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(args),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!result || result.error || !("result" in result)) throw new Error();
      return result.result as unknown;
    } catch { throw new LtiError(503, "Schoology sign-in storage is unavailable. Please launch again later."); }
  }
  return {
    async get(key) {
      const value = await command(["GET", prefix + key]);
      if (value !== null && typeof value !== "string") throw new LtiError(503, "Schoology sign-in storage needs attention.");
      return value;
    },
    async put(key, value, ttl) { return (await command(["SET", prefix + key, value, "EX", ttl, "NX"])) === "OK"; },
    async consume(key, expected) {
      // Compare-and-delete in ONE Redis operation; concurrent callbacks cannot both win.
      return (await command(["EVAL", "if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end", 1, prefix + key, expected])) === 1;
    },
    async delete(key) { await command(["DEL", prefix + key]); },
  };
}
