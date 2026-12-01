import { connection, context } from "@/lib/schoology-api/connection";
import { errorPage, page } from "@/lib/schoology-api/page";
import { HEADERS } from "@/lib/lti/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const ctx = await context(request), saved = await connection(ctx);
    const response = page("Connect your Schoology data", saved
      ? '<p>Your Schoology API account is connected.</p><p><a href="/schoology/courses">View your real courses</a></p><form method="post" action="/schoology/disconnect"><button type="submit">Disconnect data access</button></form><p>Disconnect removes saved access from School View. You can also revoke the app in Schoology.</p>'
      : '<p>Approve access through Schoology to read your course list, assignments, and your grades. This is separate from launching School View.</p><p>School View will only read academic data. Personal plans remain separate.</p><form method="post" action="/schoology/connect"><button type="submit">Connect Schoology data</button></form>');
    // Chrome applies form-action to the POST's subsequent authorization redirect.
    // Allow only the configured Schoology authorization endpoint in addition to self.
    if (!saved) response.headers.set("Content-Security-Policy", HEADERS["Content-Security-Policy"].replace("form-action 'self'", `form-action 'self' ${ctx.api.authorizationOrigin}/oauth/authorize`));
    return response;
  } catch (error) { return errorPage(error); }
}
