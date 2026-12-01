import { LtiError } from "@/lib/lti/config";
import { escapeHtml } from "@/lib/lti/http";
import { connection, context, disconnect } from "@/lib/schoology-api/connection";
import { courseDetails, courses, label } from "@/lib/schoology-api/data";
import { errorPage, page } from "@/lib/schoology-api/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const ctx = await context(request), saved = await connection(ctx);
    if (!saved) throw new LtiError(401, "Connect your Schoology data first.");
    try {
      const list = await courses(saved.uid, ctx.api, saved.credentials);
      const requested = new URL(request.url).searchParams.getAll("section");
      if (requested.length > 1) throw new LtiError(400, "Choose one course.");
      const id = requested[0];
      if (!id) return page("Your Schoology courses", list.length
        ? `<p>Real courses returned by Schoology. Select a course to check its assignments and your reported grades.</p><ul>${list.map(course => `<li><a href="/schoology/courses?section=${encodeURIComponent(course.id)}">${escapeHtml(course.title)}${course.section && course.section !== course.title ? ` · ${escapeHtml(course.section)}` : ""}</a></li>`).join("")}</ul><p>This connected-data view does not change your demo dashboard or local plans.</p>`
        : "<p>Schoology returned no courses for this connected account. This may be a developer account with no course enrollments. No demo courses were substituted.</p>");
      const course = list.find(c => c.id === id);
      if (!course) throw new LtiError(403, "This course is not in your connected account.");
      const detail = await courseDetails(saved.uid, id, list, ctx.api, saved.credentials);
      const titles = new Map(detail.assignments.map(a => [label(a.id), label(a.title)]));
      const assignments = detail.assignments.map(a => `<li>${escapeHtml(label(a.title) || `Assignment ${label(a.id)}`)}${label(a.due) ? ` — due ${escapeHtml(label(a.due))}` : ""}</li>`).join("");
      const scores = detail.scores.map(s => `<li>${escapeHtml(titles.get(label(s.assignment_id)) || `Grade item ${label(s.assignment_id)}`)}: ${escapeHtml(label(s.grade) || "Not reported")}${s.max_points !== undefined && s.max_points !== null ? ` / ${escapeHtml(label(s.max_points))}` : ""}${label(s.period_title) ? ` (${escapeHtml(label(s.period_title))})` : ""}${s.exception ? ` — Schoology exception ${escapeHtml(label(s.exception))}` : ""}</li>`).join("");
      const finals = detail.finals.map(f => `<li>${escapeHtml(label(f.period_id))}: ${escapeHtml(label(f.grade) || "Not reported")}</li>`).join("");
      return page(course.title, `<p><a href="/schoology/courses">All connected courses</a></p><h2>Assignments</h2>${assignments ? `<ul>${assignments}</ul>` : "<p>No assignments returned.</p>"}<h2>Your reported grades</h2>${scores ? `<ul>${scores}</ul>` : "<p>No assignment grades returned.</p>"}${finals ? `<h2>Reported period grades</h2><ul>${finals}</ul>` : ""}<p>These values are read directly from Schoology. Grade projections are not enabled for this initial import.</p>`);
    } catch (error) {
      if (error instanceof LtiError && error.status === 401) await disconnect(ctx);
      throw error;
    }
  } catch (error) { return errorPage(error); }
}
