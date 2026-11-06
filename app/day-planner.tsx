'use client';
import React,{useState} from 'react';
import {Check,Clock,MapPin,Plus,Sparkles,Download,Pencil,Trash2} from 'lucide-react';
import type {State} from '../lib/model';
import {createId} from '../lib/id';
import {clockTime} from '../lib/growth';
import type {GoogleEvent} from '../lib/google-calendar';
import {applyDayPlan,busyWindows,defaultPlannerSettings,defaultTaskPlanning,planMarkdown,plannerSettingsSchema,plannerSignature,scheduleDay,taskPlanningSchema,type DayPlan} from '../lib/day-planner';
import type {PlannerSettings} from '../lib/day-planner-schema';

type Props={state:State;date:string;busy:boolean;events:GoogleEvent[];googleLoaded:boolean;selectDay:(date:string)=>void;change:(fn:(draft:State)=>void)=>Promise<boolean>};
const field=(label:string,input:React.ReactNode)=><label className="field"><span>{label}</span>{input}</label>;
const minutes=(value:FormDataEntryValue|null)=>{const [h,m]=String(value).split(':').map(Number);return h*60+m;};
export default function DayPlanner({state:s,date,busy,events,googleLoaded,selectDay,change}:Props){
 const saved=s.life.dayPlanner.days[date];
 const [settings,setSettings]=useState<PlannerSettings>(saved?.settings??defaultPlannerSettings());
 const [preview,setPreview]=useState<{plan:DayPlan;signature:string;googleLoaded:boolean}|null>(null);
 const [editing,setEditing]=useState<string|null>(null),[showForm,setShowForm]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[bulk,setBulk]=useState('');
 const tasks=s.life.tasks.filter(t=>t.due===date),task=tasks.find(t=>t.id===editing),p=task?.planning??defaultTaskPlanning();
 const occupied=busyWindows(s,date,events),signature=plannerSignature(s,date,settings,occupied);
 const fresh=preview?.signature===signature&&preview.googleLoaded===googleLoaded;
 const savedBlocks=s.growth.blocks.filter(b=>b.date===date&&b.planner).sort((a,b)=>a.start-b.start);
 const rows=preview?.plan.rows??savedBlocks.map(b=>({kind:b.planner!.kind,start:b.start,end:b.start+b.minutes,title:b.title,taskId:b.planner?.taskId,done:b.done}));
 const stale=Boolean(saved&&(saved.signature!==signature||saved.googleIncluded!==googleLoaded));
 const missed=preview?.plan.unscheduled??tasks.filter(t=>!t.done&&!savedBlocks.some(b=>b.planner?.kind==='task'&&b.planner.taskId===t.id)).map(task=>({task,reason:'Not in the saved timetable.'}));
 const timeline=[...rows.filter(r=>r.kind!=='buffer').map(r=>({...r,source:'planner'})),...occupied.map(b=>({...b,kind:'busy',done:false,taskId:undefined,source:b.source}))].sort((a,b)=>a.start-b.start);
 async function saveTask(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');const f=new FormData(e.currentTarget),title=String(f.get('title')||'').trim();
  const parsed=taskPlanningSchema.safeParse({duration:Number(f.get('duration')),location:String(f.get('location')).trim(),travel:Number(f.get('travel')),fixed:f.get('fixed')?minutes(f.get('fixed')):null,window:f.get('window'),notes:String(f.get('notes')||'')});
  if(!title||!parsed.success){setError('Check the task name, time and duration.');return;}
  const ok=await change(d=>{const existing=d.life.tasks.find(t=>t.id===editing);const values={title,due:date,priority:String(f.get('priority')) as 'high'|'medium'|'low',planning:parsed.data};if(existing)Object.assign(existing,values);else d.life.tasks.push({id:createId(),...values,done:false});});
  if(ok){setShowForm(false);setEditing(null);setPreview(null);setNotice('Task saved. Preview your day to update its timetable.');}
 }
 async function addBulk(e:React.FormEvent){e.preventDefault();const lines=bulk.split('\n').map(x=>x.trim()).filter(Boolean);if(!lines.length)return;if(lines.length>40){setError('Add up to 40 tasks at a time.');return;}
  const next=lines.map(line=>{const match=line.match(/\s+(\d+)\s*(?:m|min|minutes)\s*$/i);const title=(match?line.slice(0,match.index):line).trim();return {id:createId(),title,due:date,priority:'medium' as const,done:false,planning:{...defaultTaskPlanning(),duration:match?Number(match[1]):30}};});
  if(next.some(t=>!t.title||t.title.length>300||!taskPlanningSchema.safeParse(t.planning).success)){setError('Use a title and a duration from 1 to 720 minutes.');return;}
  if(await change(d=>d.life.tasks.push(...next))){setBulk('');setPreview(null);setNotice('Tasks added. Review their locations and travel times.');setError('');}
 }
 function makePreview(){setError('');setNotice('');const checked=plannerSettingsSchema.safeParse(settings);if(!checked.success){setError(checked.error.issues[0].message);return;}setPreview({plan:scheduleDay(tasks,settings,occupied,savedBlocks),signature,googleLoaded});}
 async function apply(){if(!preview||!fresh)return;const ok=await change(d=>applyDayPlan(d,date,preview.plan,settings,signature,googleLoaded));if(ok){setPreview(null);setNotice('Saved to your calendar, Today and Plan & review.');}}
 function exportPlan(){const text=planMarkdown(date,rows,occupied,missed);const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`Dung-Life-${date}.md`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Markdown downloaded. Import it into a Notion page.');}
 return <section className="card day-planner" aria-label="Daily chore planner">
  <div className="section-head"><div><span className="eyebrow">YOUR DAY, WITH ROOM TO BREATHE</span><h2>Plan my day</h2><p>Chores, travel and fixed plans in one realistic timetable.</p></div>{field('Planning date',<input type="date" value={date} onChange={e=>{if(e.target.value)selectDay(e.target.value);}}/>)}</div>
  <div className="planner-summary"><span><Check size={16}/>{tasks.filter(t=>t.done).length}/{tasks.length} tasks done</span><span><MapPin size={16}/>{rows.filter(r=>r.kind==='travel').reduce((n,r)=>n+r.end-r.start,0)} min travel</span><span><Clock size={16}/>{occupied.length} existing commitments</span></div>
  <p className="hint">{googleLoaded?'Loaded events from your selected Google calendar are protected. All-day busy events reserve the whole day.':'Google events are not loaded. Connect or refresh Google above to include them before planning.'} This planner uses scheduling rules; it does not call an AI service.</p>
  <details className="planner-preferences"><summary>Day preferences · {clockTime(settings.start)}–{clockTime(settings.end)}</summary><fieldset className="form-fields" disabled={busy}><div className="form-grid">
   {field('Start',<input type="time" value={clockTime(settings.start)} onChange={e=>e.target.value&&setSettings({...settings,start:minutes(e.target.value)})}/>)}
   {field('Finish',<input type="time" value={clockTime(settings.end===1440?1439:settings.end)} onChange={e=>e.target.value&&setSettings({...settings,end:minutes(e.target.value)})}/>)}
   {field('Start location',<input maxLength={120} value={settings.startLocation} onChange={e=>setSettings({...settings,startLocation:e.target.value})}/>)}
   {field('Buffer between tasks (min)',<input type="number" min={0} max={30} value={settings.buffer} onChange={e=>setSettings({...settings,buffer:Number(e.target.value)})}/>)}
   {field('Break after work (min, 0 = off)',<input type="number" min={0} max={240} value={settings.breakEvery} onChange={e=>setSettings({...settings,breakEvery:Number(e.target.value)})}/>)}
   {field('Break length (min)',<input type="number" min={1} max={60} value={settings.breakLength} onChange={e=>setSettings({...settings,breakLength:Number(e.target.value)})}/>)}
  </div><label className="planner-checkbox"><input type="checkbox" checked={settings.groupLocations} onChange={e=>setSettings({...settings,groupLocations:e.target.checked})}/>Group nearby tasks at the same location when priorities allow</label><p className="hint">Preferences save with the timetable. Breaks go between flexible tasks; long tasks are not split.</p></fieldset></details>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="save-notice" role="status">{notice}</p>}
  {stale&&<p className="capacity-warning">Your tasks, day preferences or available calendar events have changed. Preview and save again to update the timetable.</p>}
  <div className="day-planner-columns"><div className="planner-task-list"><div className="section-head"><h3>Tasks for this day</h3><button className="secondary" disabled={busy} onClick={()=>{setEditing(null);setShowForm(!showForm);}}><Plus size={15}/>Add chore</button></div>
   {showForm&&<form key={editing||'new'} onSubmit={saveTask}><fieldset className="form-fields planner-editor" disabled={busy}>
    {field('Task name',<input autoFocus name="title" required maxLength={300} defaultValue={task?.title} placeholder="Pick up groceries"/>)}
    <div className="form-grid">{field('Duration (min)',<input name="duration" type="number" min={1} max={720} required defaultValue={p.duration}/>)}{field('Priority',<select name="priority" defaultValue={task?.priority||'medium'}><option value="high">Must do</option><option value="medium">Would be good</option><option value="low">If there is room</option></select>)}
    {field('Location',<input name="location" maxLength={120} defaultValue={p.location}/>)}{field('Travel to this task (min)',<input name="travel" type="number" min={0} max={240} required defaultValue={p.travel}/>)}
    {field('Fixed start (optional)',<input name="fixed" type="time" defaultValue={p.fixed===null?'':clockTime(p.fixed)}/>)}{field('Preferred time',<select name="window" defaultValue={p.window}><option value="any">Any time</option><option value="morning">Morning · before 12:00</option><option value="afternoon">Afternoon · 12:00–17:00</option><option value="evening">Evening · after 17:00</option></select>)}</div>
    {field('Notes',<textarea name="notes" rows={2} maxLength={2000} defaultValue={p.notes}/>)}
    <p className="hint">Enter your own travel estimate, including the journey home when needed. Tasks at the same consecutive location can share a trip. A fixed time overrides the preferred part of day.</p>
    <div className="button-row"><button className="primary">Save task</button><button type="button" className="secondary" onClick={()=>setShowForm(false)}>Cancel</button></div>
   </fieldset></form>}
   {!tasks.length&&<p className="empty">Add chores here, or give existing tasks this due date in Tasks & notes.</p>}
   {tasks.map(t=><div className="life-entry" key={t.id}><button className="check-button" disabled={busy} aria-label={`${t.done?'Reopen':'Complete'} ${t.title}`} aria-pressed={t.done} onClick={()=>change(d=>{const x=d.life.tasks.find(x=>x.id===t.id);if(x)x.done=!x.done;})}>{t.done&&<Check size={16}/>}</button><div><strong className={t.done?'done-text':''}>{t.title}</strong><small>{t.planning?.duration??30} min · {t.planning?.location||'Home'} · {t.priority}</small><small>{t.planning?.fixed!=null?`Fixed ${clockTime(t.planning.fixed)} · `:''}{t.planning?.travel||0} min travel</small></div><button className="icon-button" disabled={busy} aria-label={`Edit chore ${t.title}`} onClick={()=>{setEditing(t.id);setShowForm(true);}}><Pencil size={15}/></button><button className="icon-button" disabled={busy} aria-label={`Delete chore ${t.title}`} onClick={()=>{if(confirm('Delete this task and its linked timetable blocks?'))change(d=>{d.life.tasks=d.life.tasks.filter(x=>x.id!==t.id);});}}><Trash2 size={15}/></button></div>)}
   <details className="planner-bulk"><summary>Add several tasks</summary><form onSubmit={addBulk}><label className="field"><span>One task per line, optionally followed by minutes</span><textarea value={bulk} maxLength={16000} rows={4} onChange={e=>setBulk(e.target.value)} placeholder={'Laundry 30 min\nStudy physics 90 min\nBuy groceries 45 min'}/></label><p className="hint">Defaults: 30 min, Home, zero travel. Review each task after adding.</p><button disabled={busy||!bulk.trim()} className="secondary">Add list</button></form></details>
  </div><div className="planner-timetable"><div className="section-head"><h3>{preview?'Suggested timetable':'Saved timetable'}</h3><button className="primary" disabled={busy||!tasks.length} onClick={makePreview}><Sparkles size={16}/>Preview my day</button></div>
   {preview&&<><p className="hint">Saving replaces this day’s generated blocks, including edits to them. Manually created blocks stay in place.</p>{!fresh&&<p className="capacity-warning">This preview is outdated. Preview again before saving.</p>}{preview.plan.warnings.map((w,i)=><p className="capacity-warning" key={i}>{w}</p>)}<button className="primary wide" disabled={busy||!fresh||preview.plan.conflicts} onClick={apply}>Save timetable to calendar</button></>}
   {!rows.length&&<p className="empty">Add your tasks, then preview a timetable around your existing plans.</p>}
   <ol className="day-timeline">{timeline.map((r,i)=><li key={i} className={`day-row ${r.kind}`}><time>{clockTime(r.start)}<small>{clockTime(r.end)}</small></time><div><strong>{r.kind==='task'&&r.done?'✓ ':''}{r.title}</strong><small>{r.end-r.start} min · {r.source==='google'?'Google · fixed':r.source==='manual'?'Existing block · fixed':r.kind==='task'?'Chore':r.kind}</small></div></li>)}</ol>
   {missed.length>0&&<div className="planner-overflow"><h4>Still to fit</h4>{missed.map(({task,reason})=><p key={task.id}><strong>{task.title}</strong><br/>{reason}</p>)}</div>}
   <button className="secondary" disabled={!rows.length||Boolean(preview&&!fresh)} onClick={exportPlan}><Download size={16}/>Export for Notion</button><p className="hint">Downloads Markdown for import into Notion. Direct Notion sync is not enabled.</p>
  </div></div>
 </section>;
}
