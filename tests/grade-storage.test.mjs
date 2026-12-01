import test from "node:test";import assert from "node:assert/strict";import {loadModule,fixture,plain} from "./grades-loader.mjs";
const {defaultPlanningState,restorePlanningState,savePlanningState,PLANNING_KEY}=loadModule("lib/grades/storage.ts");const {reduceScenario,applyScenario}=loadModule("lib/grades/scenarios.ts");const {historySeries}=loadModule("lib/grades/history.ts");
test("round-trip scenarios, independent visibility, goals and GPA without editing mode",()=>{
  const b=fixture();let state=plain(defaultPlanningState([b]));state.scenarios.test=reduceScenario(b,state.scenarios.test,{type:"score",id:"b",score:100});state.scenarios.test=reduceScenario(b,state.scenarios.test,{type:"add",entry:{...b.entries[1],id:"hyp-one",title:"Try",earned:90}});state.showProjections=true;state.goals={test:{overall:{kind:"letter",value:"A"},p:{kind:"percentage",value:"88"}}};state.gpaTarget="3.5";
  const restored=restorePlanningState(JSON.stringify(state),[b]);assert.deepEqual(plain(restored.state),plain(state));assert.ok(!("editing" in restored.state));
});
test("invalid/older payloads, unsafe subsets and changed-source reconciliation",()=>{
  const b=fixture();assert.equal(restorePlanningState("broken",[b]).warnings.length,1);assert.equal(restorePlanningState('{"version":0}',[b]).state.showProjections,false);
  const state=plain(defaultPlanningState([b]));state.scenarios.test=reduceScenario(b,state.scenarios.test,{type:"score",id:"b",score:100});state.scenarios.test=reduceScenario(b,state.scenarios.test,{type:"score",id:"a",score:100});state.gpa={bad:true};state.goals={test:{bad:{kind:"letter",value:"A"},p:{kind:"percentage",value:"NaN"}}};
  const changed=plain(b);changed.snapshotId="changed";changed.entries[0].earned=70;const restored=restorePlanningState(JSON.stringify(state),[changed]);assert.ok(restored.warnings.length>=2);assert.equal(restored.state.scenarios.test.overrides.a,undefined);assert.equal(restored.state.scenarios.test.overrides.b.score,100);assert.deepEqual(plain(restored.state.goals),{});
});
test("quota failure stays usable and only the new storage namespace is written",()=>{
  const b=fixture(),state=defaultPlanningState([b]);assert.equal(savePlanningState({setItem(){throw new Error("quota");}},state),false);const keys=[];assert.equal(savePlanningState({setItem(key){keys.push(key);}},state),true);assert.deepEqual(keys,[PLANNING_KEY]);assert.notEqual(PLANNING_KEY,"campus-demo-v1");
});
test("history deduplicates identity, orders timestamps and preserves gaps and period boundaries",()=>{
  const base={courseId:"test",periodId:null,provenance:"source"};const rows=[{...base,id:"b",timestamp:"2026-10-03T00:00:00Z",value:null},{...base,id:"a",timestamp:"2026-10-01T00:00:00Z",value:80},{...base,id:"a",timestamp:"2026-10-01T00:00:00Z",value:81},{...base,id:"period",periodId:"p",timestamp:"2026-10-01T00:00:00Z",value:90}];const series=historySeries(rows,"test",null);assert.equal(series.length,2);assert.equal(series[0].value,81);assert.equal(series[1].value,null);
});

test("a corrupt GPA band preserves safe scenario changes",()=>{const b=fixture();const state=plain(defaultPlanningState([b]));state.scenarios.test=reduceScenario(b,state.scenarios.test,{type:"score",id:"b",score:95});state.gpa.scale.bands[1]=null;const restored=restorePlanningState(JSON.stringify(state),[b]);assert.equal(restored.state.scenarios.test.overrides.b.score,95);assert.equal(restored.state.gpa.scale.bands[1].letter,"A-");});
