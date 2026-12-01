import test from "node:test";import assert from "node:assert/strict";import {loadModule,fixture,plain,near} from "./grades-loader.mjs";
const {emptyScenario,reduceScenario,applyScenario}=loadModule("lib/grades/scenarios.ts");const {calculateCourseGrade}=loadModule("lib/grades/engine.ts");const {freezeSource}=loadModule("lib/mock-gradebooks.ts");
test("every scenario action leaves frozen source, exceptions, and history unchanged",()=>{
  const b=freezeSource(fixture());const before=JSON.stringify(b);let s=emptyScenario(b);
  for(const action of [{type:"score",id:"a",score:95},{type:"exclude",id:"a",excluded:true},{type:"exclude",id:"a",excluded:false},{type:"reset-entry",id:"a"},{type:"add",entry:{...b.entries[1],id:"hyp-one",earned:100}},{type:"rename",id:"hyp-one",title:"Changed"},{type:"delete",id:"hyp-one"},{type:"reset-category",categoryId:"work",periodId:"p"},{type:"reset"}]){s=reduceScenario(b,s,action);applyScenario(b,s);assert.equal(JSON.stringify(b),before);}
  assert.equal(Object.keys(s.overrides).length,0);
});
test("multiple changes, missing-exception override, resets and deletion boundaries",()=>{
  const b=fixture();b.entries[1].exception="missing";let s=emptyScenario(b);s=reduceScenario(b,s,{type:"score",id:"b",score:100});s=reduceScenario(b,s,{type:"score",id:"a",score:90});near(calculateCourseGrade(applyScenario(b,s)).value,95);assert.equal(b.entries[1].exception,"missing");assert.equal(applyScenario(b,s).entries[1].exception,"none");
  s=reduceScenario(b,s,{type:"delete",id:"a"});assert.equal(applyScenario(b,s).entries.length,2);
  s=reduceScenario(b,s,{type:"reset-entry",id:"a"});near(calculateCourseGrade(applyScenario(b,s)).value,90);
  s=reduceScenario(b,s,{type:"reset-category",categoryId:"work",periodId:"p"});near(calculateCourseGrade(applyScenario(b,s)).value,40);
});
test("invalid scores, duplicate hypotheticals, and cross-period reset isolation",()=>{
  const b=fixture();let s=emptyScenario(b);for(const score of [-1,NaN,Infinity,111,.001])assert.equal(reduceScenario(b,s,{type:"score",id:"a",score}).overrides.a,undefined);
  s=reduceScenario(b,s,{type:"add",entry:{...b.entries[1],id:"hyp-one",earned:null}});assert.equal(s.entries.length,1);assert.equal(reduceScenario(b,s,{type:"add",entry:s.entries[0]}).entries.length,1);
  assert.equal(reduceScenario(b,s,{type:"reset-category",categoryId:"work",periodId:"other"}).entries.length,1);
  s=reduceScenario(b,s,{type:"score",id:"hyp-one",score:100});near(calculateCourseGrade(applyScenario(b,s)).value,90);
});
test("stale source signatures cannot apply and finals remain separate",()=>{
  const b=fixture();let s=reduceScenario(b,emptyScenario(b),{type:"score",id:"a",score:100});const changed=plain(b);changed.entries[0].earned=70;near(calculateCourseGrade(applyScenario(changed,s)).value,70);
  s=reduceScenario(b,s,{type:"add-final",final:{id:"hyp-final",title:"Final",weight:20,possible:100,earned:50}});near(calculateCourseGrade(applyScenario(b,s)).value,90);assert.equal(b.finals.length,0);
});
