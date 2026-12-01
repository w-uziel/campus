import type { Calculation, CourseCalculation, GradebookEntry, GradebookSnapshot, GradingCategory } from "./types";

export const roundGrade = (value: number, digits: number | null) => digits === null ? value : Math.round((value + Number.EPSILON) * 10 ** digits) / 10 ** digits;
const empty = (): Calculation => ({ value: null, complete: true, diagnostics: [], dropped: [], earned: 0, possible: 0 });
export function scoreMaximum(book: GradebookSnapshot, possible: number) { return possible === 0 ? book.scores.zeroPointMax : possible * book.scores.maxPercent / 100; }
export function validScore(book: GradebookSnapshot, possible: number, score: number) {
  const n = (score - book.scores.min) / book.scores.increment;
  return Number.isFinite(score) && score >= book.scores.min && score <= scoreMaximum(book, possible) + 1e-9 && Math.abs(n - Math.round(n)) < 1e-7;
}
export function validateGradebookBaseline(book: GradebookSnapshot): string[] {
  const issues: string[] = [];
  if (!book.complete) issues.push("The source gradebook is incomplete.");
  if (!book.categories.length || !book.periods.length) issues.push("Category or period rules are missing.");
  if (!["points", "weighted"].includes(book.method) || !["zero", "exclude"].includes(book.rules?.missing) || !["omit", "zero", "distribute-evenly"].includes(book.rules?.emptyCategory) || !["omit", "zero"].includes(book.rules?.emptyPeriod)) issues.push("Unsupported or missing calculation rules.");
  if (!Number.isFinite(book.scores?.increment) || book.scores.increment <= 0 || !Number.isFinite(book.scores.min) || book.scores.min < 0 || !Number.isFinite(book.scores.maxPercent) || book.scores.maxPercent < 100 || !Number.isFinite(book.scores.zeroPointMax) || book.scores.zeroPointMax < 0) issues.push("Score bounds or increments are missing.");
  for (const d of [book.rules?.roundCategory, book.rules?.roundPeriod, book.rules?.roundCourse]) if (d !== null && (!Number.isInteger(d) || d! < 0 || d! > 6)) issues.push("Unsupported rounding policy.");
  const ids = new Set<string>();
  for (const e of [...book.entries, ...book.finals]) {
    if (ids.has(e.id)) issues.push(`Duplicate entry: ${e.id}.`); ids.add(e.id);
    if (!Number.isFinite(e.possible) || e.possible < 0 || (e.earned !== null && !validScore(book, e.possible, e.earned))) issues.push(`Invalid source score: ${e.title}.`);
  }
  for (const e of book.entries) {
    if (!book.categories.some(c => c.id === e.categoryId) || !book.periods.some(p => p.id === e.periodId)) issues.push(`Missing membership: ${e.title}.`);
    if (!Number.isFinite(e.itemWeight) || e.itemWeight <= 0 || !["none", "missing", "excused", "exempt", "late", "absent", "incomplete", "collected"].includes(e.exception)) issues.push(`Unknown item rules: ${e.title}.`);
  }
  for (const c of book.categories) {
    if (!["points", "percentage"].includes(c.method) || !["percentage", "earned"].includes(c.dropRank) || c.dropTie !== "source-order" || typeof c.zeroPointExtraCredit !== "boolean" || !Number.isInteger(c.dropLowest) || c.dropLowest < 0) issues.push(`Unsupported category rules: ${c.title}.`);
    if (c.method === "percentage" && c.zeroPointExtraCredit) issues.push(`Zero-point extra credit requires a points category: ${c.title}.`);
  }
  for (const group of [book.categories, book.periods, book.finals]) {
    if (new Set(group.map(x => x.id)).size !== group.length || group.some(x => !Number.isFinite(x.weight) || x.weight < 0)) issues.push("Invalid category, period, or final weights.");
  }
  if (book.finals.reduce((s,f) => s + f.weight, 0) > 100) issues.push("Final components exceed 100% of the course.");
  return [...new Set(issues)];
}
export function calculateCategoryGrade(book: GradebookSnapshot, category: GradingCategory, periodId: string): Calculation {
  const result = empty();
  const candidates = book.entries.filter(e => e.categoryId === category.id && e.periodId === periodId && !e.excluded && e.exception !== "excused" && e.exception !== "exempt")
    .map((e, order) => ({ e, order, score: e.earned ?? (e.exception === "missing" && book.rules.missing === "zero" ? 0 : null) }))
    .filter((x): x is { e: GradebookEntry; order: number; score: number } => x.score !== null);
  if (candidates.some(x => x.e.possible === 0 && !category.zeroPointExtraCredit)) {
    result.complete = false; result.diagnostics.push(`Zero-point item is unsupported in ${category.title}.`); return result;
  }
  const ranked = candidates.filter(x => x.e.possible > 0).slice().sort((a,b) => (category.dropRank === "earned" ? a.score - b.score : a.score / a.e.possible - b.score / b.e.possible) || a.order - b.order);
  result.dropped = ranked.slice(0, category.dropLowest).map(x => x.e.id);
  const counted = candidates.filter(x => !result.dropped.includes(x.e.id));
  result.earned = counted.reduce((s,x) => s + x.score, 0);
  result.possible = counted.reduce((s,x) => s + x.e.possible, 0);
  if (category.method === "points") result.value = result.possible > 0 ? result.earned / result.possible * 100 : null;
  else {
    const weight = counted.reduce((s,x) => s + x.e.itemWeight, 0);
    result.value = weight > 0 ? counted.reduce((s,x) => s + x.score / x.e.possible * 100 * x.e.itemWeight, 0) / weight : null;
  }
  if (result.value !== null) result.value = roundGrade(result.value, book.rules.roundCategory);
  return result;
}
export function calculatePeriodGrade(book: GradebookSnapshot, periodId: string): Calculation & { categories: Record<string, Calculation> } {
  const result = { ...empty(), categories: Object.fromEntries(book.categories.map(c => [c.id, calculateCategoryGrade(book,c,periodId)])) };
  const all = Object.values(result.categories);
  result.dropped = all.flatMap(c => c.dropped); result.diagnostics = all.flatMap(c => c.diagnostics); result.complete = all.every(c => c.complete);
  result.earned = all.reduce((s,c) => s+c.earned,0); result.possible = all.reduce((s,c) => s+c.possible,0);
  if (book.method === "points") result.value = result.possible > 0 ? result.earned / result.possible * 100 : null;
  else {
    const active = book.categories.filter(c => c.weight > 0 && (result.categories[c.id].value !== null || book.rules.emptyCategory === "zero"));
    const missingWeight = book.rules.emptyCategory === "distribute-evenly" ? book.categories.filter(c => result.categories[c.id].value === null).reduce((s,c) => s+c.weight,0) : 0;
    const weight = active.reduce((s,c) => s+c.weight,0) + (active.length ? missingWeight : 0);
    result.value = weight > 0 ? active.reduce((s,c) => s + (result.categories[c.id].value ?? 0) * (c.weight + missingWeight / active.length),0) / weight : null;
  }
  if (!result.complete) result.value = null;
  if (result.value !== null) result.value = roundGrade(result.value,book.rules.roundPeriod);
  return result;
}
export function calculateCourseGrade(book: GradebookSnapshot): CourseCalculation {
  const result: CourseCalculation = { ...empty(), periods: {} };
  result.diagnostics = validateGradebookBaseline(book);
  if (result.diagnostics.length) { result.complete = false; return result; }
  result.periods = Object.fromEntries(book.periods.map(p => [p.id, calculatePeriodGrade(book,p.id)]));
  const all = Object.values(result.periods);
  result.dropped = all.flatMap(p => p.dropped); result.diagnostics.push(...all.flatMap(p => p.diagnostics));
  result.earned = all.reduce((s,p) => s+p.earned,0); result.possible = all.reduce((s,p) => s+p.possible,0);
  result.complete = all.every(p => p.complete);
  const active = book.periods.filter(p => p.weight > 0 && (result.periods[p.id].value !== null || book.rules.emptyPeriod === "zero"));
  const periodWeight = active.reduce((s,p) => s+p.weight,0);
  const coursework = periodWeight > 0 ? active.reduce((s,p) => s + (result.periods[p.id].value ?? 0)*p.weight,0) / periodWeight : null;
  const finals = book.finals.filter(f => !f.excluded && f.earned !== null && f.weight > 0);
  const courseworkWeight = 100 - book.finals.filter(f => !f.excluded).reduce((s,f) => s+f.weight,0);
  const denominator = (coursework !== null ? courseworkWeight : 0) + finals.reduce((s,f) => s+f.weight,0);
  result.value = denominator > 0 ? ((coursework ?? 0)*courseworkWeight + finals.reduce((s,f) => s+f.earned! / f.possible * 100 * f.weight,0)) / denominator : null;
  if (finals.some(f => f.possible <= 0)) { result.complete = false; result.diagnostics.push("Final component needs positive possible points."); }
  if (!result.complete) result.value = null;
  if (result.value !== null) result.value = roundGrade(result.value,book.rules.roundCourse);
  if (result.value === null && !result.diagnostics.length) result.diagnostics.push("No counted grades are available.");
  return result;
}
