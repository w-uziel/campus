"use client";
import { useState } from "react";
import type { FinalGradeComponent, GradebookEntry, GradebookSnapshot } from "@/lib/grades/types";
import { scoreMaximum } from "@/lib/grades/engine";
import { useGradePlanning } from "./grade-planning-provider";
export function ScoreInputs({book,entry,onScore}:{book:GradebookSnapshot;entry:GradebookEntry|FinalGradeComponent;onScore:(score:number)=>void}) {
  const [draft,setDraft]=useState(""); const [unit,setUnit]=useState<"points"|"percentage">("points"); const [error,setError]=useState("");
  const entered=draft===""?null:Number(draft);
  const points=entered===null?null:unit==="points"?entered:entered*entry.possible/100;
  const max=scoreMaximum(book,entry.possible);
  return <form className="gp-score-inputs" onSubmit={e=>{e.preventDefault();if(points===null||!Number.isFinite(points)||points<book.scores.min||points>max+1e-9){setError("Enter a score within the permitted range.");return;}const score=Number((book.scores.min+Math.round((points-book.scores.min)/book.scores.increment)*book.scores.increment).toFixed(8));onScore(score);setError("");setDraft("");}}>
    <label className="sr-only" htmlFor={`score-${entry.id}`}>Hypothetical score for {entry.title}</label><input id={`score-${entry.id}`} className="input" type="number" step="any" min="0" max={unit==="points"?max:book.scores.maxPercent} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={entry.earned===null?"Try score":String(unit==="points"?entry.earned:Number((entry.earned/entry.possible*100).toFixed(2)))}/>
    <select aria-label={`Score unit for ${entry.title}`} value={unit} disabled={entry.possible===0} onChange={e=>{const next=e.target.value as typeof unit;if(draft!==""&&entry.possible>0)setDraft(String(Number((next==="points"?Number(draft)*entry.possible/100:Number(draft)/entry.possible*100).toFixed(6))));setUnit(next);}}><option value="points">pts</option><option value="percentage">%</option></select>
    <button type="submit" className="button secondary">Try score</button><small>{points!==null&&Number.isFinite(points)?`${points.toFixed(2)} pts${entry.possible?` · ${(points/entry.possible*100).toFixed(2)}%`:""}`:`0–${max} pts · ${book.scores.increment} pt steps`}</small>{error&&<small role="alert">{error}</small>}
  </form>;
}
export function EntryScenarioControls({book,entry}:{book:GradebookSnapshot;entry:GradebookEntry|FinalGradeComponent}) {
  const {dispatch}=useGradePlanning();
  return <div className="gp-entry-controls"><ScoreInputs book={book} entry={entry} onScore={score=>dispatch(book.courseId,{type:"score",id:entry.id,score})}/><div className="gp-actions"><button className="button secondary" type="button" onClick={()=>dispatch(book.courseId,{type:"exclude",id:entry.id,excluded:!entry.excluded})}>{entry.excluded?"Undrop":"Drop"}</button><button className="button secondary" type="button" onClick={event=>{
      const focusTarget=event.currentTarget.closest(".gp-category")?.querySelector<HTMLInputElement>(".gp-add input") ?? document.querySelector<HTMLInputElement>(".gp-mode input");
      dispatch(book.courseId,{type:entry.hypothetical?"delete":"reset-entry",id:entry.id});
      if(entry.hypothetical)requestAnimationFrame(()=>focusTarget?.focus());
    }}>{entry.hypothetical?"Delete hypothetical":"Reset item"}</button></div>{entry.hypothetical&&<label>Hypothetical name<input className="input" value={entry.title} maxLength={120} onChange={e=>dispatch(book.courseId,{type:"rename",id:entry.id,title:e.target.value})}/></label>}</div>;
}
export function AddHypothetical({book,periodId,categoryId}:{book:GradebookSnapshot;periodId:string;categoryId:string}) {
  const {dispatch}=useGradePlanning(); const [title,setTitle]=useState("");const [possible,setPossible]=useState("100");
  return <form className="gp-add" onSubmit={e=>{e.preventDefault();dispatch(book.courseId,{type:"add",entry:{id:`hyp-${crypto.randomUUID()}`,title:title.trim()||"Hypothetical assignment",possible:Number(possible),earned:null,periodId,categoryId,exception:"none",itemWeight:1}});setTitle("");}}><label>New hypothetical item<input className="input" value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="Assignment name"/></label><label>Possible points<input className="input" type="number" min="1" max="10000" step="1" required value={possible} onChange={e=>setPossible(e.target.value)}/></label><button type="submit" className="button secondary">Add hypothetical</button></form>;
}
