/** Normalized read-only source contract. Local task status is deliberately absent. */
export type GradeException = "none" | "missing" | "excused" | "exempt" | "late" | "absent" | "incomplete" | "collected";
export type ScoreRules = Readonly<{ min: number; increment: number; maxPercent: number; zeroPointMax: number }>;
export type GradebookEntry = Readonly<{
  id: string; title: string; categoryId: string; periodId: string; possible: number;
  earned: number | null; exception: GradeException; itemWeight: number;
  hypothetical?: boolean; excluded?: boolean;
}>;
export type GradingCategory = Readonly<{
  id: string; title: string; weight: number; method: "points" | "percentage";
  dropLowest: number; dropRank: "percentage" | "earned"; dropTie: "source-order";
  zeroPointExtraCredit: boolean;
}>;
export type GradingPeriod = Readonly<{ id: string; title: string; weight: number }>;
export type FinalGradeComponent = Readonly<{ id: string; title: string; weight: number; possible: number; earned: number | null; hypothetical?: boolean; excluded?: boolean }>;
export type GradeScale = Readonly<{ name: string; bands: readonly Readonly<{ letter: string; min: number; points: number }>[] }>;
export type GradebookSnapshot = Readonly<{
  courseId: string; snapshotId: string; complete: boolean; recordedGrade: number | null; precision: number;
  method: "points" | "weighted"; categories: readonly GradingCategory[]; periods: readonly GradingPeriod[];
  entries: readonly GradebookEntry[]; finals: readonly FinalGradeComponent[]; scale: GradeScale; scores: ScoreRules;
  rules: Readonly<{ missing: "zero" | "exclude"; emptyCategory: "omit" | "zero" | "distribute-evenly"; emptyPeriod: "omit" | "zero"; roundCategory: number | null; roundPeriod: number | null; roundCourse: number | null }>;
  credits: number | null; level: "regular" | "honors" | "ap"; gpaPolicy: "include" | "exclude" | "pass-fail";
}>;
export type EntryOverride = Readonly<{ sourceSignature: string; score?: number; excluded?: boolean }>;
export type GradeScenario = Readonly<{ snapshotId: string; overrides: Readonly<Record<string, EntryOverride>>; entries: readonly GradebookEntry[]; finals: readonly FinalGradeComponent[] }>;
export type GradeGoal = Readonly<{ kind: "percentage" | "letter"; value: string }>;
export type GpaSettings = Readonly<{ scale: GradeScale; apBonus: number; honorsBonus: number; courses: Readonly<Record<string, Readonly<{ credits: number; level: "regular" | "honors" | "ap"; included: boolean }>>> }>;
export type GradeObservation = Readonly<{ id: string; courseId: string; periodId: string | null; timestamp: string; value: number | null; provenance: "demo" | "source" }>;
export type Calculation = { value: number | null; complete: boolean; diagnostics: string[]; dropped: string[]; earned: number; possible: number };
export type CourseCalculation = Calculation & { periods: Record<string, Calculation & { categories: Record<string, Calculation> }> };
export type SolverResult = { status: "already-met" | "attainable"; score: number; grade: number; message: string } | { status: "unattainable" | "insufficient-data"; message: string };
export type PlanningState = Readonly<{ version: 1; scenarios: Readonly<Record<string, GradeScenario>>; goals: Readonly<Record<string, Readonly<Record<string, GradeGoal>>>>; gpa: GpaSettings; gpaTarget: string; showProjections: boolean }>;
