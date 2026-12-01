import type { GradebookSnapshot, GradeScale, GpaSettings } from "./types";
export const DEMO_SCALE: GradeScale = { name: "Demo plus/minus scale", bands: [
  {letter:"A",min:93,points:4}, {letter:"A-",min:90,points:3.7}, {letter:"B+",min:87,points:3.3}, {letter:"B",min:83,points:3}, {letter:"B-",min:80,points:2.7}, {letter:"C+",min:77,points:2.3}, {letter:"C",min:73,points:2}, {letter:"C-",min:70,points:1.7}, {letter:"D+",min:67,points:1.3}, {letter:"D",min:63,points:1}, {letter:"D-",min:60,points:.7}, {letter:"F",min:0,points:0},
] };
export const DEFAULT_GPA: GpaSettings = { scale: DEMO_SCALE, apBonus: 1, honorsBonus: .5, courses: {} };
export function validateScale(scale: GradeScale): boolean {
  return !!scale && typeof scale.name === "string" && Array.isArray(scale.bands) && scale.bands.length > 0 && scale.bands.length <= 30 && scale.bands.every(b => b !== null && typeof b === "object") && scale.bands.at(-1)?.min === 0 && new Set(scale.bands.map(b => b.letter)).size === scale.bands.length && scale.bands.every((b,i) => typeof b.letter === "string" && b.letter.length > 0 && Number.isFinite(b.min) && b.min >= 0 && b.min <= 100 && Number.isFinite(b.points) && b.points >= 0 && b.points <= 10 && (!i || scale.bands[i-1].min > b.min));
}
export function gradeBand(value: number | null, scale: GradeScale = DEMO_SCALE) {
  return value !== null && Number.isFinite(value) && validateScale(scale) ? scale.bands.find(b => value >= b.min) ?? null : null;
}
export function calculateGpa(books: readonly GradebookSnapshot[], grades: Readonly<Record<string, number | null>>, settings: GpaSettings) {
  const diagnostics: string[] = [];
  const contributions: { courseId: string; credits: number; letter: string; points: number; weightedPoints: number }[] = [];
  if (!validateScale(settings.scale) || ![settings.apBonus,settings.honorsBonus].every(n => Number.isFinite(n) && n >= 0 && n <= 5)) return { unweighted: null, weighted: null, credits: 0, contributions, diagnostics: ["GPA scale or bonuses are invalid."] };
  for (const book of books) {
    const config = settings.courses[book.courseId];
    // Pass/fail and explicit source exclusions cannot be silently counted.
    if (book.gpaPolicy !== "include" || config?.included === false) continue;
    const credits = config?.credits ?? book.credits;
    const band = gradeBand(grades[book.courseId] ?? null,settings.scale);
    if (credits === null || !Number.isFinite(credits) || credits <= 0 || !band) { diagnostics.push(`Missing grade or positive credits for ${book.courseId}.`); continue; }
    const level = config?.level ?? book.level;
    const bonus = level === "ap" ? settings.apBonus : level === "honors" ? settings.honorsBonus : 0;
    contributions.push({courseId:book.courseId,credits,letter:band.letter,points:band.points,weightedPoints:band.points+bonus});
  }
  const credits = contributions.reduce((s,c) => s+c.credits,0);
  return { unweighted: credits && !diagnostics.length ? contributions.reduce((s,c) => s+c.points*c.credits,0)/credits : null, weighted: credits && !diagnostics.length ? contributions.reduce((s,c) => s+c.weightedPoints*c.credits,0)/credits : null, credits, contributions, diagnostics };
}
