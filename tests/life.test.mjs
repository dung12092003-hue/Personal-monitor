import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {loadStudyModel} from './load-study-model.mjs';
const modulePath=new URL(`../lib/.life-only-${process.pid}.mjs`,import.meta.url);
writeFileSync(modulePath,ts.transpile(readFileSync(new URL('../lib/life.ts',import.meta.url),'utf8'),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}));
const {calendarDays,moveCalendar,timerSessions,createLife,lifeSchema}=await import(modulePath.href);unlinkSync(modulePath);
const {model}=await loadStudyModel();
test('new account contains no inherited financial, body, wellbeing or task data',()=>{
 const s=model.initialState();assert.deepEqual(s.life,createLife());assert.deepEqual(s.life.weights,[]);assert.deepEqual(s.life.checkins,[]);assert.equal(s.life.timer,null);assert.equal(s.settings.calories,0);assert.equal(s.settings.protein,0);
 assert.equal(Object.keys(s).some(k=>/finance|bank|account/i.test(k)),false);
});
test('month calendar follows selected year and handles February and year changes',()=>{
 const feb=calendarDays('2024-02-15','month');assert.equal(feb.filter(Boolean).length,29);assert.equal(feb[3],'2024-02-01');assert.equal(feb.length%7,0);
 assert.equal(calendarDays('2026-02-01','month').filter(Boolean).length,28);
 assert.equal(calendarDays('2026-10-19','month').filter(Boolean).at(-1),'2026-10-31');
 assert.equal(moveCalendar('2026-12-31','month',1),'2027-01-01');assert.equal(moveCalendar('2026-03-31','month',-1),'2026-02-01');
});
test('week calendar starts Monday and crosses years without fixed dates',()=>{
 assert.deepEqual(calendarDays('2027-01-01','week'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
 assert.equal(moveCalendar('2026-12-31','week',1),'2027-01-07');
});
const timer={id:'test',start:'2026-10-19T20:59:00.000Z',area:'Finnish',note:'Review vocabulary'};
test('focus timer splits elapsed minutes at Helsinki midnight and preserves its identity',()=>{
 const end=Date.parse('2026-10-19T21:02:00.000Z');const rows=timerSessions(timer,end,'Europe/Helsinki');
 assert.deepEqual(rows.map(x=>[x.date,x.minutes]),[['2026-10-19',1],['2026-10-20',2]]);
 assert.deepEqual(timerSessions(timer,end,'Europe/Helsinki'),rows);
 const s=model.initialState();s.sessions=rows;assert.equal(model.stateSchema.safeParse(s).success,true);
});
test('focus time uses elapsed UTC across daylight saving and rejects stale/short timers',()=>{
 const t={...timer,start:'2026-10-25T00:30:00.000Z'};
 assert.equal(timerSessions(t,Date.parse('2026-10-25T02:30:00Z'),'Europe/Helsinki')[0].minutes,120);
 assert.throws(()=>timerSessions(timer,Date.parse(timer.start)+59000,'Europe/Helsinki'),/one minute/);
 assert.throws(()=>timerSessions(timer,Date.parse(timer.start)-1000,'Europe/Helsinki'),/one minute/);
 assert.throws(()=>timerSessions(timer,Date.parse(timer.start)+25*3600000,'Europe/Helsinki'),/24 hours/);
});
test('invalid measurements and impossible dates are rejected; optional modules stay blank',()=>{
 const s=createLife();s.weights=[{date:'2026-02-30',kg:75}];assert.equal(lifeSchema.safeParse(s).success,false);
 s.weights=[{date:'2026-10-19',kg:0}];assert.equal(lifeSchema.safeParse(s).success,false);
 s.weights=[];s.checkins=[{date:'2026-10-19',mood:6,energy:3,stress:2,note:''}];assert.equal(lifeSchema.safeParse(s).success,false);
 const old=model.initialState();delete old.life;assert.deepEqual(model.stateSchema.parse(old).life,createLife());
});
