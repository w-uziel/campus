import type { GradeGoal, GradeScale, GpaSettings, GradebookSnapshot } from "./types";
import { calculateGpa, validateScale } from "./gpa";
export function normalizeGoal(goal: GradeGoal | undefined, scale: GradeScale): number | null {
  if (!goal || !validateScale(scale) || !goal.value.trim()) return null;
  if (goal.kind === "letter") return scale.bands.find(b => b.letter.toUpperCase() === goal.value.trim().toUpperCase().replace("−","-"))?.min ?? null;
  const value = Number(goal.value);
  return Number.isFinite(value) && value >= 0 && value <= 200 ? value : null;
}
export function gpaCourseThresholds(books: readonly GradebookSnapshot[], grades: Readonly<Record<string,number | null>>, settings: GpaSettings, courseId: string, target: number, weighted: boolean): number[] {
  return settings.scale.bands.filter(b => {
    const gpa = calculateGpa(books,{...grades,[courseId]:b.min},settings);
    const value = weighted ? gpa.weighted : gpa.unweighted;
    return value !== null && value >= target;
  }).map(b => b.min).sort((a,b) => a-b);
}
