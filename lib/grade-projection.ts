import type { GradebookSnapshot, GradeScenario } from "./grades/types";
import { calculateCourseGrade } from "./grades/engine";
import { applyScenario, reduceScenario } from "./grades/scenarios";
export type GradeBasis = {mode:"weight";weight:number}|{mode:"points";assignmentPoints:number;categoryId:string;periodId:string};
/** Previews and committed changes share precisely the same engine and reducer. */
export function quickPreview(book:GradebookSnapshot,scenario:GradeScenario,plannedScore:number,basis:GradeBasis){
  const id="hyp-quick-preview";
  const next=basis.mode==="weight"?reduceScenario(book,scenario,{type:"add-final",final:{id,title:"Quick preview",weight:basis.weight,possible:100,earned:plannedScore}}):reduceScenario(book,scenario,{type:"add",entry:{id,title:"Quick preview",possible:basis.assignmentPoints,earned:Number((plannedScore*basis.assignmentPoints/100).toFixed(2)),categoryId:basis.categoryId,periodId:basis.periodId,exception:"none",itemWeight:1}});
  if(next===scenario)return {...calculateCourseGrade(applyScenario(book,scenario)),value:null,diagnostics:["Preview exceeds score, membership, or total final-share limits."]};
  return calculateCourseGrade(applyScenario(book,next));
}
