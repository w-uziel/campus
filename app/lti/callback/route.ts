import { complete } from "@/lib/lti/auth";
import { getConfig } from "@/lib/lti/config";
import { failure, html, parameters } from "@/lib/lti/http";
import { createStore } from "@/lib/lti/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  return html("Schoology callback", "<p>This endpoint accepts signed launch responses from Schoology. Start from the installed app in Schoology.</p>");
}
export async function POST(request: Request) {
  try {
    const params = await parameters(request);
    const config = getConfig();
    return await complete(request, params, config, createStore(config));
  } catch (error) { return failure(error); }
}
