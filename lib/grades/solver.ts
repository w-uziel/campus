import type { GradebookSnapshot, GradeScenario, GpaSettings, SolverResult } from "./types";
import { calculateCourseGrade, scoreMaximum } from "./engine";
import { applyScenario, reduceScenario } from "./scenarios";
import { calculateGpa } from "./gpa";
/** Exhaustive permitted-score search: no monotonicity assumption, including drop changes. */
function solve(book: GradebookSnapshot, scenario: GradeScenario, id: string, target: number, evaluate: (book: GradebookSnapshot) => number | null, periodId?: string): SolverResult {
  const projected = applyScenario(book,scenario);
  const entry = [...projected.entries,...projected.finals].find(e => e.id === id);
  const sourceEntry = [...book.entries,...book.finals].find(e => e.id === id);
  if (!entry || (sourceEntry?.earned !== null && !entry.hypothetical) || entry.excluded || ("exception" in entry && ["excused","exempt"].includes(entry.exception)) || !Number.isFinite(target) || target < 0) return { status:"insufficient-data",message:"Select an included ungraded or hypothetical item and a valid target." };
  const maximum = scoreMaximum(book,entry.possible);
  const steps = Math.floor((maximum-book.scores.min)/book.scores.increment+1e-8);
  if (!Number.isFinite(steps) || steps < 0 || steps > 20000) return {status:"insufficient-data",message:"This score range exceeds the supported 20,001-candidate exact search. Use a coarser source increment."};
  const baseline = calculateCourseGrade(projected);
  if (!baseline.complete || (periodId && !baseline.periods[periodId])) return {status:"insufficient-data",message:baseline.diagnostics.join(" ") || "Unknown grading period."};
  let hadData = false;
  for (let i=0;i<=steps;i++) {
    const score = Number((book.scores.min+i*book.scores.increment).toFixed(8));
    const candidate = applyScenario(book,reduceScenario(book,scenario,{type:"score",id,score}));
    const grade = evaluate(candidate);
    if (grade === null || !Number.isFinite(grade)) continue;
    hadData = true;
    if (grade + 1e-10 >= target) return {status:i===0?"already-met":"attainable",score,grade,message:i===0?"The target is met even at the minimum permitted score.":"Minimum permitted score that meets the target."};
  }
  return hadData ? {status:"unattainable",message:"The target cannot be met within this item's permitted scores while other changes stay fixed."} : {status:"insufficient-data",message:"A complete counted grade and GPA configuration are required."};
}
export function solveAssignmentTarget(book: GradebookSnapshot, scenario: GradeScenario, id: string, target: number, periodId?: string): SolverResult {
  return solve(book,scenario,id,target,b => { const c=calculateCourseGrade(b); return periodId ? c.periods[periodId]?.value ?? null : c.value; },periodId);
}
export function solveGpaTarget(books: readonly GradebookSnapshot[], scenarios: Readonly<Record<string,GradeScenario>>, settings: GpaSettings, courseId: string, id: string, target: number, weighted: boolean): SolverResult {
  const book = books.find(b => b.courseId === courseId);
  if (!book || !scenarios[courseId] || book.gpaPolicy !== "include" || settings.courses[courseId]?.included === false) return {status:"insufficient-data",message:"The selected course must be included in GPA."};
  const fixed = Object.fromEntries(books.map(b => [b.courseId,calculateCourseGrade(applyScenario(b,scenarios[b.courseId])).value]));
  return solve(book,scenarios[courseId],id,target,b => {
    const grade=calculateCourseGrade(b).value;
    const gpa=calculateGpa(books,{...fixed,[courseId]:grade},settings);
    return weighted ? gpa.weighted : gpa.unweighted;
  });
}
