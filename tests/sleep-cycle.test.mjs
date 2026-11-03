import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState, stateSchema, rate} from '../lib/model.ts';
import {beginRequestedCycle, TRACKING_START} from '../lib/tracking-cycle.ts';
import {planProgress, setStudyLog, studyData, weekFor} from '../lib/study.ts';
import {readBackup, backupDocument} from '../lib/backups.ts';
import {parseSleepDuration, sleepMetrics, sleepNightSchema, sleepTrend} from '../lib/sleep.ts';

const night={date:'2026-11-02',total:450,rem:90,nrem:null,light:270,deep:90,awake:30,bedtime:'23:50',wakeTime:'07:50',rested:4,lateCaffeine:null,bedtimeAlcohol:false,notes:''};

test('Garmin split produces NREM, percentages of sleep and a separate awake fraction',()=>{
  const saved=sleepNightSchema.parse(night), metrics=sleepMetrics(saved);
  assert.equal(metrics.nrem,360);assert.equal(metrics.remPercent,20);assert.equal(metrics.nremPercent,80);
  assert.equal(metrics.asleepShare,93.75);assert.equal(metrics.durationBand,'Within adult reference');
  assert.deepEqual(sleepMetrics({...night,light:null,deep:null,nrem:360}),metrics);
  assert.equal(parseSleepDuration('7:30'),450);assert.equal(parseSleepDuration('0:00'),0);
  assert.equal(parseSleepDuration(''),null);assert.throws(()=>parseSleepDuration('7:60'));
});

test('incomplete stage data stays unknown and inconsistent sleep totals are rejected',()=>{
  const partial={...night,rem:null,nrem:null,light:null,deep:null,awake:null};
  const result=sleepMetrics(sleepNightSchema.parse(partial));
  assert.equal(result.remPercent,null);assert.equal(result.nrem,null);assert.equal(result.asleepShare,null);
  for(const invalid of [{...night,total:410},{...night,nrem:300},{...night,light:null},{...night,total:0},{...night,awake:1200},{...night,wakeTime:null}])assert.equal(sleepNightSchema.safeParse(invalid).success,false);
  assert.equal(sleepNightSchema.safeParse({...night,total:451}).success,true);
});

test('week averages exclude missing nights; schedule changes handle midnight and gaps',()=>{
  const nights=[{...night,date:'2026-10-25',total:100},{...night,date:'2026-10-30',bedtime:'23:50'},
    {...night,date:'2026-10-31',bedtime:'00:10',wakeTime:'08:00'},
    {...night,date:'2026-11-02',total:480,bedtime:'22:00'}];
  const trend=sleepTrend(nights,'2026-11-02');assert.equal(trend.count,3);assert.equal(trend.average,460);
  assert.equal(trend.pairs,1);assert.equal(trend.bedShift,20);assert.equal(trend.wakeShift,10);
  assert.equal(sleepTrend(nights,'2026-09-01').average,null);
});

test('one restart applies the requested weeks, archives earlier progress and keeps later activity',()=>{
  const old=initialState();old.started='2026-09-10';
  old.sessions=[{id:'old',date:'2026-10-29',area:'Finnish',minutes:15,note:'Previous cycle'},
    {id:'recent',date:'2026-11-03',area:'Python',minutes:20,note:'New cycle'}];
  old.life.gratitude=[{date:'2026-10-30',note:'Yesterday'},{date:'2026-11-04',note:'Later'}];
  old.growth.blocks=[{id:'future',date:'2026-11-04',title:'Practice',start:540,minutes:20,area:'GIS',done:false}];
  const snapshot=structuredClone(old), current=beginRequestedCycle(old);
  assert.deepEqual(old,snapshot);assert.equal(current.started,TRACKING_START);
  assert.equal(weekFor(current.study.starts.finnish,TRACKING_START,24),2);
  assert.equal(weekFor(current.study.starts.gis,TRACKING_START,52),1);
  assert.ok(studyData.gis.tasks.some(t=>t.week===1&&t.area==='Python'));
  assert.equal(planProgress(current.study,'finnish').completed,0);assert.equal(planProgress(current.study,'finnish').total,23*7*6);
  assert.equal(planProgress(current.trackingCycle.archive.study,'finnish').completed,46);
  assert.deepEqual(current.sessions.map(s=>s.id),['recent']);assert.deepEqual(current.trackingCycle.archive.sessions.map(s=>s.id),['old']);
  assert.equal(current.life.gratitude[0].note,'Later');assert.equal(current.growth.blocks[0].id,'future');
  assert.deepEqual(current.nutrition,old.nutrition);assert.deepEqual(current.cv,old.cv);assert.deepEqual(current.finance,old.finance);
  assert.equal(beginRequestedCycle(current),current);assert.deepEqual(readBackup(backupDocument(current)),current);
  assert.equal(rate(current,['2026-10-29']).due,0);
});

test('editing a task in the new schedule preserves recent minutes already logged for its old task ID',()=>{
  const s=initialState(), key=studyData.gis.tasks[0].id;
  const log={date:'2026-11-03',minutes:30,passiveMinutes:0,notes:'Existing',evidence:'',status:'done'};
  setStudyLog(s,key,log);const restarted=beginRequestedCycle(s);
  setStudyLog(restarted,key,{...log,date:'2026-11-04',minutes:20});
  assert.deepEqual(restarted.sessions.map(s=>s.minutes),[30,20]);assert.equal(restarted.sessions[0].studyKey,undefined);
  assert.equal(restarted.trackingCycle.archive.study.logs[key].minutes,30);
  const later=beginRequestedCycle(stateSchema.parse(restarted));assert.equal(later.study.logs[key].minutes,20);
});

test('sleep entries and personal targets survive backups; duplicate wake dates are rejected',()=>{
  const s=beginRequestedCycle(initialState());s.sleep={target:465,nights:[night]};
  assert.deepEqual(readBackup(backupDocument(s)).sleep,s.sleep);
  s.sleep.nights.push({...night});assert.equal(stateSchema.safeParse(s).success,false);
});

test('correcting a saved October cycle keeps both archives and active entries across saves and restores',()=>{
  const old=initialState();
  const originalWorkbook=structuredClone(old.study);
  const row={id:'before-october-cycle',area:'GIS',date:'2026-10-30',minutes:15,note:'Earlier work'};
  old.trackingCycle={id:'restart-2026-10-31',date:'2026-10-31',archive:{
    started:'2026-09-01',study:originalWorkbook,sessions:[row],checks:[],milestones:[],meals:[],workouts:[],
    growth:{days:{},blocks:[],focus:[],reviews:{}},life:{gratitude:[],meditations:[],checkins:[],weights:[]},
  }};
  old.started='2026-10-31';
  old.study.starts={finnish:'2026-10-24',gis:'2026-10-31'};
  old.study.firstWeeks={finnish:2,gis:1};old.study.logs={};old.study.checks={};
  const early='finnish-day-8', current='finnish-day-9';
  const log={date:'2026-11-02',minutes:20,passiveMinutes:0,notes:'Earlier session',evidence:'',status:'done'};
  setStudyLog(old,early,log);setStudyLog(old,current,{...log,date:'2026-11-03',notes:'Today'});
  old.study.checks[early+'-anki']=true;old.study.checks[current+'-anki']=true;
  old.study.cards={early:{last:'2026-11-02',next:'2026-11-03',stage:1},now:{last:'2026-11-03',next:'2026-11-04',stage:1}};
  old.sleep={target:465,nights:[night,{...night,date:'2026-11-03'}]};
  old.life.gratitude=[{date:'2026-11-02',note:'Yesterday'},{date:'2026-11-03',note:'Today'}];
  const restored=readBackup(backupDocument(old)), updated=beginRequestedCycle(restored);
  assert.equal(updated.started,'2026-11-03');
  assert.deepEqual(updated.study.starts,{finnish:'2026-10-27',gis:'2026-11-03'});
  assert.deepEqual(updated.trackingCycle.previous,restored.trackingCycle);
  assert.deepEqual(updated.trackingCycle.previous.archive.sessions,[row]);
  assert.deepEqual(updated.trackingCycle.archive.study,restored.study);
  assert.deepEqual(updated.trackingCycle.archive.sessions.map(x=>x.studyKey),[early]);
  assert.deepEqual(updated.trackingCycle.archive.sleepNights,[night]);
  assert.deepEqual(updated.trackingCycle.archive.life.gratitude,[old.life.gratitude[0]]);
  assert.deepEqual(updated.life.gratitude,[old.life.gratitude[1]]);
  assert.deepEqual(updated.sleep,{target:465,nights:[old.sleep.nights[1]]});
  assert.deepEqual(Object.keys(updated.study.logs),[current]);assert.deepEqual(updated.study.checks,{[current+'-anki']:true});
  assert.deepEqual(updated.study.cards,{now:old.study.cards.now});
  setStudyLog(updated,current,{...updated.study.logs[current],minutes:35});
  assert.deepEqual(updated.sessions.map(x=>x.minutes),[35]);
  const saved=readBackup(backupDocument(updated));
  assert.deepEqual(saved,updated);assert.equal(beginRequestedCycle(saved),saved);
  assert.equal(weekFor(saved.study.starts.finnish,'2026-11-09',24),2);
  assert.equal(weekFor(saved.study.starts.gis,'2026-11-10',52),2);
});
