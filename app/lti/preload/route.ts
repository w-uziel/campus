import { createHash } from "node:crypto";
import { cookie, HEADERS, html } from "@/lib/lti/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  // Schoology's cookie-preload popup is NOT an authentication or storage bypass.
  // The marker contains no identity; the actual launch still requires browser-bound state.
  const script = "window.close();";
  const response = html("Preparing Schoology launch", `<p>You can close this window and return to Schoology.</p><script>${script}</script>`);
  response.headers.set("Set-Cookie", cookie("__Host-schoolview-preload", "1", 60));
  response.headers.set("Content-Security-Policy", `${HEADERS["Content-Security-Policy"]}; script-src 'sha256-${createHash("sha256").update(script).digest("base64")}'`);
  return response;
}
