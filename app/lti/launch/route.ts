import { currentSession } from "@/lib/lti/auth";
import { getConfig } from "@/lib/lti/config";
import { failure, html } from "@/lib/lti/http";
import { createStore } from "@/lib/lti/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const config = getConfig();
    const session = await currentSession(request, config, createStore(config));
    if (!session) return html("Launch from Schoology", "<p>No active Schoology session. Open School View from your installed Schoology app. If cookies are blocked inside Schoology, launch the app in a new tab or window.</p><p><a href=\"/\">Open the demo dashboard</a></p>", 401);
    const response = html("Schoology launch verified", "<p>Your Schoology launch was authenticated. This session lasts up to one hour.</p><p><a href=\"/schoology\">Connect or view your Schoology data</a></p><p>The main dashboard continues to use demo data while the separate data connection is verified. Hypothetical grade plans remain separate.</p><p><a href=\"/\">Open the demo dashboard</a></p><form method=\"post\" action=\"/lti/logout\"><button type=\"submit\">End Schoology session</button></form>");
    // no-referrer makes browser form POSTs send Origin: null, breaking the strict
    // logout Origin check. Keep referrers within this origin; never send them cross-site.
    response.headers.set("Referrer-Policy", "same-origin");
    return response;
  } catch (error) { return failure(error); }
}
