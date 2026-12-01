"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useDemo } from "./demo-provider";
import { applyScenario, reduceScenario, type ScenarioAction } from "@/lib/grades/scenarios";
import { calculateCourseGrade } from "@/lib/grades/engine";
import { defaultPlanningState, PLANNING_KEY, restorePlanningState, savePlanningState, validGpaSettings } from "@/lib/grades/storage";
import type { GradeGoal, GpaSettings } from "@/lib/grades/types";
import { percentLabel } from "@/lib/grades/history";
function usePlanningValue() {
  const {gradebooks,gradeHistory}=useDemo();
  const [state,setState]=useState(()=>defaultPlanningState(gradebooks));
  const [hydrated,setHydrated]=useState(false);
  const [warnings,setWarnings]=useState<string[]>([]);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      try { const restored=restorePlanningState(localStorage.getItem(PLANNING_KEY),gradebooks);setState(restored.state);setWarnings(restored.warnings); }
      catch { setStorageError(true); }
      setHydrated(true);
    },0); return ()=>window.clearTimeout(timer);
  },[gradebooks]);
  useEffect(()=>{
    if(!hydrated) return;
    const timer=window.setTimeout(()=>{
      try {setStorageError(!savePlanningState(localStorage,state));} catch {setStorageError(true);}
    },0); return ()=>window.clearTimeout(timer);
  },[state,hydrated]);
  const dispatch=useCallback((courseId:string,action:ScenarioAction)=>{
    const book=gradebooks.find(b=>b.courseId===courseId); if(!book)return;
    setState(s=>({...s,scenarios:{...s.scenarios,[courseId]:reduceScenario(book,s.scenarios[courseId],action)}}));
  },[gradebooks]);
  const setGoal=useCallback((courseId:string,scope:string,goal:GradeGoal|undefined)=>setState(s=>{
    const goals={...s.goals[courseId]}; if(goal)goals[scope]=goal;else delete goals[scope];
    return {...s,goals:{...s.goals,[courseId]:goals}};
  }),[]);
  const resetGoals=useCallback((courseId:string)=>setState(s=>({...s,goals:{...s.goals,[courseId]:{}}})),[]);
  const setGpa=useCallback((gpa:GpaSettings)=>{if(validGpaSettings(gpa))setState(s=>({...s,gpa}));},[]);
  const setGpaTarget=useCallback((gpaTarget:string)=>setState(s=>({...s,gpaTarget})),[]);
  const setShowProjections=useCallback((showProjections:boolean)=>setState(s=>({...s,showProjections})),[]);
  const calculations=useMemo(()=>Object.fromEntries(gradebooks.map(b=>[b.courseId,{recorded:calculateCourseGrade(b),projected:calculateCourseGrade(applyScenario(b,state.scenarios[b.courseId]))}])),[gradebooks,state.scenarios]);
  return useMemo(()=>({state,gradebooks,gradeHistory,calculations,dispatch,setGoal,resetGoals,setGpa,setGpaTarget,setShowProjections,hydrated,warnings,storageError}),[state,gradebooks,gradeHistory,calculations,dispatch,setGoal,resetGoals,setGpa,setGpaTarget,setShowProjections,hydrated,warnings,storageError]);
}
const PlanningContext=createContext<ReturnType<typeof usePlanningValue>|null>(null);
export function GradePlanningProvider({children}:{children:React.ReactNode}) {
  const value=usePlanningValue(); return <PlanningContext.Provider value={value}>{children}</PlanningContext.Provider>;
}
export function useGradePlanning(){const value=useContext(PlanningContext);if(!value)throw new Error("GradePlanningProvider is required");return value;}
export function ProjectionLabel({courseId}:{courseId:string}) {
  const {state,calculations,hydrated}=useGradePlanning();
  if(!hydrated||!state.showProjections)return null;
  return <small className="gp-projection">Hypothetical {percentLabel(calculations[courseId]?.projected.value)}</small>;
}
export function ProjectionPreference(){
  const {state,setShowProjections,hydrated,warnings,storageError}=useGradePlanning();
  return <div className="gp-preference"><label><input type="checkbox" checked={state.showProjections} disabled={!hydrated} onChange={e=>setShowProjections(e.target.checked)}/> Show labeled projections beside recorded grades outside the simulator</label>{storageError&&<p role="status">Saving is unavailable. Changes work for this visit.</p>}{warnings.map(w=><p role="status" key={w}>{w}</p>)}</div>;
}
