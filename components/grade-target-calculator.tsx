"use client";
import { useState } from "react";
import { useGradePlanning } from "./grade-planning-provider";
import { applyScenario } from "@/lib/grades/scenarios";
import { solveAssignmentTarget, solveGpaTarget } from "@/lib/grades/solver";
import { normalizeGoal } from "@/lib/grades/goals";
import type { GradebookSnapshot, SolverResult } from "@/lib/grades/types";
export function GradeTargetCalculator({book,scope="overall",editing=false}:{book:GradebookSnapshot;scope?:string;editing?:boolean}) {
  const {state,gradebooks,dispatch}=useGradePlanning();
  const active=applyScenario(book,state.scenarios[book.courseId]);
  const entries=[...active.entries.filter(e=>scope==="overall"||e.periodId===scope),...(scope==="overall"?active.finals:[])].filter(e=>([...book.entries,...book.finals].find(source=>source.id===e.id)?.earned===null||e.hypothetical)&&!e.excluded&&!("exception" in e&&["excused","exempt"].includes(e.exception)));
  const [id,setId]=useState("");const [mode,setMode]=useState("course");const [target,setTarget]=useState("");const [result,setResult]=useState<SolverResult|null>(null);
  const selected=entries.find(e=>e.id===id)??entries[0];
  const savedGoal=mode==="course"?normalizeGoal(state.goals[book.courseId]?.[scope],book.scale):state.gpaTarget.trim()?Number(state.gpaTarget):null;
  // Invalidate displayed answers when the data or configuration changes.
  const context=JSON.stringify([state.scenarios,state.gpa,scope,mode,target,selected?.id,savedGoal,book.snapshotId]);
  const [solvedContext,setSolvedContext]=useState("");const currentResult=solvedContext===context?result:null;
  return <section className="content-card gp-panel"><h2>Score needed</h2><p className="muted-copy">Hold all other hypothetical changes fixed. Course targets use {scope==="overall"?"the overall course":book.periods.find(p=>p.id===scope)?.title}; GPA uses current-term course grades.</p><form className="gp-inline" onSubmit={e=>{e.preventDefault();if(!selected)return;const t=target.trim()?Number(target):savedGoal;if(t===null){setResult({status:"insufficient-data",message:"Enter a target or save a goal first."});}else setResult(mode==="course"?solveAssignmentTarget(book,state.scenarios[book.courseId],selected.id,t,scope==="overall"?undefined:scope):solveGpaTarget(gradebooks,state.scenarios,state.gpa,book.courseId,selected.id,t,mode==="weighted"));setSolvedContext(context);}}>
    <label>Target type<select value={mode} onChange={e=>setMode(e.target.value)}><option value="course">Course percentage</option><option value="unweighted">Overall unweighted GPA</option><option value="weighted">Overall weighted GPA</option></select></label><label>Ungraded / hypothetical item<select value={selected?.id??""} onChange={e=>setId(e.target.value)}>{!entries.length&&<option value="">No eligible items</option>}{entries.map(e=><option key={e.id} value={e.id}>{e.title}{"weight" in e?" (final)":""}</option>)}</select></label><label>{mode==="course"?"Target %":"Target GPA"}<input className="input" type="number" min="0" max={mode==="course"?200:15} step="any" value={target} placeholder={savedGoal===null?"Enter target":String(savedGoal)} onChange={e=>setTarget(e.target.value)}/></label><button type="submit" className="button" disabled={!selected}>Calculate minimum</button></form>
    {currentResult&&<div className="gp-solver-result" role="status"><strong>{currentResult.status.replaceAll("-"," ")}</strong><p>{currentResult.message}</p>{"score" in currentResult&&selected&&<><p>Required: <strong>{currentResult.score.toFixed(2)} / {selected.possible} pts</strong> · {selected.possible?(currentResult.score/selected.possible*100).toFixed(2):"—"}% · Result: {currentResult.grade.toFixed(mode==="course"?2:3)}{mode==="course"?"%":" GPA"}</p>{editing&&<button className="button secondary" type="button" onClick={()=>dispatch(book.courseId,{type:"score",id:selected.id,score:currentResult.score})}>Use score in scenario</button>}</>}</div>}
  </section>;
}
