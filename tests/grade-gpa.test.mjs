import test from "node:test";import assert from "node:assert/strict";import {loadModule,fixture,near,plain} from "./grades-loader.mjs";
const {calculateGpa,DEFAULT_GPA,DEMO_SCALE,gradeBand,validateScale}=loadModule("lib/grades/gpa.ts");const {normalizeGoal,gpaCourseThresholds}=loadModule("lib/grades/goals.ts");
test("credit weighted GPA, levels, exclusions and configured mappings",()=>{
  const a={...fixture(),courseId:"a",credits:1,level:"ap"},b={...fixture(),courseId:"b",credits:.5,level:"honors"};
  const result=calculateGpa([a,b],{a:95,b:85},DEFAULT_GPA);near(result.unweighted,3.6666666666666665);near(result.weighted,(5+3.5*.5)/1.5);near(result.credits,1.5);
  const settings={...DEFAULT_GPA,courses:{b:{included:false,credits:2,level:"regular"}}};near(calculateGpa([a,b],{a:95,b:85},settings).unweighted,4);
  assert.equal(calculateGpa([{...a,gpaPolicy:"pass-fail"},b],{a:95,b:85},DEFAULT_GPA).contributions.length,1);
});
test("unknown grades and credits never assume school policy",()=>{
  const b=fixture();assert.equal(calculateGpa([{...b,credits:null}],{test:95},DEFAULT_GPA).unweighted,null);assert.equal(calculateGpa([b],{test:null},DEFAULT_GPA).unweighted,null);
  assert.equal(calculateGpa([b],{test:95},{...DEFAULT_GPA,apBonus:NaN}).unweighted,null);assert.equal(calculateGpa([],{},DEFAULT_GPA).unweighted,null);
});
test("letter boundaries and percentage goals use the configured scale",()=>{
  assert.equal(gradeBand(92.999,DEMO_SCALE).letter,"A-");assert.equal(gradeBand(93,DEMO_SCALE).points,4);assert.equal(normalizeGoal({kind:"letter",value:"B+"},DEMO_SCALE),87);assert.equal(normalizeGoal({kind:"percentage",value:"88.5"},DEMO_SCALE),88.5);
  for(const value of ["", "NaN", "-1", "201"])assert.equal(normalizeGoal({kind:"percentage",value},DEMO_SCALE),null);
  const invalid=plain(DEMO_SCALE);invalid.bands[1].min=94;assert.equal(validateScale(invalid),false);
});
test("GPA thresholds use discrete points with the other courses fixed",()=>{
  const a={...fixture(),courseId:"a",credits:1,level:"regular"},b={...fixture(),courseId:"b",credits:1,level:"regular"};
  assert.equal(gpaCourseThresholds([a,b],{a:80,b:85},DEFAULT_GPA,"a",3.5,false)[0],93);assert.equal(gpaCourseThresholds([a,b],{a:80,b:85},DEFAULT_GPA,"a",3.8,false).length,0);
});
