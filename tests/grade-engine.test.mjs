import test from "node:test";
import assert from "node:assert/strict";
import {loadModule,fixture,near,plain} from "./grades-loader.mjs";
const {calculateCourseGrade,validateGradebookBaseline}=loadModule("lib/grades/engine.ts");
const calc=b=>calculateCourseGrade(b).value;
test("complete immutable demo gradebooks and historical fixtures match recorded precision",()=>{
  const {gradebooks,courses,gradeHistory}=loadModule("lib/mock-data.ts");
  for(const b of gradebooks){assert.equal(validateGradebookBaseline(b).length,0);near(calc(b),courses.find(c=>c.id===b.courseId).grade);assert.ok(Object.isFrozen(b.entries[0]));}
  assert.equal(gradeHistory.length,36);assert.ok(gradeHistory.every(h=>h.provenance==="demo"&&h.value!==null));
  for(const b of gradebooks){near(gradeHistory.find(h=>h.courseId===b.courseId&&h.periodId===null&&h.timestamp.startsWith("2026-10-15")).value,calc(b));}
});
test("official Schoology 12/13 + 11/13 and 15/17 yields 88.35 with unrounded intermediates",()=>{
  const b=fixture();b.method="weighted";b.categories=[{...b.categories[0],weight:50},{...b.categories[0],id:"quiz",weight:50}];
  b.entries=[{...b.entries[0],earned:12,possible:13},{...b.entries[0],id:"b",earned:11,possible:13},{...b.entries[0],id:"c",categoryId:"quiz",earned:15,possible:17}];
  near(calc(b),((23/26)+(15/17))*50);assert.equal(calc(b).toFixed(2),"88.35");
});
test("points vs item-weighted percentages, zero weights, and empty category policies",()=>{
  const b=fixture();b.entries=[{...b.entries[0],possible:10,earned:10},{...b.entries[1],possible:100,earned:50}];near(calc(b),60/110*100);
  b.method="weighted";b.categories[0].method="percentage";near(calc(b),75);b.entries[1].itemWeight=3;near(calc(b),62.5);
  b.categories.push({...b.categories[0],id:"empty",weight:100});b.rules.emptyCategory="zero";near(calc(b),31.25);b.rules.emptyCategory="omit";near(calc(b),62.5);
  b.categories[1].weight=0;near(calc(b),62.5);
});
test("empty category redistribution is even rather than proportional",()=>{
  const b=fixture();b.method="weighted";b.categories=[{...b.categories[0],weight:20},{...b.categories[0],id:"other",weight:60},{...b.categories[0],id:"empty",weight:20}];b.entries=[{...b.entries[0],earned:100},{...b.entries[1],categoryId:"other",earned:50}];near(calc(b),65);
});
test("missing zero, blank, excused, exempt, and workflow fields are distinct",()=>{
  const b=fixture();near(calc(b),80);b.entries[1].exception="missing";near(calc(b),40);b.rules.missing="exclude";near(calc(b),80);
  b.entries[1].earned=0;near(calc(b),40);b.entries[1].exception="exempt";near(calc(b),80);b.entries[1].exception="excused";near(calc(b),80);
  b.entries[1].exception="none";b.entries[1].earned=null;b.entries[1].dismissed=true;b.entries[1].status="done";near(calc(b),80);
});
test("extra credit policies and unknown data never invent a projection",()=>{
  const b=fixture();b.entries[0].earned=110;near(calc(b),110);b.scores.maxPercent=100;assert.equal(calc(b),null);
  b.entries[0].earned=80;b.scores.maxPercent=110;b.entries.push({...b.entries[0],id:"extra",possible:0,earned:5});assert.equal(calc(b),null);b.categories[0].zeroPointExtraCredit=true;near(calc(b),85);
  b.categories[0].method="percentage";assert.equal(calc(b),null);b.complete=false;assert.equal(calc(b),null);
});
test("manual exclusions, drop recalculation, ties, and an empty remainder",()=>{
  const b=fixture();b.entries=[{...b.entries[0],earned:10,possible:20},{...b.entries[1],earned:50},{...b.entries[0],id:"c",earned:90}];b.categories[0].dropLowest=1;
  assert.equal(calculateCourseGrade(b).dropped[0],"a");near(calc(b),70);b.entries[0].excluded=true;assert.equal(calculateCourseGrade(b).dropped[0],"b");near(calc(b),90);b.categories[0].dropLowest=10;assert.equal(calc(b),null);
});
test("periods, finals, category/period/source rounding, and missing membership",()=>{
  const b=fixture();b.entries[0].earned=80.49;b.rules.roundPeriod=0;b.periods.push({id:"q",title:"Other",weight:100});b.entries.push({...b.entries[0],id:"c",periodId:"q",earned:90.49});near(calc(b),85);
  b.finals=[{id:"final",title:"Final",weight:20,possible:100,earned:100}];near(calc(b),88);b.finals[0].earned=null;near(calc(b),85);
  b.entries[0].periodId="unknown";assert.equal(calc(b),null);
});
test("empty gradebooks and malformed numeric/source policies have diagnostics",()=>{
  const b=fixture();b.entries=[];assert.equal(calc(b),null);b.entries=[{...fixture().entries[0],earned:NaN}];assert.ok(validateGradebookBaseline(b).length);b.entries=[];b.rules.missing=undefined;assert.equal(calc(b),null);
});
