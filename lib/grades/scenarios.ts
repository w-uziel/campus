import type { GradebookSnapshot, GradeScenario, GradebookEntry, FinalGradeComponent } from "./types";
import { validScore } from "./engine";
export function sourceSignature(entry: GradebookEntry | FinalGradeComponent) { return JSON.stringify(entry); }
export function emptyScenario(book: GradebookSnapshot): GradeScenario { return { snapshotId: book.snapshotId, overrides: {}, entries: [], finals: [] }; }
export type ScenarioAction =
  | { type: "score"; id: string; score: number }
  | { type: "exclude"; id: string; excluded: boolean }
  | { type: "add"; entry: GradebookEntry }
  | { type: "add-final"; final: FinalGradeComponent }
  | { type: "rename"; id: string; title: string }
  | { type: "delete" | "reset-entry"; id: string }
  | { type: "reset-category"; categoryId: string; periodId: string }
  | { type: "reset" };
export function applyScenario(book: GradebookSnapshot, scenario?: GradeScenario): GradebookSnapshot {
  if (!scenario) return book;
  const overlay = <T extends GradebookEntry | FinalGradeComponent>(entry: T): T => {
    const change = scenario.overrides[entry.id];
    if (!change || change.sourceSignature !== sourceSignature(entry)) return entry;
    return { ...entry, ...(change.score === undefined ? {} : { earned: change.score, ...("exception" in entry ? { exception: "none" as const } : {}) }), excluded: change.excluded ?? false };
  };
  return { ...book, entries: [...book.entries.map(overlay), ...scenario.entries], finals: [...book.finals.map(overlay), ...scenario.finals] };
}
export function reduceScenario(book: GradebookSnapshot, scenario: GradeScenario, action: ScenarioAction): GradeScenario {
  if (action.type === "reset") return emptyScenario(book);
  if (action.type === "add" || action.type === "add-final") {
    const e = action.type === "add" ? action.entry : action.final;
    const current = applyScenario(book,scenario);
    if ([...current.entries,...current.finals].some(x => x.id === e.id) || !e.id.startsWith("hyp-") || !e.title.trim() || !Number.isFinite(e.possible) || e.possible <= 0 || e.possible > 10000 || (e.earned !== null && !validScore(book,e.possible,e.earned))) return scenario;
    if (action.type === "add") {
      if (!book.categories.some(c => c.id === action.entry.categoryId) || !book.periods.some(p => p.id === action.entry.periodId) || action.entry.itemWeight !== 1) return scenario;
      return { ...scenario, entries: [...scenario.entries, { ...action.entry, exception: "none", hypothetical: true, excluded: false }] };
    }
    if (!Number.isFinite(action.final.weight) || action.final.weight <= 0 || current.finals.reduce((s,f) => s+f.weight,0) + action.final.weight > 100) return scenario;
    return { ...scenario, finals: [...scenario.finals, { ...action.final, hypothetical: true, excluded: false }] };
  }
  if (action.type === "reset-category") {
    const ids = book.entries.filter(e => e.categoryId === action.categoryId && e.periodId === action.periodId).map(e => e.id);
    return { ...scenario, overrides: Object.fromEntries(Object.entries(scenario.overrides).filter(([id]) => !ids.includes(id))), entries: scenario.entries.filter(e => e.categoryId !== action.categoryId || e.periodId !== action.periodId) };
  }
  const source = [...book.entries,...book.finals].find(e => e.id === action.id);
  if (source) {
    const overrides = { ...scenario.overrides };
    if (action.type === "reset-entry") delete overrides[action.id];
    else if (action.type === "score" && validScore(book,source.possible,action.score)) overrides[action.id] = { ...overrides[action.id], sourceSignature: sourceSignature(source), score: action.score };
    else if (action.type === "exclude") overrides[action.id] = { ...overrides[action.id], sourceSignature: sourceSignature(source), excluded: action.excluded };
    return { ...scenario, overrides };
  }
  const itemId = action.id;
  function update<T extends GradebookEntry | FinalGradeComponent>(items: readonly T[]): T[] {
    return items.filter(e => !(e.id === itemId && (action.type === "delete" || action.type === "reset-entry"))).map(e => {
      if (e.id !== itemId) return e;
      if (action.type === "rename" && action.title.trim()) return { ...e, title: action.title.trim().slice(0,120) };
      if (action.type === "score" && validScore(book,e.possible,action.score)) return { ...e, earned: action.score };
      if (action.type === "exclude") return { ...e, excluded: action.excluded };
      return e;
    });
  }
  return { ...scenario, entries: update(scenario.entries), finals: update(scenario.finals) };
}
