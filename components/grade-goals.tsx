"use client";
import { useState } from "react";
import { useGradePlanning } from "./grade-planning-provider";
import { normalizeGoal } from "@/lib/grades/goals";
import type { GradeGoal, GradebookSnapshot } from "@/lib/grades/types";
import { percentLabel } from "@/lib/grades/history";
export function GradeGoals({book,scope}:{book:GradebookSnapshot;scope:string}) {
  const {state,setGoal,resetGoals}=useGradePlanning();const saved=state.goals[book.courseId]?.[scope];
  const [kind,setKind]=useState<GradeGoal["kind"]>(saved?.kind??"percentage");const [value,setValue]=useState(saved?.value??"");const [error,setError]=useState("");
  return <section className="gp-goals"><h3>{scope==="overall"?"Overall course goal":`${book.periods.find(p=>p.id===scope)?.title} goal`}</h3><form className="gp-inline" onSubmit={e=>{e.preventDefault();const goal={kind,value};if(normalizeGoal(goal,book.scale)===null){setError("Enter a valid percentage or a letter in the course scale.");return;}setGoal(book.courseId,scope,goal);setError("");}}><label>Goal format<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setValue("");}}><option value="percentage">Percentage</option><option value="letter">Letter grade</option></select></label><label>Target{kind==="percentage"?<input className="input" required type="number" min="0" max="200" step="any" value={value} onChange={e=>setValue(e.target.value)}/>:<select required value={value} onChange={e=>setValue(e.target.value)}><option value="">Choose letter</option>{book.scale.bands.map(b=><option key={b.letter}>{b.letter}</option>)}</select>}</label><button type="submit" className="button secondary">Save goal</button><button type="button" className="button secondary" onClick={()=>{setGoal(book.courseId,scope,undefined);setValue("");}}>Clear goal</button></form><p className="muted-copy">Saved target: {percentLabel(normalizeGoal(saved,book.scale))}. Letter goals use the band&apos;s minimum percentage.</p>{error&&<p role="alert">{error}</p>}<button type="button" className="gp-text-button" onClick={()=>{resetGoals(book.courseId);setValue("");}}>Reset all goals for this course</button></section>;
}
