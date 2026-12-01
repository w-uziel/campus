import type { GradebookSnapshot, PlanningState, GradeScenario, GradeGoal, GpaSettings } from "./types";
import { DEFAULT_GPA, validateScale } from "./gpa";
import { emptyScenario, reduceScenario, sourceSignature } from "./scenarios";
import { normalizeGoal } from "./goals";
import { validScore } from "./engine";
export const PLANNING_KEY="school-view-grade-planning-v1";
const record=(v:unknown): v is Record<string,unknown> => !!v && typeof v==="object" && !Array.isArray(v);
export function defaultPlanningState(books: readonly GradebookSnapshot[]): PlanningState { return {version:1,scenarios:Object.fromEntries(books.map(b=>[b.courseId,emptyScenario(b)])),goals:{},gpa:DEFAULT_GPA,gpaTarget:"",showProjections:false}; }
export function validGpaSettings(value: unknown): value is GpaSettings {
  if (!record(value)) return false;
  const v=value as unknown as GpaSettings;
  return validateScale(v.scale) && [v.apBonus,v.honorsBonus].every(n=>Number.isFinite(n)&&n>=0&&n<=5) && record(v.courses) && Object.values(v.courses).every(c=>record(c)&&Number.isFinite(c.credits)&&c.credits>0&&c.credits<=20&&["regular","honors","ap"].includes(c.level)&&typeof c.included==="boolean");
}
export function restorePlanningState(raw: string | null, books: readonly GradebookSnapshot[]): {state:PlanningState; warnings:string[]} {
  let state=defaultPlanningState(books); const warnings:string[]=[];
  if (!raw) return {state,warnings};
  try {
    const parsed: unknown=JSON.parse(raw);
    if (!record(parsed)||parsed.version!==1) return {state,warnings:["Saved grade-planning version is unsupported; defaults are in use."]};
    const scenarios:Record<string,GradeScenario>={...state.scenarios}; const goals:Record<string,Record<string,GradeGoal>>={};
    for (const book of books) {
      const saved=record(parsed.scenarios)?parsed.scenarios[book.courseId]:null;
      let scenario=emptyScenario(book);
      if (record(saved)) {
        if (saved.snapshotId!==book.snapshotId) warnings.push(`${book.courseId}: source snapshot changed; matching changes were reconciled.`);
        if (record(saved.overrides)) for (const [id,v] of Object.entries(saved.overrides)) {
          const entry=[...book.entries,...book.finals].find(e=>e.id===id);
          if (!record(v)||!entry||v.sourceSignature!==sourceSignature(entry)) { warnings.push(`${book.courseId}: stale change for ${id} was removed.`); continue; }
          if (typeof v.score==="number" && validScore(book,entry.possible,v.score)) scenario=reduceScenario(book,scenario,{type:"score",id,score:v.score});
          if (typeof v.excluded==="boolean") scenario=reduceScenario(book,scenario,{type:"exclude",id,excluded:v.excluded});
        }
        if (Array.isArray(saved.entries)) for (const e of saved.entries.slice(0,200)) {
          if (!record(e)||typeof e.id!=="string"||typeof e.title!=="string"||typeof e.categoryId!=="string"||typeof e.periodId!=="string"||typeof e.possible!=="number"||(e.earned!==null&&typeof e.earned!=="number")) continue;
          scenario=reduceScenario(book,scenario,{type:"add",entry:{id:e.id,title:e.title.slice(0,120),categoryId:e.categoryId,periodId:e.periodId,possible:e.possible,earned:e.earned,exception:"none",itemWeight:1}});
          if(e.excluded===true) scenario=reduceScenario(book,scenario,{type:"exclude",id:e.id,excluded:true});
        }
        if (Array.isArray(saved.finals)) for (const f of saved.finals.slice(0,50)) {
          if (!record(f)||typeof f.id!=="string"||typeof f.title!=="string"||typeof f.weight!=="number"||typeof f.possible!=="number"||(f.earned!==null&&typeof f.earned!=="number")) continue;
          scenario=reduceScenario(book,scenario,{type:"add-final",final:{id:f.id,title:f.title.slice(0,120),weight:f.weight,possible:f.possible,earned:f.earned}});
          if(f.excluded===true) scenario=reduceScenario(book,scenario,{type:"exclude",id:f.id,excluded:true});
        }
      }
      scenarios[book.courseId]=scenario;
      const savedGoals=record(parsed.goals)?parsed.goals[book.courseId]:null;
      if(record(savedGoals)) for (const scope of ["overall",...book.periods.map(p=>p.id)]) {
        const goal=savedGoals[scope];
        if (record(goal)&&["letter","percentage"].includes(String(goal.kind))&&typeof goal.value==="string") {
          const g=goal as GradeGoal;
          if(normalizeGoal(g,book.scale)!==null) (goals[book.courseId]??={})[scope]=g;
        }
      }
    }
    state={...state,scenarios,goals,gpa:validGpaSettings(parsed.gpa)?parsed.gpa:DEFAULT_GPA,gpaTarget:typeof parsed.gpaTarget==="string"&&parsed.gpaTarget.trim()&&Number.isFinite(Number(parsed.gpaTarget))&&Number(parsed.gpaTarget)>=0?parsed.gpaTarget:"",showProjections:parsed.showProjections===true};
  } catch { warnings.push("Saved grade-planning data could not be read; defaults are in use."); }
  return {state,warnings};
}
export function savePlanningState(storage: Pick<Storage,"setItem">, state: PlanningState): boolean { try { storage.setItem(PLANNING_KEY,JSON.stringify(state)); return true; } catch { return false; } }
