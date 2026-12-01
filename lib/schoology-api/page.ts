import "server-only";
import { LtiError } from "@/lib/lti/config";
import { escapeHtml, html } from "@/lib/lti/http";

export function page(title: string, body: string, status = 200) {
  const response = html(title, `${body}<p><a href="/">Demo dashboard</a> · <a href="/schoology">Schoology connection</a></p>`, status);
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}
export function errorPage(error: unknown) {
  if (error instanceof LtiError) return page("Schoology data connection", `<p>${escapeHtml(error.message)}</p>`, error.status);
  return page("Schoology data connection", "<p>The connection could not be completed. Return to the connection page and try again.</p>", 502);
}
