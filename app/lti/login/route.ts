import { initiate } from "@/lib/lti/auth";
import { getConfig } from "@/lib/lti/config";
import { failure, html, parameters } from "@/lib/lti/http";
import { createStore } from "@/lib/lti/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function login(request: Request) {
  try {
    const params = await parameters(request);
    if (request.method === "GET" && !params.size) return html("Launch from Schoology", "<p>Open School View from your installed Schoology app to begin sign-in.</p>");
    const config = getConfig();
    return await initiate(params, config, createStore(config));
  } catch (error) { return failure(error); }
}
export { login as GET, login as POST };
