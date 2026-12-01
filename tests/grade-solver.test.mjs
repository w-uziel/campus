import test from "node:test";import assert from "node:assert/strict";import {loadModule,fixture,near,plain} from "./grades-loader.mjs";
const {solveAssignmentTarget,solveGpaTarget}=loadModule("lib/grades/solver.ts");const {emptyScenario,reduceScenario,applyScenario}=loadModule("lib/grades/scenarios.ts");const {calculateCourseGrade}=loadModule("lib/grades/engine.ts");const {DEFAULT_GPA}=loadModule("lib/grades/gpa.ts");
test("minimum score, increment, already-met, unattainable and insufficient-data",()=>{
  const b=fixture();b.scores.increment=1;b.scores.maxPercent=100;const s=emptyScenario(b);const result=solveAssignmentTarget(b,s,"b",90);assert.equal(result.status,"attainable");near(result.score,100);near(result.grade,90);
  assert.equal(solveAssignmentTarget(b,s,"b",95).status,"unattainable");assert.equal(solveAssignmentTarget(b,s,"b",40).status,"already-met");assert.equal(solveAssignmentTarget(b,s,"a",90).status,"insufficient-data");assert.equal(solveAssignmentTarget({...b,complete:false},s,"b",90).status,"insufficient-data");
  b.scores.increment=.25;assert.equal(solveAssignmentTarget(b,s,"b",84.6).score,89.25);
});
test("extra credit upper bound, zero-effective-weight assignments and final targets",()=>{
  const b=fixture();b.scores.increment=1;let s=emptyScenario(b);assert.equal(solveAssignmentTarget(b,s,"b",95).score,110);b.scores.maxPercent=100;assert.equal(solveAssignmentTarget(b,s,"b",95).status,"unattainable");
  b.method="weighted";b.categories.push({...b.categories[0],id:"ignored",weight:0});b.entries[1].categoryId="ignored";assert.equal(solveAssignmentTarget(b,s,"b",81).status,"unattainable");
  b.finals=[{id:"f",title:"Final",weight:20,earned:null,possible:100}];assert.equal(solveAssignmentTarget(b,s,"f",84).score,100);
});
test("solver agrees with independently enumerated small drop fixtures for every target",()=>{
  const b=fixture();b.scores.increment=1;b.scores.maxPercent=100;b.entries=[{...b.entries[0],earned:2,possible:5},{...b.entries[1],possible:5},{...b.entries[0],id:"c",earned:4,possible:5}];b.categories[0].dropLowest=1;const s=emptyScenario(b);
  // Lowest percentage is dropped; at each candidate retain the two highest scores.
  for(let target=0;target<=110;target+=5){const expected=Array.from({length:6},(_,score)=>({score,grade:[2,4,score].sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0)/10*100})).find(c=>c.grade>=target);const actual=solveAssignmentTarget(b,s,"b",target);if(expected)near(actual.score,expected.score);else assert.equal(actual.status,"unattainable");}
});
test("active hypothetical scores, periods and finals stay fixed while solving",()=>{
  const b=fixture();b.scores.increment=1;let s=emptyScenario(b);s=reduceScenario(b,s,{type:"score",id:"a",score:100});assert.equal(solveAssignmentTarget(b,s,"b",90,"p").score,80);assert.equal(solveAssignmentTarget(b,s,"b",90,"unknown").status,"insufficient-data");
  const before=JSON.stringify(s);solveAssignmentTarget(b,s,"b",90);assert.equal(JSON.stringify(s),before);
});
test("GPA target solves discrete bands and preserves other course scenario",()=>{
  const a={...fixture(),courseId:"a",credits:1,level:"regular"},b={...fixture(),courseId:"b",credits:1,level:"regular"};a.scores.increment=1;b.entries[0].earned=85;
  const scenarios={a:emptyScenario(a),b:emptyScenario(b)};const before=JSON.stringify(scenarios);
  const r=solveGpaTarget([a,b],scenarios,DEFAULT_GPA,"a","b",3.5,false);assert.equal(r.status,"attainable");assert.equal(r.score,106);near(r.grade,3.5);assert.equal(solveGpaTarget([a,b],scenarios,DEFAULT_GPA,"a","b",3.8,false).status,"unattainable");assert.equal(JSON.stringify(scenarios),before);
});

test("an originally ungraded item remains eligible after trying a score",()=>{const b=fixture();b.scores.increment=1;const s=reduceScenario(b,emptyScenario(b),{type:"score",id:"b",score:50});assert.equal(solveAssignmentTarget(b,s,"b",90).score,100);});
