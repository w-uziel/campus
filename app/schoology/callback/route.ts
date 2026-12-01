import { context, finish } from "@/lib/schoology-api/connection";
import { errorPage } from "@/lib/schoology-api/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try { return await finish(request, await context(request)); }
  catch (error) { return errorPage(error); }
}
