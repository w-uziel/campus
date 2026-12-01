import type { GradeObservation } from "./types";
export function historySeries(observations: readonly GradeObservation[], courseId: string, periodId: string | null) {
  const unique = new Map<string, GradeObservation>();
  for (const o of observations) if (o.courseId === courseId && o.periodId === periodId && Number.isFinite(Date.parse(o.timestamp)) && (o.value === null || Number.isFinite(o.value))) unique.set(o.id,o);
  return [...unique.values()].sort((a,b) => Date.parse(a.timestamp)-Date.parse(b.timestamp));
}
export const percentLabel = (value: number | null | undefined) => value == null ? "—" : `${value.toFixed(2)}%`;
export function gradeDifference(current: number | null | undefined, projected: number | null | undefined) {
  if (current == null || projected == null) return "—";
  const difference=projected-current; return `${difference>=0?"+":""}${difference.toFixed(2)} pp`;
}
