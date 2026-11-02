'use client';
import React,{useEffect,useState} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,Link2,RefreshCw,Unplug} from 'lucide-react';
import type {State} from '../lib/model';
import {moveCalendar} from '../lib/life';
import {calendarDates,eventOnDay,eventTimeLabel,fetchGoogleCalendars,fetchGoogleEvents,GoogleCalendarError,validGoogleClientId,type GoogleCalendar,type GoogleEvent} from '../lib/google-calendar';
import type {GoogleCalendarConnection} from './use-google-calendar';

type Props={state:State;busy:boolean;today:string;change:(fn:(draft:State)=>void)=>Promise<boolean>;connection:GoogleCalendarConnection};
export default function GoogleCalendarPanel({state:s,busy,today,change,connection:g}:Props){
 const clientId=s.life.googleCalendar.clientId||process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_CLIENT_ID||'';
 const [origin,setOrigin]=useState(''),[setup,setSetup]=useState(!clientId),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [anchor,setAnchor]=useState(today),[mode,setMode]=useState<'month'|'week'>('week'),[calendars,setCalendars]=useState<GoogleCalendar[]>([]),[selected,setSelected]=useState('primary'),[events,setEvents]=useState<GoogleEvent[]>([]),[loading,setLoading]=useState(false),[loadingCalendars,setLoadingCalendars]=useState(false),[refresh,setRefresh]=useState(0),[updated,setUpdated]=useState('');
 const grant=g.grant?.clientId===clientId?g.grant:null;
 const timezone=s.settings.timezone,days=calendarDates(anchor,mode),activeDays=days.filter(day=>events.some(event=>eventOnDay(event,day,timezone)));
 useEffect(()=>{setOrigin(window.location.origin);g.prepare();},[g.prepare]);
 useEffect(()=>{
  setCalendars([]);setEvents([]);setError('');if(!grant){setSelected('primary');setLoadingCalendars(false);return;}
  const controller=new AbortController();setLoadingCalendars(true);
  fetchGoogleCalendars(grant.token,controller.signal).then(rows=>{if(!controller.signal.aborted){setCalendars(rows);setSelected(current=>rows.some(x=>x.id===current)?current:rows.find(x=>x.primary)?.id||rows[0]?.id||'primary');}}).catch(e=>{if(controller.signal.aborted)return;if(e instanceof GoogleCalendarError&&e.status===401)g.clear(e.message);else setError(e instanceof Error?e.message:'Could not load your calendars.');}).finally(()=>{if(!controller.signal.aborted)setLoadingCalendars(false);});
  return()=>controller.abort();
 },[grant,g.clear,refresh]);
 useEffect(()=>{
  setEvents([]);setUpdated('');if(!grant||loadingCalendars||!calendars.length){setLoading(false);return;}
  const controller=new AbortController();setLoading(true);setError('');
  fetchGoogleEvents(grant.token,selected,anchor,mode,timezone,controller.signal).then(rows=>{if(!controller.signal.aborted){setEvents(rows);setUpdated(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit'}).format(new Date()));}}).catch(e=>{if(controller.signal.aborted)return;if(e instanceof GoogleCalendarError&&e.status===401)g.clear(e.message);else setError(e instanceof Error?e.message:'Could not load your events.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[grant,selected,anchor,mode,timezone,calendars,loadingCalendars,g.clear]);
 async function saveSetup(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const id=String(new FormData(e.currentTarget).get('clientId')||'').trim();
  if(!validGoogleClientId(id)){setError('Use the Web application client ID ending in .apps.googleusercontent.com.');return;}
  if(await change(d=>{d.life.googleCalendar.clientId=id;})){if(id!==clientId)g.clear();setSetup(false);setError('');setNotice('Connection setup saved. Choose Connect Google Calendar to authorize your account.');}
 }
 return <div className="google-workspace">
  <section className="card google-intro"><div><span className="eyebrow">YOUR SCHEDULE, IN YOUR SPACE</span><h2><CalendarDays size={24}/> Google Calendar</h2><p>Read your calendar here alongside your personal plans. This connection can view your calendar list and events; it cannot create, change or delete them.</p></div><span className={'connection-badge '+(grant?'connected':'')}>{grant?'Connected · read only':'Not connected'}</span>
   <div className="google-connect-actions">{grant?<><button className="secondary" disabled={loading||loadingCalendars} onClick={()=>setRefresh(x=>x+1)}><RefreshCw size={16}/> Refresh events</button><button className="text-link" onClick={g.disconnect}><Unplug size={16}/> Disconnect</button></>:<button className="primary" disabled={!clientId||!g.ready||g.connecting} onClick={()=>g.connect(clientId)}><Link2 size={16}/>{g.connecting?'Waiting for Google…':'Connect Google Calendar'}</button>}<button className="text-link" aria-expanded={setup} onClick={()=>setSetup(!setup)}>Connection setup</button>{!g.ready&&<button className="text-link" onClick={g.prepare}>Retry loading Google sign-in</button>}{g.connecting&&<button className="text-link" onClick={()=>g.clear('Google connection cancelled.')}>Cancel connection</button>}</div>
   <p className="hint">Google access stays in this browser tab’s memory. Reconnect after a reload or when Google’s session expires. Calendar events are not copied into your Life OS backups.</p>
  </section>
  {setup&&<section className="card google-setup"><h2>One-time Google setup</h2><p>Your private calendar needs an OAuth client registered with Google. Use your own Google Cloud project; your calendar can stay private.</p><ol>
   <li>Open <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Google Cloud Console</a>, create or choose a project, and enable the <strong>Google Calendar API</strong>.</li>
   <li>In <strong>Google Auth Platform</strong>, set up the consent screen. For a personal app in Testing, add your own Google email as a test user. Add the read-only Calendar events and Calendar list scopes under Data Access.</li>
   <li>Create an OAuth client of type <strong>Web application</strong>. Add this exact <strong>Authorized JavaScript origin</strong>:<code className="google-origin">{origin||'Your website origin'}</code>Add your live site’s origin too if you are setting up a preview. Origins have no trailing slash or path.</li>
   <li>Paste the <strong>Client ID</strong> below, save, then connect and approve both read permissions in Google’s window. No client secret or API key is needed.</li>
  </ol><form onSubmit={saveSetup}><fieldset className="form-fields" disabled={busy||g.connecting}><label className="field"><span>Google OAuth client ID</span><input name="clientId" required maxLength={200} defaultValue={clientId} placeholder="1234567890-example.apps.googleusercontent.com" autoComplete="off" spellCheck={false}/></label><button className="secondary">Save connection setup</button></fieldset></form><p className="hint">If Google says “origin_mismatch”, check that this exact website origin is authorized. If access is denied, check your test-user email, API activation and both read permissions.</p></section>}
  {notice&&<p className="workspace-notice" role="status">{notice}</p>}{g.message&&<p className="workspace-notice" role="status">{g.message}</p>}{error&&<p className="error" role="alert">{error}</p>}
  {grant&&<section className="card google-agenda"><div className="google-agenda-top"><label className="field"><span>Calendar</span><select aria-label="Google calendar" value={selected} disabled={loadingCalendars||!calendars.length} onChange={e=>setSelected(e.target.value)}>{calendars.length?calendars.map(c=><option value={c.id} key={c.id}>{c.summary}{c.primary?' · Primary':''}</option>):<option value="primary">{loadingCalendars?'Loading calendars…':'No readable calendars'}</option>}</select></label><div className="tabs"><button className={mode==='week'?'selected':''} onClick={()=>setMode('week')}>Week agenda</button><button className={mode==='month'?'selected':''} onClick={()=>setMode('month')}>Month agenda</button></div></div>
   <div className="calendar-navigation google-period"><button className="icon-button" aria-label="Previous Google calendar period" onClick={()=>setAnchor(moveCalendar(anchor,mode,-1))}><ChevronLeft/></button><h3>{mode==='month'?new Date(anchor+'T12:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):`${days[0]} — ${days.at(-1)}`}</h3><button className="icon-button" aria-label="Next Google calendar period" onClick={()=>setAnchor(moveCalendar(anchor,mode,1))}><ChevronRight/></button><button className="secondary" onClick={()=>setAnchor(today)}>Today</button></div><p className="hint">Times in {timezone}{updated?` · Updated ${updated}`:''}</p>
   <div aria-busy={loading||loadingCalendars}>{loading||loadingCalendars?<p className="empty" role="status">Loading your Google calendar…</p>:!error&&(activeDays.length?activeDays.map(day=><div className="google-day" key={day}><h3>{new Date(day+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})}{day===today&&<span>Today</span>}</h3>{events.filter(e=>eventOnDay(e,day,timezone)).map(event=><article className="google-event" key={event.id}><time>{eventTimeLabel(event,timezone)}</time><div><h4>{event.summary||'Busy · private event'}</h4>{event.location&&<p className="preserve-text">{event.location}</p>}{event.description&&<details><summary>Event details</summary><p className="preserve-text">{event.description}</p></details>}</div></article>)}</div>):<p className="empty">No events in this calendar for the selected period.</p>)}</div>
  </section>}
  {!grant&&!setup&&<section className="card"><p className="empty">Connect your Google account to see upcoming events here.</p></section>}
 </div>;
}
