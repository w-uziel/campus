import { getConfig, LtiError, SESSION_COOKIE } from "@/lib/lti/config";
import { cookie, failure, HEADERS, readCookie } from "@/lib/lti/http";
import { createStore, digest, isToken } from "@/lib/lti/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const config = getConfig();
    if (request.headers.get("origin") !== config.origin) throw new LtiError(403, "This session can only be ended from School View.");
    const token = readCookie(request, SESSION_COOKIE);
    if (isToken(token)) await createStore(config).delete(`session:${digest(token)}`);
    return new Response(null, { status: 303, headers: { ...HEADERS, Location: config.target, "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } });
  } catch (error) { return failure(error); }
}
