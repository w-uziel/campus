import { assertSameOrigin, context, disconnect } from "@/lib/schoology-api/connection";
import { HEADERS } from "@/lib/lti/http";
import { errorPage } from "@/lib/schoology-api/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const ctx = await context(request); assertSameOrigin(request, ctx.lti); await disconnect(ctx);
    return new Response(null, { status: 303, headers: { ...HEADERS, Location: `${ctx.lti.origin}/schoology` } });
  } catch (error) { return errorPage(error); }
}
