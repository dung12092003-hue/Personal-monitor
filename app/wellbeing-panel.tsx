'use client';
import React,{useEffect,useState} from 'react';
import SleepPanel from './sleep-panel';
import {Heart,Leaf,Play,Square,Trash2} from 'lucide-react';
import type {State} from '../lib/model';
import {range} from '../lib/model';
import {createId} from '../lib/id';
import {meditationSessions} from '../lib/life';

type Props={state:State;busy:boolean;date:string;today:string;change:(fn:(draft:State)=>void)=>Promise<boolean>};
export default function Wellbeing(props:Props&{selectDate:(date:string)=>void}){
 const [tab,setTab]=useState<'Sleep'|'Gratitude & meditation'>('Sleep');
 return <><div className="tabs panel-tabs" aria-label="Wellbeing section">{(['Sleep','Gratitude & meditation'] as const).map(name=><button key={name} aria-pressed={tab===name} className={tab===name?'selected':''} onClick={()=>setTab(name)}>{name}</button>)}</div>{tab==='Sleep'?<SleepPanel {...props}/>:<QuietPractice {...props}/>}</>;
}
function QuietPractice({state:s,busy,date,today,change}:Props){
 const current=s.life.gratitude.find(x=>x.date===date),timer=s.life.meditationTimer;
 const [notice,setNotice]=useState(''),[error,setError]=useState(''),[now,setNow]=useState(Date.now()),[editing,setEditing]=useState<string|null>(null);
 useEffect(()=>{setNotice('');setError('');setEditing(null);},[date]);
 useEffect(()=>{if(!timer)return;setNow(Date.now());const tick=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(tick);},[timer?.id]);
 const seconds=timer?Math.max(0,Math.floor((now-Date.parse(timer.start))/1000)):0;
 const total=s.life.meditations.filter(x=>x.date===date).reduce((n,x)=>n+x.minutes,0);
 const week=range(date,7),weekMinutes=s.life.meditations.filter(x=>week.includes(x.date)).reduce((n,x)=>n+x.minutes,0);
 const days=[...new Set([...s.life.gratitude.map(x=>x.date),...s.life.meditations.map(x=>x.date)])].filter(d=>d<=date).sort().reverse().slice(0,30);
 const edit=s.life.meditations.find(x=>x.id===editing);
 async function saveGratitude(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const note=String(new FormData(e.currentTarget).get('gratitude')||'').trim();
  if(!note){setError('Write one thing you are grateful for before saving.');return;}
  if(await change(d=>{d.life.gratitude=d.life.gratitude.filter(x=>x.date!==date);d.life.gratitude.push({date,note});})){setNotice('Gratitude saved.');setError('');}
 }
 async function logMinutes(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,f=new FormData(form),id=editing||createId();
  const row={id,date,minutes:Number(f.get('minutes')),note:String(f.get('note')||'').trim()};
  if(await change(d=>{d.life.meditations=d.life.meditations.filter(x=>x.id!==id);d.life.meditations.push(row);})){form.reset();setEditing(null);setNotice('Meditation saved.');setError('');}
 }
 async function finish(){
  if(!timer)return;
  try{const rows=meditationSessions(timer,Date.now(),s.settings.timezone);
   if(await change(d=>{d.life.meditations.push(...rows.filter(row=>!d.life.meditations.some(x=>x.id===row.id)));d.life.meditationTimer=null;})){const total=rows.reduce((n,x)=>n+x.minutes,0);setNotice(`${total} ${total===1?'minute':'minutes'} of meditation saved.`);setError('');}
  }catch(e){setError((e as Error).message);}
 }
 return <div className="wellbeing-workspace">
  <div className="two-columns wellbeing-top">
   <section className="card gratitude-card"><span className="eyebrow"><Heart size={14}/> THE LITTLE THINGS COUNT</span><h2>What am I grateful for today?</h2><p className="hint">A kind conversation, a warm meal, a little progress. Leave a few words for {date}.</p>
    <form key={`gratitude-${date}-${current?.note||''}`} onSubmit={saveGratitude}><fieldset className="form-fields" disabled={busy}><label className="field"><span>I’m grateful for…</span><textarea name="gratitude" rows={7} maxLength={2000} required defaultValue={current?.note} placeholder="Today, I’m grateful for…"/></label><button className="primary">Save gratitude</button></fieldset></form>
   </section>
   <section className="card meditation-card"><span className="eyebrow"><Leaf size={14}/> A LITTLE TIME TO BE</span><h2>Your quiet moment.</h2><p className="hint">Meditate now, or record time you already spent.</p>
    <div className="meditation-clock"><span className="clock-label">{timer?'MEDITATION IN PROGRESS':'READY WHEN YOU ARE'}</span><strong role="timer" aria-label="Meditation elapsed time">{String(Math.floor(seconds/60)).padStart(2,'0')}<span>:</span>{String(seconds%60).padStart(2,'0')}</strong><p>Settle in. Let your attention return to your breath.</p></div>
    <div className="quiet-actions">{timer?<><button className="primary" disabled={busy} onClick={finish}><Square size={15}/> Finish & save</button><button className="text-link" disabled={busy} onClick={()=>{if(confirm('Discard this meditation timer without saving?'))change(d=>{d.life.meditationTimer=null;});}}>Discard timer</button></>:<button className="primary" disabled={busy} onClick={async()=>{const start=new Date().toISOString();if(await change(d=>{d.life.meditationTimer={id:createId(),start};})){setNow(Date.now());setNotice('');setError('');}}}><Play size={15}/> Start meditation</button>}</div>
    <p className="hint">The timer keeps running when you leave this page. Finish to save whole minutes to their actual dates in {s.settings.timezone}.</p>
    <div className="meditation-totals"><div><strong>{total}<small> min</small></strong><span>{date===today?'Today':date}</span></div><div><strong>{weekMinutes}<small> min</small></strong><span>7 days through {date}</span></div></div>
   </section>
  </div>
  {notice&&<p className="workspace-notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}
  <section className="card"><div className="section-head"><div><h2>{editing?'Edit meditation':'Already meditated?'}</h2><p>Record minutes for {date}. Timer sessions are already counted.</p></div></div><form key={`${date}-${editing||'new'}`} onSubmit={logMinutes}><fieldset disabled={busy} className="meditation-log-form"><label className="field"><span>Minutes</span><input name="minutes" type="number" min="1" max="1440" step="1" required placeholder="10" defaultValue={edit?.minutes}/></label><label className="field"><span>A note · optional</span><input name="note" maxLength={2000} placeholder="A short breathing practice" defaultValue={edit?.note}/></label><button className="secondary">{editing?'Save meditation':'Log meditation'}</button>{editing&&<button type="button" className="text-link" onClick={()=>setEditing(null)}>Cancel edit</button>}</fieldset></form></section>
  <section className="card"><div className="section-head"><div><h2>Moments to come back to.</h2><p>Your most recent 30 recorded days through {date}.</p></div><Heart size={22}/></div>
   {days.length?days.map(day=>{const gratitude=s.life.gratitude.find(x=>x.date===day),sessions=s.life.meditations.filter(x=>x.date===day);return <article className="quiet-entry" key={day}><h3>{new Date(day+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</h3>{gratitude&&<div className="gratitude-entry"><p className="preserve-text">{gratitude.note}</p><button className="icon-button" aria-label={`Delete gratitude on ${day}`} disabled={busy} onClick={()=>{if(confirm('Delete this gratitude entry?'))change(d=>{d.life.gratitude=d.life.gratitude.filter(x=>x.date!==day);});}}><Trash2 size={15}/></button></div>}{sessions.map(x=><div className="life-entry" key={x.id}><Leaf size={17}/><div><strong>{x.minutes} {x.minutes===1?'minute':'minutes'} of meditation</strong><small>{x.note||'A quiet moment'}</small>{x.date===date&&<button className="text-link" onClick={()=>setEditing(x.id)}>Edit meditation</button>}</div><button className="icon-button" aria-label={`Delete ${x.minutes} minute meditation on ${day}`} disabled={busy} onClick={()=>{if(confirm('Delete this meditation session?'))change(d=>{d.life.meditations=d.life.meditations.filter(y=>y.id!==x.id);});}}><Trash2 size={15}/></button></div>)}</article>;}):<p className="empty">Your gratitude and meditation moments will appear here.</p>}
  </section>
  {(s.life.checkins.length>0||s.life.weights.length>0)&&<details className="card plan-details"><summary>Earlier check-ins & measurements</summary><p>Your previous records are kept here and in your backups.</p>{[...s.life.checkins].filter(x=>x.date<=date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(x=><article className="note-entry" key={x.date}><h3>{x.date} · Mood {x.mood}/5 · Energy {x.energy}/5 · Stress {x.stress}/5</h3><p className="preserve-text">{x.note}</p></article>)}{[...s.life.weights].filter(x=>x.date<=date).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(x=><p key={x.date}>{x.date} · {x.kg} kg</p>)}</details>}
 </div>;
}
