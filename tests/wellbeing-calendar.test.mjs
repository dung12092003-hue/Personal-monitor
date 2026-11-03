import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState,stateSchema} from '../lib/model.ts';
import {calendarDays,meditationSessions} from '../lib/life.ts';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CalendarSchedule,LifeCalendar} from '../app/life-panels.tsx';
import {readBackup} from '../lib/backups.ts';
import {eventOnDay,eventTimeLabel,fetchGoogleCalendars,fetchGoogleEvents,GoogleCalendarError,validGoogleClientId} from '../lib/google-calendar.ts';

test('older wellbeing data survives migration; gratitude and meditation round-trip independently',()=>{
 const old=initialState();old.life.checkins=[{date:'2026-10-30',mood:4,energy:3,stress:2,note:'An older reflection'}];old.life.weights=[{date:'2026-10-30',kg:68}];
 for(const key of ['gratitude','meditations','meditationTimer','googleCalendar'])delete old.life[key];
 const upgraded=stateSchema.parse(old);assert.deepEqual(upgraded.life.checkins,old.life.checkins);assert.deepEqual(upgraded.life.weights,old.life.weights);assert.deepEqual(upgraded.life.gratitude,[]);assert.equal(upgraded.life.meditationTimer,null);
 upgraded.life.gratitude=[{date:'2026-10-30',note:'A warm meal and a good friend.'}];upgraded.life.meditations=[{id:'one',date:'2026-10-30',minutes:12,note:'Breathing'}];
 assert.deepEqual(stateSchema.parse(JSON.parse(JSON.stringify(upgraded))),upgraded);
 upgraded.life.meditations[0].minutes=-1;assert.equal(stateSchema.safeParse(upgraded).success,false);
 upgraded.life.meditations[0].minutes=12;upgraded.life.gratitude[0].date='2026-02-30';assert.equal(stateSchema.safeParse(upgraded).success,false);
});

test('meditation timer splits at local midnight, stays deterministic and rejects short/stale sessions',()=>{
 const timer={id:'quiet',start:'2026-10-30T21:59:00.000Z'},end=Date.parse('2026-10-30T22:02:00Z');
 const rows=meditationSessions(timer,end,'Europe/Helsinki');
 assert.deepEqual(rows.map(x=>[x.id,x.date,x.minutes]),[['meditation-quiet-2026-10-30','2026-10-30',1],['meditation-quiet-2026-10-31','2026-10-31',2]]);
 assert.deepEqual(meditationSessions(timer,end,'Europe/Helsinki'),rows);
 assert.throws(()=>meditationSessions(timer,Date.parse(timer.start)+59999,'Europe/Helsinki'),/one minute/);
 assert.throws(()=>meditationSessions(timer,Date.parse(timer.start)+25*3600000,'Europe/Helsinki'),/24 hours/);
 const s=initialState();s.life.meditations=rows;assert.equal(stateSchema.safeParse(s).success,true);
 s.life.meditationTimer=timer;assert.equal(readBackup(s).life.meditationTimer,null);assert.deepEqual(readBackup(s).life.meditations,rows);
 s.life.meditations.push({...rows[0]});assert.throws(()=>readBackup(s),/duplicate/);
});

test('calendar grouping respects exclusive all-day end and local midnight across DST',()=>{
 const allDay={id:'holiday',start:{date:'2026-10-30'},end:{date:'2026-11-02'}};
 assert.equal(eventOnDay(allDay,'2026-11-01','Europe/Helsinki'),true);assert.equal(eventOnDay(allDay,'2026-11-02','Europe/Helsinki'),false);assert.equal(eventTimeLabel(allDay,'Europe/Helsinki'),'All day');
 const night={id:'late',start:{dateTime:'2026-10-30T21:30:00Z'},end:{dateTime:'2026-10-30T22:00:00Z'}};
 assert.equal(eventOnDay(night,'2026-10-30','Europe/Helsinki'),true);assert.equal(eventOnDay(night,'2026-10-31','Europe/Helsinki'),false);
 const dst={id:'clock',start:{dateTime:'2026-10-25T00:30:00Z'},end:{dateTime:'2026-10-25T02:30:00Z'}};
 assert.equal(eventTimeLabel(dst,'Europe/Helsinki'),'03:30–04:30');assert.equal(eventOnDay({...dst,status:'cancelled'},'2026-10-25','Europe/Helsinki'),false);
 assert.equal(eventOnDay({id:'bad',start:{},end:{}},'2026-10-25','Europe/Helsinki'),false);
});

test('calendar API follows pages, sends token only in header, expands recurrence and clips local dates',async()=>{
 const original=global.fetch,seen=[];
 try{
  global.fetch=async(url,init)=>{const u=new URL(url);seen.push({u,init});if(u.pathname.endsWith('/calendarList'))return Response.json(u.searchParams.has('pageToken')?{items:[{id:'second',summary:'Study'}]}:{items:[{id:'first',summary:'Personal',primary:true}],nextPageToken:'next'});
   return Response.json({items:[{id:'inside',start:{dateTime:'2026-10-31T21:30:00Z'},end:{dateTime:'2026-10-31T22:00:00Z'}},{id:'outside',start:{date:'2026-11-01'},end:{date:'2026-11-02'}}]});};
  assert.equal((await fetchGoogleCalendars('test-token')).length,2);
  const events=await fetchGoogleEvents('test-token','name@example.com','2026-10-30','month','Europe/Helsinki');assert.deepEqual(events.map(x=>x.id),['inside']);
  for(const call of seen){assert.equal(call.init.headers.Authorization,'Bearer test-token');assert.equal(call.u.href.includes('test-token'),false);assert.equal(call.init.credentials,'omit');}
  assert.equal(seen[2].u.searchParams.get('singleEvents'),'true');assert.equal(seen[2].u.searchParams.get('timeZone'),'Europe/Helsinki');assert.equal(seen[2].u.searchParams.get('timeMin'),'2026-09-30T00:00:00.000Z');
 }finally{global.fetch=original;}
});

test('Google API errors and cancellation propagate without pretending the calendar is empty',async()=>{
 const original=global.fetch;
 try{
  for(const status of [401,403,429]){global.fetch=async()=>new Response('{}',{status});await assert.rejects(fetchGoogleCalendars('test-token'),e=>e instanceof GoogleCalendarError&&e.status===status);}
  const controller=new AbortController();controller.abort();global.fetch=async(_url,init)=>{init.signal.throwIfAborted();};await assert.rejects(fetchGoogleCalendars('test-token',controller.signal),e=>e.name==='AbortError');
 }finally{global.fetch=original;}
});

test('only public OAuth configuration belongs in saved state, never tokens or Google events',()=>{
 const s=initialState();s.life.googleCalendar={clientId:'123-demo.apps.googleusercontent.com',accessToken:'secret',events:[{summary:'private event'}]};
 const parsed=stateSchema.parse(s);assert.deepEqual(parsed.life.googleCalendar,{clientId:'123-demo.apps.googleusercontent.com'});assert.equal(JSON.stringify(parsed).includes('secret'),false);
 assert.equal(validGoogleClientId('123-demo.apps.googleusercontent.com'),true);assert.equal(validGoogleClientId('https://evil.example/'),false);
 s.life.googleCalendar.clientId='not-a-client';assert.equal(stateSchema.safeParse(s).success,false);
});

test('shared week and month show Google events and planner entries for the same day in time order',()=>{
 const s=initialState(), selected='2026-11-03';
 s.growth.blocks=[{id:'block',date:selected,title:'Prepare for lecture',start:540,minutes:20,area:'GIS',done:false}];
 s.life.tasks=[{id:'course',title:'Finish course reflection',due:selected,priority:'medium',done:false}];
 const events=[
  {id:'midnight',summary:'Evening workshop',start:{dateTime:'2026-11-02T19:00:00Z'},end:{dateTime:'2026-11-02T22:00:00Z'}},
  {id:'lecture',summary:'Campus lecture',location:'Room A',description:'Bring notes',start:{dateTime:'2026-11-03T08:00:00Z'},end:{dateTime:'2026-11-03T09:00:00Z'}},
  {id:'trip',summary:'Reading week',start:{date:'2026-11-02'},end:{date:'2026-11-05'}},
 ];
 for(const mode of ['month','week']){
  const render=(rows,googleLoaded)=>renderToStaticMarkup(createElement(CalendarSchedule,{state:s,cells:calendarDays(selected,mode),selected,today:selected,mode,events:rows,googleLoaded,selectDay:()=>{},onLearning:()=>{}}));
  const html=render(events,true), detail=html.slice(html.indexOf('class="calendar-details"'));
  assert.match(html,/Tuesday, 3 November 2026, 1 task, 0 practice logs, 2 Google events/);
  assert.match(html,/Thursday, 5 November 2026, 0 tasks, 0 practice logs, 0 Google events/);
  assert.ok(detail.indexOf('Reading week')>=0&&detail.indexOf('Reading week')<detail.indexOf('Prepare for lecture'));
  assert.ok(detail.indexOf('Prepare for lecture')<detail.indexOf('Campus lecture'));
  for(const text of ['Finish course reflection','10:00–11:00','Room A','Bring notes'])assert.ok(detail.includes(text));
  assert.equal(detail.includes('Evening workshop'),false);
  const offline=render([],false);assert.match(offline,/Prepare for lecture/);assert.match(offline,/Finish course reflection/);assert.doesNotMatch(offline,/Campus lecture|0 Google events/);
 }
});

test('an account with an existing client ID opens one planner with its connection controls',()=>{
 const s=initialState();s.life.googleCalendar={clientId:'123-demo.apps.googleusercontent.com'};
 const html=renderToStaticMarkup(createElement(LifeCalendar,{state:s,date:'2026-11-03',today:'2026-11-03',busy:false,change:async()=>true,onLearning:()=>{},
  connection:{ready:true,connecting:false,grant:null,message:'',prepare:async()=>{},clear:()=>{},connect:()=>{},disconnect:()=>{}}}));
 assert.match(html,/Connect Google Calendar/);assert.match(html,/aria-label="Combined calendar"/);
 assert.doesNotMatch(html,/Calendar source|One-time Google setup|Week agenda/);
});
