'use client';
import { createId } from '../lib/id';
import React,{useEffect,useState} from 'react';
import GoogleCalendarPanel from './google-calendar-panel';
import DayPlanner from './day-planner';
import type {GoogleCalendarConnection} from './use-google-calendar';
import {CalendarDays,ChevronLeft,ChevronRight,Clock,Plus,Trash2,Check,BookOpen} from 'lucide-react';
import {learningAreas} from '../lib/learning';
import {State,dayKey,planned} from '../lib/model';
import {calendarDays,moveCalendar,timerSessions} from '../lib/life';
import {studyData} from '../lib/study';
import {clockTime} from '../lib/growth';
import {googleEventsByDay,eventStartMinute,eventTimeLabel,type GoogleEvent} from '../lib/google-calendar';
type Props={state:State,busy:boolean,date:string,today:string,change:(fn:(draft:State)=>void)=>Promise<boolean>};
const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0);
const dateTitle=(date:string)=>new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const field=(label:string,children:React.ReactNode)=><label className="field"><span>{label}</span>{children}</label>;

/** Persistent version of the supplied app's sidebar work timer. */
export function FocusTimer({state:s,busy,change}:Omit<Props,'date'|'today'>){
 const [now,setNow]=useState(Date.now()),[area,setArea]=useState<State['sessions'][number]['area']>('Finnish'),[note,setNote]=useState(''),[target,setTarget]=useState(25),[reflection,setReflection]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id);},[]);
 const timer=s.life.timer,seconds=timer?Math.max(0,Math.floor((now-Date.parse(timer.start))/1000)):0;
 const clock=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
 async function start(){
  setError('');setNotice('');
  if(!Number.isInteger(target)||target<1||target>240){setError('Choose a focus goal between 1 and 240 minutes.');return;}
  const ok=await change(d=>{if(!d.life.timer)d.life.timer={id:createId(),start:new Date().toISOString(),area,note,target,distractions:0};});
  if(!ok)setError('Timer was not started. Check the sync message and try again.');
 }
 async function stop(){
  if(!timer)return;setError('');
  try{
   const rows=timerSessions(timer,Date.now(),s.settings.timezone);
   const ok=await change(d=>{
    if(d.life.timer?.id!==timer.id)return;
    d.sessions=d.sessions.filter(x=>!rows.some(r=>r.id===x.id));d.sessions.push(...rows);
    d.growth.focus=d.growth.focus.filter(x=>x.id!==timer.id);
    d.growth.focus.push({id:timer.id,date:dayKey(new Date(timer.start),s.settings.timezone),minutes:rows.reduce((n,r)=>n+r.minutes,0),planned:timer.target||25,distractions:timer.distractions||0,reflection});
    d.life.timer=null;
   });
   if(ok){setReflection('');setNotice('Practice saved. Take a moment to pause before choosing what comes next.');}
   else setError('Practice was not saved. Check the sync message; the timer is still running.');
  }catch(e){setError((e as Error).message);}
 }
 return <section className="sidebar-timer-card focus-panel"><div className="sidebar-timer-label"><Clock size={14}/> Focus timer</div>
  <div className="sidebar-timer-val" role="timer" aria-label="Elapsed focus time">{clock}</div>
  {timer?<><p>{timer.area} · {timer.note||'One focused session'}</p><small>Goal: {timer.target||25} minute{(timer.target||25)===1?'':'s'}</small>
   {seconds>=(timer.target||25)*60&&<p className="focus-ready">Your planned block is complete. Save when you are ready to pause.</p>}
   <button className="secondary wide" disabled={busy} onClick={()=>change(d=>{if(d.life.timer?.id===timer.id)d.life.timer.distractions=Math.min(10000,(d.life.timer.distractions||0)+1);})}>Mark a distraction · {timer.distractions||0}</button>
   <label className="field"><span>What became clearer? · optional</span><textarea rows={2} maxLength={2000} value={reflection} onChange={e=>setReflection(e.target.value)} placeholder="I can now explain…"/></label>
   <button className="primary wide" disabled={busy} onClick={stop}>Stop & save practice</button>
   <button className="text-link" disabled={busy} onClick={()=>{if(confirm('Discard this timer without logging practice?'))change(d=>{d.life.timer=null;});}}>Discard timer</button>
  </>:<><label className="field"><span>Focus area</span><select value={area} onChange={e=>setArea(e.target.value as typeof area)}>{learningAreas(s).map(a=><option key={a}>{a}</option>)}</select></label>
   <label className="field"><span>One visible outcome</span><input value={note} maxLength={500} placeholder="What will you practise?" onChange={e=>setNote(e.target.value)}/></label>
   <label className="field"><span>Planned minutes</span><input type="number" min={1} max={240} value={target} onChange={e=>setTarget(Number(e.target.value))}/></label>
   <button className="primary wide" disabled={busy} onClick={start}>Start focus</button>
  </>}
  {error&&<p role="alert" className="timer-error">{error}</p>}{notice&&<p role="status" className="focus-ready">{notice}</p>}
  <small>Practice uses actual elapsed time. Check off plan actions separately; avoid logging the same minutes twice.</small>
 </section>;
}

type CalendarMode = 'month'|'week';
const countLabel=(count:number,label:string)=>`${count} ${label}${count===1?'':'s'}`;
type OpenStudy = (plan:'finnish'|'gis', date:string)=>void;

export function LifeCalendar({state,busy,change,date,today,onLearning,connection,selectDate,dayTools,showDayPlanner=true,onEditBlock,onManageTasks}:Props&{onLearning:OpenStudy;connection:GoogleCalendarConnection;selectDate?:(date:string)=>void;dayTools?:React.ReactNode;showDayPlanner?:boolean;onEditBlock?:(id:string)=>void;onManageTasks?:()=>void}){
 const [mode,setMode]=useState<CalendarMode>('week');
 const [localDate,setLocalDate]=useState(date||today);
 const selected=selectDate?date:localDate;
 function setSelected(day:string){setLocalDate(day);selectDate?.(day);}
 useEffect(()=>{if(date)setLocalDate(date);},[date]);
 const cells=calendarDays(selected,mode);
 const periodStart=cells.find((day):day is string=>day!==null)!;
 return <GoogleCalendarPanel state={state} busy={busy} change={change} connection={connection} periodStart={periodStart} mode={mode}>
   {(events,loaded)=><>
     <div className="view-toolbar calendar-toolbar">
       <div className="tabs" aria-label="Calendar view">{(['month','week'] as const).map(view=><button key={view} aria-pressed={mode===view} className={mode===view?'selected':''} onClick={()=>setMode(view)}>{view==='month'?'Month':'Week'}</button>)}</div>
       <div className="calendar-navigation">
         <button className="icon-button" aria-label="Previous calendar period" onClick={()=>setSelected(moveCalendar(selected,mode,-1))}><ChevronLeft/></button>
         <h2>{mode==='month'?new Date(selected+'T12:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):`${cells[0]} — ${cells[6]}`}</h2>
         <button className="icon-button" aria-label="Next calendar period" onClick={()=>setSelected(moveCalendar(selected,mode,1))}><ChevronRight/></button>
         <button className="secondary" onClick={()=>setSelected(today)}>Today</button>
       </div>
     </div>
     <CalendarSchedule state={state} cells={cells} mode={mode} today={today} selected={selected} selectDay={setSelected} onLearning={onLearning} events={events} googleLoaded={loaded} busy={busy} change={change} onEditBlock={onEditBlock} onManageTasks={onManageTasks} dayTools={<>{dayTools}{showDayPlanner&&<DayPlanner key={selected} state={state} date={selected} busy={busy} change={change} selectDay={setSelected} events={events} googleLoaded={loaded}/>}</>}/>
   </>}
 </GoogleCalendarPanel>;
}

type ScheduleProps={state:State;cells:(string|null)[];mode:CalendarMode;today:string;selected:string;selectDay:(day:string)=>void;onLearning:OpenStudy;events:GoogleEvent[];googleLoaded:boolean;busy?:boolean;change?:Props['change'];onEditBlock?:(id:string)=>void;onManageTasks?:()=>void;dayTools?:React.ReactNode};
export function CalendarSchedule({state:s,cells,mode,today,selected,selectDay,onLearning,events,googleLoaded,busy,change,onEditBlock,onManageTasks,dayTools}:ScheduleProps){
 const timezone=s.settings.timezone, googleDays=googleEventsByDay(events,cells,timezone);
 function daily(day:string){
   const fiDay=(Date.parse(day)-Date.parse(s.study.starts.finnish))/86400000+1;
   const gisOffset=(Date.parse(day)-Date.parse(s.study.starts.gis))/86400000;
   const finnish=(!s.trackingCycle||day>=s.trackingCycle.date)&&fiDay>0&&fiDay<=s.study.finnishWeeks*7?studyData.finnish.days.find(x=>x.day===fiDay):undefined;
   return {finnish,gis:studyData.gis.tasks.filter(t=>t.offset===gisOffset),sessions:s.sessions.filter(x=>x.date===day),workouts:s.workouts.filter(x=>x.date===day),
     tasks:s.life.tasks.filter(x=>x.due===day),blocks:s.growth.blocks.filter(b=>b.date===day),google:googleDays.get(day)??[]};
 }
 const picked=daily(selected), habits=s.habits.filter(h=>planned(h,selected)), grateful=s.life.gratitude.some(x=>x.date===selected);
 const minutes=sum(s.life.meditations.filter(x=>x.date===selected).map(x=>x.minutes));
 const schedule=[
   ...picked.google.map(event=>({minute:eventStartMinute(event,selected,timezone),item:<article className="calendar-google-event" key={'google:'+event.id}>
     <span className="eyebrow">Google Calendar · {eventTimeLabel(event,timezone)}</span><h3>{event.summary||'Busy · private event'}</h3>
     {event.location&&<p className="preserve-text">{event.location}</p>}{event.description&&<details><summary>Event details</summary><p className="preserve-text">{event.description}</p></details>}
   </article>})),
   ...picked.blocks.map(block=>({minute:block.start,item:<article key={'block:'+block.id}><span className="eyebrow">Planned block · {block.area}</span>
     <h3>{block.done?'✓ ':''}{block.title}</h3><p>{clockTime(block.start)} · {block.minutes} min · {block.done?'Marked done':'Planned'}</p><div className="button-row">{change&&<button className="text-link" disabled={busy} onClick={()=>change(d=>{const row=d.growth.blocks.find(b=>b.id===block.id);if(row)row.done=!row.done;})}>{block.done?'Reopen':'Complete'} block</button>}{onEditBlock&&<button className="text-link" onClick={()=>onEditBlock(block.id)}>Edit block</button>}</div></article>})),
 ].sort((a,b)=>a.minute-b.minute);
 const empty=!schedule.length&&!picked.finnish&&!picked.gis.length&&!picked.tasks.length&&!picked.sessions.length&&!picked.workouts.length;
 return <>
   <section className="card life-calendar">
     <div className={'calendar-grid '+(mode==='week'?'week-mode':'')} role="group" aria-label="Combined calendar">
       {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=><div className="calendar-header" key={day}>{day}</div>)}
       {cells.map((day,i)=>{
         if(!day)return <div className="calendar-day empty-day" key={'empty-'+i}/>;
         const d=daily(day);
         return <button key={day} className={`calendar-day ${day===today?'is-today':''} ${day===selected?'is-selected':''}`} aria-pressed={day===selected}
           aria-label={`${dateTitle(day)}, ${countLabel(d.tasks.length,'task')}, ${countLabel(d.sessions.length,'practice log')}${googleLoaded?`, ${countLabel(d.google.length,'Google event')}`:''}`} onClick={()=>selectDay(day)}>
           <span className="day-number">{Number(day.slice(-2))}</span>
           {d.google.length>0&&<span className="pill pill-google" title={d.google[0].summary||'Busy'}>Google{d.google.length>1?` (${d.google.length})`:''} · {d.google[0].summary||'Busy'}</span>}
           {d.finnish&&<span className="pill pill-mood">Finnish · W{d.finnish.week}</span>}
           {d.gis.length>0&&<span className="pill pill-meeting">GIS · {countLabel(d.gis.length,'session')}</span>}
           {d.blocks.length>0&&<span className="pill pill-meeting">{countLabel(d.blocks.length,'planned block')}</span>}
           {d.tasks.length>0&&<span className="pill pill-task">{d.tasks.filter(t=>t.done).length}/{d.tasks.length} tasks</span>}
           {d.sessions.length>0&&<span className="pill pill-work">{sum(d.sessions.map(x=>x.minutes))}m practice</span>}
           {d.workouts.length>0&&<span className="pill pill-workout">{sum(d.workouts.map(x=>x.minutes))}m training</span>}
         </button>;
       })}
     </div>
     <p className="hint">Select a day to see its schedule. Times follow {timezone}.</p>
   </section>
   <section className="card">
     <div className="section-head"><div><h2>{dateTitle(selected)}</h2><p>{habits.length} scheduled habits · {grateful?'Gratitude recorded':'No gratitude entry'} · {minutes} min meditation</p></div><CalendarDays size={22}/></div>
     {dayTools}
     <div className="calendar-details">
       {schedule.map(row=>row.item)}
       {picked.finnish&&<article><span className="eyebrow">Finnish · day {picked.finnish.day}</span><h3>Week {picked.finnish.week} · Finnish practice</h3><p>Vocabulary, grammar, listening, speaking, diary and spaced review.</p><button className="text-link" onClick={()=>onLearning('finnish',selected)}>Open Finnish plan & materials <BookOpen size={14}/></button></article>}
       {picked.gis.map(t=><article key={t.id}><span className="eyebrow">GIS career · week {t.week}</span><h3>{t.block}</h3><p>{t.focus} · {t.output}</p><button className="text-link" onClick={()=>onLearning('gis',selected)}>Open GIS plan & materials <BookOpen size={14}/></button></article>)}
       {picked.tasks.map(t=><article key={'task:'+t.id}><span className="eyebrow">Task · {t.priority}</span><h3>{t.done?'✓ ':''}{t.title}</h3><p>{t.done?'Completed':'Open'}</p><div className="button-row">{change&&<button className="text-link" disabled={busy} onClick={()=>change(d=>{const row=d.life.tasks.find(task=>task.id===t.id);if(row)row.done=!row.done;})}>{t.done?'Reopen':'Complete'} task</button>}{onManageTasks&&<button className="text-link" onClick={onManageTasks}>Edit task</button>}</div></article>)}
       {picked.sessions.map(x=><article key={'practice:'+x.id}><span className="eyebrow">Recorded practice</span><h3>{x.area} · {x.minutes} min</h3><p>{x.note||'Practice logged'}</p></article>)}
       {picked.workouts.map(x=><article key={'workout:'+x.id}><span className="eyebrow">Training</span><h3>{x.type} · {x.minutes} min</h3><p>{x.note||`Effort ${x.rpe}/10`}</p></article>)}
     </div>
     {empty&&<p className="empty">{googleLoaded?'No plans or Google events for this day.':'No planner entries for this day.'}</p>}
   </section>
 </>;
}

export function TasksNotes({state:s,busy,date,change}:Props){
 const [tab,setTab]=useState('Tasks'),[filter,setFilter]=useState('Open'),[editTask,setEditTask]=useState<string|null>(null),[editNote,setEditNote]=useState<string|null>(null);
 const task=s.life.tasks.find(x=>x.id===editTask),note=s.life.notes.find(x=>x.id===editNote);
 async function addTask(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,f=new FormData(form),title=String(f.get('title')||'').trim();if(!title)return;const ok=await change(d=>{const existing=d.life.tasks.find(x=>x.id===editTask);if(existing)Object.assign(existing,{title,due:String(f.get('due')),priority:String(f.get('priority'))});else d.life.tasks.push({id:createId(),title,due:String(f.get('due')),priority:String(f.get('priority')) as 'low'|'medium'|'high',done:false});});if(ok){form.reset();setEditTask(null);}}
 async function addNote(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,f=new FormData(form),title=String(f.get('title')||'').trim();if(!title)return;const ok=await change(d=>{const existing=d.life.notes.find(x=>x.id===editNote);if(existing)Object.assign(existing,{title,body:String(f.get('body')||'')});else d.life.notes.unshift({id:createId(),title,body:String(f.get('body')||''),created:date});});if(ok){form.reset();setEditNote(null);}}
 const tasks=[...s.life.tasks].filter(t=>filter==='All'||(filter==='Done'?t.done:!t.done)).sort((a,b)=>a.due.localeCompare(b.due)||(['high','medium','low'].indexOf(a.priority)-['high','medium','low'].indexOf(b.priority)));
 return <><div className="tabs panel-tabs">{['Tasks','Notes'].map(t=><button className={tab===t?'selected':''} key={t} onClick={()=>setTab(t)}>{t}</button>)}</div>{tab==='Tasks'?<div className="two-columns"><section className="card"><h2>Make the next step clear</h2><p className="hint">Give each task a date and a small, specific outcome.</p><form key={editTask||'new-task'} onSubmit={addTask}><fieldset disabled={busy} className="form-fields">{field('Next action',<input name="title" required maxLength={300} placeholder="Finish the QGIS buffer exercise" defaultValue={task?.title}/>)}<div className="form-grid">{field('Due date',<input name="due" type="date" required defaultValue={task?.due||date}/>)}{field('Priority',<select name="priority" defaultValue={task?.priority||'medium'}><option>low</option><option>medium</option><option>high</option></select>)}</div><button className="primary"><Plus size={16}/>{editTask?'Save task':'Add task'}</button>{editTask&&<button type="button" className="text-link" onClick={()=>setEditTask(null)}>Cancel edit</button>}</fieldset></form></section><section className="card"><div className="section-head"><h2>Your tasks</h2><select aria-label="Filter tasks" value={filter} onChange={e=>setFilter(e.target.value)}>{['Open','Done','All'].map(f=><option key={f}>{f}</option>)}</select></div>{tasks.length?tasks.map(t=><div className="life-entry" key={t.id}><button className="check-button" aria-label={`${t.done?'Reopen':'Complete'} ${t.title}`} aria-pressed={t.done} disabled={busy} onClick={()=>change(d=>{const x=d.life.tasks.find(x=>x.id===t.id);if(x)x.done=!x.done;})}>{t.done&&<Check size={16}/>}</button><div><strong className={t.done?'done-text':''}>{t.title}</strong><small>{t.due} · {t.priority} priority</small><button className="text-link" onClick={()=>setEditTask(t.id)}>Edit</button></div><button className="icon-button" disabled={busy} aria-label={`Delete ${t.title}`} onClick={()=>{if(confirm('Delete this task?'))change(d=>{d.life.tasks=d.life.tasks.filter(x=>x.id!==t.id);});}}><Trash2 size={16}/></button></div>):<p className="empty">No {filter.toLowerCase()} tasks yet.</p>}</section></div>:<div className="two-columns"><section className="card"><h2>Capture a thought</h2><form key={editNote||'new-note'} onSubmit={addNote}><fieldset disabled={busy} className="form-fields">{field('Title',<input name="title" required maxLength={300} defaultValue={note?.title}/>)}{field('Notes',<textarea name="body" rows={6} maxLength={2000} placeholder="An idea, a question, or your next project…" defaultValue={note?.body}/>)}<button className="primary"><Plus size={16}/> Save note</button>{editNote&&<button type="button" className="text-link" onClick={()=>setEditNote(null)}>Cancel edit</button>}</fieldset></form></section><section className="card"><h2>Your inbox</h2>{s.life.notes.length?s.life.notes.map(n=><article className="note-entry" key={n.id}><div className="section-head"><h3>{n.title}</h3><button className="icon-button" disabled={busy} aria-label={`Delete note ${n.title}`} onClick={()=>{if(confirm('Delete this note?'))change(d=>{d.life.notes=d.life.notes.filter(x=>x.id!==n.id);});}}><Trash2 size={16}/></button></div><p>{n.body}</p><small>{n.created}</small><button className="text-link" onClick={()=>setEditNote(n.id)}>Edit note</button></article>):<p className="empty">Your notes will appear here.</p>}</section></div>}</>;
}


