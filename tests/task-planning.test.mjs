import test from 'node:test';
import assert from 'node:assert/strict';
import { loadModule, plain } from './grades-loader.mjs';
const { makeDue, suggestUrgent, quadrant, readPlanning, quickAdd } = loadModule('lib/task-planning.ts');
const now = Date.parse('2026-10-17T12:00:00Z');
const task = iso => ({due:{timeDisplayed:true,iso,warnings:[]}});
test('urgency includes exact threshold and overdue; excludes date-only, warnings, and existing choices',()=>{
  assert.equal(suggestUrgent(task('2026-10-19T00:00:00Z'),36,now),true);
  assert.equal(suggestUrgent(task('2026-10-19T00:00:01Z'),36,now),false);
  assert.equal(suggestUrgent(task('2020-01-01T00:00:00Z'),36,now),true);
  for(const value of [false,true]) assert.equal(suggestUrgent({...task('2026-10-17T12:00:00Z'),urgent:value},36,now),false);
  assert.equal(suggestUrgent({due:makeDue('2026-10-17')},36,now),false);
  assert.equal(suggestUrgent(task('invalid'),36,now),false);
  assert.equal(suggestUrgent({due:{...task('2026-10-17T12:00:00Z').due,warnings:['uncertain']}},36,now),false);
});
test('both dimensions are required; false is an explicit classification',()=>{
  assert.equal(quadrant({important:false}),'unclassified');
  assert.equal(quadrant({urgent:false,important:false}),'false-false');
});
test('planning survives roundtrip without admitting source scores and cleans removed tags',()=>{
  const p={personal:[{id:'personal_1',personal:true,title:'Read',description:'',courseId:'',points:999,status:'graded',score:100}],patches:{personal_1:{title:'Edited',urgent:false,important:true,tagIds:['a','gone'],due:makeDue('2026-10-18','15:30'),score:999}},tags:[{id:'a',name:'Study',color:'#123456'}],urgencyHours:48};
  const result=readPlanning(JSON.stringify(p));
  assert.equal(result.personal[0].points,null);assert.equal(result.personal[0].score,undefined);
  assert.equal(result.patches.personal_1.score,undefined);assert.equal(result.patches.personal_1.urgent,false);
  assert.deepEqual(plain(result.patches.personal_1.tagIds),['a']);
  assert.equal(result.patches.personal_1.due.iso,p.patches.personal_1.due.iso);
  assert.equal(readPlanning('{bad').urgencyHours,36);
});
test('quick-add previews course, tags and valid dates while preserving ambiguous text',()=>{
  const courses=[{id:'bio',name:'Biology'}],tags=[{id:'a',name:'Study'},{id:'b',name:'Test prep'}];
  const p=quickAdd('Read tomorrow 16:30 @Biology #Study #"Test prep"',courses,tags,new Date('2026-10-17T12:00:00'));
  assert.deepEqual(plain(p),{title:'Read',courseId:'bio',tagIds:['a','b'],date:'2026-10-18',time:'16:30'});
  assert.equal(quickAdd('Read 2026-02-31 #unknown',courses,tags).date,'');
  assert.equal(quickAdd('Read next week',courses,tags).title,'Read next week');
});
test('local timed deadlines preserve local wall clock through ISO serialization',()=>{
  const due=makeDue('2026-11-02','16:45');const d=new Date(due.iso);
  assert.equal(d.getHours(),16);assert.equal(d.getMinutes(),45);assert.equal(due.timeDisplayed,true);
  assert.equal(makeDue().iso,null);assert.equal(makeDue('2026-11-02').timeDisplayed,false);
});
test('quick-add leaves unknown tag and course prefixes intact',()=>{
  const result=quickAdd('Read #StudyBuddy @BiologyPlus', [{id:'bio',name:'Biology'}], [{id:'tag',name:'Study'}]);
  assert.equal(result.title,'Read #StudyBuddy @BiologyPlus');assert.equal(result.courseId,'');assert.equal(result.tagIds.length,0);
});
test('malformed saved deadline display fields cannot break rendering',()=>{
  const result=readPlanning(JSON.stringify({patches:{a:{due:{date:'2026-10-18',iso:null,text:{bad:1},warnings:[42],timeDisplayed:false}}}}));
  assert.equal(result.patches.a.due.text,'2026-10-18');assert.equal(result.patches.a.due.warnings.length,0);
});
