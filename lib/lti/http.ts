import "server-only";
import { LtiError } from "./config";

export const HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; object-src 'none'",
};
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
export function html(title: string, body: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)} · School View</title><style>body{margin:0;background:#111827;color:#f3f4f6;font:17px/1.6 system-ui,sans-serif}main{max-width:620px;margin:10vh auto;padding:28px}h1{line-height:1.2}a{color:#a5b4fc}button{padding:10px 16px;font:inherit;cursor:pointer}small{color:#cbd5e1}</style><main><p>School View · Schoology</p><h1>${escapeHtml(title)}</h1>${body}</main></html>`, { status, headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
}
export function failure(error: unknown) {
  // Never expose/log the form body, JWT, cookies, claims, secrets, or upstream errors.
  if (error instanceof LtiError) return html("Schoology sign-in", `<p>${escapeHtml(error.message)}</p><p><a href="/">Open the demo dashboard</a></p>`, error.status);
  return html("Schoology sign-in could not be verified", "<p>Return to Schoology and launch School View again.</p>", 401);
}
export function cookie(name: string, value: string, maxAge: number) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=None; Partitioned`;
}
export function readCookie(request: Request, name: string) {
  const entries = (request.headers.get("cookie") ?? "").split(";").map(s => s.trim()).filter(s => s.startsWith(`${name}=`));
  return entries.length === 1 ? entries[0].slice(name.length + 1) : undefined;
}
export async function parameters(request: Request) {
  if (request.method === "GET") {
    if (request.url.length > 16384) throw new LtiError(413, "The sign-in request is too large.");
    return new URL(request.url).searchParams;
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/x-www-form-urlencoded") throw new LtiError(415, "Expected an LTI form submission.");
  const reader = request.body?.getReader();
  if (!reader) throw new LtiError(400, "Missing LTI form submission.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 65536) { await reader.cancel(); throw new LtiError(413, "The sign-in request is too large."); }
    chunks.push(value);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}
export function field(params: URLSearchParams, name: string, required = true) {
  const values = params.getAll(name);
  if (values.length > 1 || (required && (!values[0] || values[0].length > 16384))) throw new LtiError(400, "Missing or ambiguous LTI parameters.");
  return values[0];
}
