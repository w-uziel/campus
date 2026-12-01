import { assertSameOrigin, begin, context } from "@/lib/schoology-api/connection";
import { errorPage } from "@/lib/schoology-api/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const ctx = await context(request);
    assertSameOrigin(request, ctx.lti);
    if (!await ctx.store.put(`api:connect-rate:${ctx.owner}`, "used", 10)) return new Response("Please wait a moment before reconnecting.", { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "10" } });
    return await begin(request, ctx);
  } catch (error) { return errorPage(error); }
}
