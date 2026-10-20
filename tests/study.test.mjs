import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudyModel} from './load-study-model.mjs';
const {model,study}=await loadStudyModel();
const {stateSchema,initialState}=model;
const {studyData:d,createStudyState,planProgress,setStudyLog,reviewCard,scheduledDate,weekFor}=study;
test('source rows import completely with stable unique IDs and exactly 46 original checkmarks',()=>{
 assert.equal(d.finnish.days.length,315);assert.equal(d.finnish.weeks.length,45);assert.equal(d.finnish.cards.length,2385);assert.equal(d.finnish.cards.filter(c=>c.source==='YLE').length,1710);
 assert.equal(new Set(d.finnish.cards.map(c=>c.id)).size,2385);assert.equal(d.gis.weeks.length,52);assert.equal(d.gis.tasks.length,260);assert.equal(new Set(d.gis.tasks.map(t=>t.id)).size,260);assert.equal(d.gis.skills.length,25);assert.equal(d.gis.projects.length,11);assert.equal(d.finnish.resources.length+d.gis.resources.length,33);
 const s=createStudyState();assert.equal(Object.values(s.checks).filter(Boolean).length,46);assert.equal(planProgress(s,'finnish').total,1008);assert.equal(planProgress(s,'finnish').completed,46);assert.equal(planProgress(s,'gis').completed,0);
});
test('old accounts gain study data without losing existing records and repeated loads preserve changes',()=>{
 const s=initialState();delete s.study;s.meals.push({id:'existing-meal',date:'2026-10-15',name:'Lunch',calories:700,protein:30});s.checks.push({habit:'finnish',date:'2026-10-15'});
 const upgraded=stateSchema.parse(s);assert.deepEqual(upgraded.meals,s.meals);assert.deepEqual(upgraded.checks,s.checks);assert.equal(planProgress(upgraded.study,'finnish').completed,46);
 const key=Object.keys(upgraded.study.checks)[0];upgraded.study.checks[key]=false;assert.equal(stateSchema.parse(upgraded).study.checks[key],false);assert.equal(planProgress(stateSchema.parse(upgraded).study,'finnish').completed,45);
});
test('progress uses checkbox columns not broken cached formula scores',()=>{const s=createStudyState();for(let day=1;day<=168;day++)for(const [key] of study.actionNames)s.checks[`finnish-day-${day}-${key}`]=true;assert.equal(planProgress(s,'finnish').percent,100);s.finnishWeeks=40;assert.equal(planProgress(s,'finnish').total,1680);assert.equal(planProgress(s,'finnish').completed,1008);s.finnishWeeks=45;assert.equal(planProgress(s,'finnish').total,1890);});
test('planned dates and original GIS rest days are preserved across year boundaries',()=>{assert.equal(scheduledDate('2026-09-10',0),'2026-09-10');assert.equal(scheduledDate('2026-09-15',4),'2026-09-19');assert.equal(scheduledDate('2026-09-15',5),'2026-09-20');assert.equal(scheduledDate('2026-09-15',6),'2026-09-21');assert.equal(scheduledDate('2026-12-31',1),'2027-01-01');assert.equal(weekFor('2026-09-10','2026-10-15',24),6);assert.equal(weekFor('2026-09-10','2027-10-15',24),24);});
test('plan minutes create one learning record, edits replace it, zero removes it without clearing task completion',()=>{
 const s=initialState(),key=d.gis.tasks[0].id,log={date:'2026-10-15',minutes:30,passiveMinutes:0,notes:'Completed an overlay analysis',evidence:'Saved a map',status:'done'};
 s.sessions.push({id:'manual',date:'2026-10-15',area:'Python',minutes:10,note:'Unrelated work'});
 setStudyLog(s,key,log);assert.equal(s.sessions.length,2);assert.equal(s.sessions[1].studyKey,key);setStudyLog(s,key,{...log,minutes:40});assert.equal(s.sessions.length,2);assert.equal(s.sessions[1].minutes,40);assert.equal(planProgress(s.study,'gis').minutes,40);
 setStudyLog(s,key,{...log,minutes:0});assert.equal(s.sessions.length,1);assert.equal(planProgress(s.study,'gis').completed,1);assert.equal(stateSchema.safeParse(s).success,true);
});
test('spaced review advances on separate days and Again resets the interval',()=>{const s=createStudyState();reviewCard(s,'core2',true,'2026-10-15');assert.equal(s.cards.core2.next,'2026-10-16');reviewCard(s,'core2',true,'2026-10-15');assert.equal(s.cards.core2.stage,1);reviewCard(s,'core2',true,'2026-10-16');assert.equal(s.cards.core2.next,'2026-10-19');reviewCard(s,'core2',false,'2026-10-17');assert.equal(s.cards.core2.stage,0);assert.equal(s.cards.core2.next,'2026-10-18');});
test('workload totals match workbook and every resource uses an HTTP(S) URL',()=>{for(const [mode,total] of [['normal',405],['busy',200],['minimum',85]])assert.equal(d.gis.tasks.filter(t=>t.week===1).reduce((a,t)=>a+t[mode],0),total);for(const r of [...d.gis.resources,...d.finnish.resources])assert.ok(study.safeResource(r.url));assert.equal(study.safeResource('javascript:alert(1)'),null);});
