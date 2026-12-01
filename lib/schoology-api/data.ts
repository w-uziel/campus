import "server-only";
import { LtiError } from "@/lib/lti/config";
import { jsonGet, safeApiUrl, type ApiConfig, type ApiToken } from "./client";

export type RecordValue = Record<string, unknown>;
export function record(value: unknown): RecordValue { return value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : {}; }
export const label = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value) : "";
export type ApiCourse = { id: string; title: string; section: string };

async function collection(path: string, key: string, config: ApiConfig, token: ApiToken) {
  const items: RecordValue[] = [], seen = new Set<string>();
  let next: string | null = path;
  for (let page = 0; next && page < 20; page++) {
    const url: URL = safeApiUrl(next);
    if (seen.has(url.href)) throw new LtiError(502, "Schoology returned repeated pagination links.");
    seen.add(url.href);
    const data = await jsonGet(url.href, config, token);
    const values = data[key];
    if (!Array.isArray(values)) {
      if (Number(data.total) !== 0 || values !== undefined) throw new LtiError(502, "Schoology returned an unexpected list format.");
    } else {
      if (values.some(v => !v || typeof v !== "object" || Array.isArray(v))) throw new LtiError(502, "Schoology returned an unexpected item format.");
      items.push(...values as RecordValue[]);
    }
    const link = record(data.links).next;
    next = typeof link === "string" && link ? link : null;
    if (next) {
      const candidate = safeApiUrl(next);
      if (candidate.pathname !== url.pathname) throw new LtiError(502, "Schoology returned an unrelated pagination link.");
    }
  }
  if (next) throw new LtiError(502, "This course list needs more pages than this initial import supports. No partial list was presented as complete.");
  return items;
}
export async function courses(uid: string, config: ApiConfig, token: ApiToken): Promise<ApiCourse[]> {
  if (!/^\d+$/.test(uid)) throw new LtiError(403, "The connected user could not be verified.");
  const sections = await collection(`users/${uid}/sections?limit=100`, "section", config, token);
  const ids = new Set<string>();
  return sections.map(item => {
    const id = label(item.id);
    if (!/^\d+$/.test(id) || ids.has(id)) throw new LtiError(502, "Schoology returned an ambiguous course identifier.");
    ids.add(id);
    return { id, title: label(item.course_title) || label(item.section_title) || `Course ${id}`, section: label(item.section_title) };
  });
}
export async function courseDetails(uid: string, sectionId: string, allowed: ApiCourse[], config: ApiConfig, token: ApiToken) {
  if (!allowed.some(course => course.id === sectionId)) throw new LtiError(403, "This course is not in your connected account.");
  const assignments = await collection(`sections/${sectionId}/assignments?limit=100`, "assignment", config, token);
  const grades = await jsonGet(`users/${uid}/grades?section_id=${sectionId}`, config, token);
  // This endpoint is paginated by enrollment. Do not mislabel a partial gradebook.
  if (record(grades.links).next) throw new LtiError(502, "Schoology returned additional grade pages. This initial view cannot yet show a complete gradebook.");
  if (!Array.isArray(grades.section)) throw new LtiError(502, "Schoology returned an unexpected grades format.");
  const sections = grades.section.map(record);
  if (sections.some(s => label(s.section_id) !== sectionId)) throw new LtiError(502, "Schoology returned grades outside the requested course.");
  const section = sections[0] ?? {};
  const periods = Array.isArray(section.period) ? section.period.map(record) : [];
  const scores: RecordValue[] = periods.flatMap(period => Array.isArray(period.assignment) ? period.assignment.map(record).map(score => ({ ...score, period_title: label(period.period_title) })) : []);
  const finals = Array.isArray(section.final_grade) ? section.final_grade.map(record) : [];
  return { assignments, scores, finals };
}
