'use client';
import React,{useEffect,useState} from 'react';
import {CalendarDays,Link2,RefreshCw,Unplug} from 'lucide-react';
import type {State} from '../lib/model';
import {fetchGoogleCalendars,fetchGoogleEvents,GoogleCalendarError,validGoogleClientId,type GoogleCalendar,type GoogleEvent} from '../lib/google-calendar';
import type {GoogleCalendarConnection} from './use-google-calendar';

type CalendarPreferences={settings:Pick<State['settings'],'timezone'>;life:Pick<State['life'],'googleCalendar'>};
type Props<T extends CalendarPreferences>={state:T;defaultClientId?:string;busy:boolean;periodStart:string;mode:'month'|'week';children:(events:GoogleEvent[],loaded:boolean)=>React.ReactNode;change:(fn:(draft:T)=>void)=>Promise<boolean>;connection:GoogleCalendarConnection};
export default function GoogleCalendarPanel<T extends CalendarPreferences>({state:s,defaultClientId=process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_CLIENT_ID,busy,periodStart,mode,children,change,connection:g}:Props<T>){
 const clientId=s.life.googleCalendar.clientId||defaultClientId||'';
 const [origin,setOrigin]=useState(''),[setup,setSetup]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [calendars,setCalendars]=useState<GoogleCalendar[]>([]),[selected,setSelected]=useState('primary'),[loading,setLoading]=useState(false),[loadingCalendars,setLoadingCalendars]=useState(false),[refresh,setRefresh]=useState(0),[updated,setUpdated]=useState('');
 const grant=g.grant?.clientId===clientId?g.grant:null;
 const timezone=s.settings.timezone;
 const [result,setResult]=useState<{grant:typeof grant;calendar:string;periodStart:string;mode:typeof mode;timezone:string;events:GoogleEvent[]}|null>(null);
 const visible=grant && result?.grant===grant && result.calendar===selected && result.periodStart===periodStart && result.mode===mode && result.timezone===timezone ? result : null;
 useEffect(()=>{setOrigin(window.location.origin);if(clientId)g.prepare();},[clientId,g.prepare]);
 useEffect(()=>{
  setCalendars([]);setResult(null);setError('');if(!grant){setSelected('primary');setLoadingCalendars(false);return;}
  const controller=new AbortController();setLoadingCalendars(true);
  fetchGoogleCalendars(grant.token,controller.signal).then(rows=>{if(!controller.signal.aborted){setCalendars(rows);setSelected(current=>rows.some(x=>x.id===current)?current:rows.find(x=>x.primary)?.id||rows[0]?.id||'primary');}}).catch(e=>{if(controller.signal.aborted)return;if(e instanceof GoogleCalendarError&&e.status===401)g.clear(e.message);else setError(e instanceof Error?e.message:'Could not load your calendars.');}).finally(()=>{if(!controller.signal.aborted)setLoadingCalendars(false);});
  return()=>controller.abort();
 },[grant,g.clear,refresh]);
 useEffect(()=>{
  setResult(null);setUpdated('');if(!grant||loadingCalendars||!calendars.length){setLoading(false);return;}
  const controller=new AbortController();setLoading(true);setError('');
  fetchGoogleEvents(grant.token,selected,periodStart,mode,timezone,controller.signal).then(events=>{
   if(controller.signal.aborted)return;
   setResult({grant,calendar:selected,periodStart,mode,timezone,events});
   setUpdated(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit'}).format(new Date()));
  }).catch(e=>{if(controller.signal.aborted)return;if(e instanceof GoogleCalendarError&&e.status===401)g.clear(e.message);else setError(e instanceof Error?e.message:'Could not load your events.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[grant,selected,periodStart,mode,timezone,calendars,loadingCalendars,g.clear]);
 async function saveSetup(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const id=String(new FormData(e.currentTarget).get('clientId')||'').trim();
  if(!validGoogleClientId(id)){setError('Use the Web application client ID ending in .apps.googleusercontent.com.');return;}
  if(await change(d=>{d.life.googleCalendar.clientId=id;})){if(id!==clientId)g.clear();setSetup(false);setError('');setNotice('Connection setup saved. Choose Connect Google Calendar to authorize your account.');}
 }
 return <div className="google-workspace">
  <section className="card google-intro"><div><span className="eyebrow">CALENDAR CONNECTION</span><h2><CalendarDays size={24}/> Google Calendar</h2><p>{grant?'Events appear beside your plans in the calendar below.':'Connect a calendar to show its events beside your study sessions, tasks and workouts.'}</p></div><span className={'connection-badge '+(grant?'connected':'')}>{grant?'Connected · read only':'Not connected'}</span>
   <div className="google-connect-actions">{grant?<><label className="field"><span>Google calendar to display</span><select aria-label="Google calendar" value={selected} disabled={loadingCalendars||!calendars.length} onChange={e=>setSelected(e.target.value)}>{calendars.length?calendars.map(c=><option value={c.id} key={c.id}>{c.summary}{c.primary?' · Primary':''}</option>):<option value="primary">{loadingCalendars?'Loading calendars…':'No readable calendars'}</option>}</select></label><button className="secondary" disabled={loading||loadingCalendars} onClick={()=>setRefresh(x=>x+1)}><RefreshCw size={16}/> Refresh events</button><button className="text-link" onClick={g.disconnect}><Unplug size={16}/> Disconnect</button></>:<button className="primary" disabled={g.connecting||Boolean(clientId&&!g.ready)} onClick={()=>clientId?g.connect(clientId):setSetup(true)}><Link2 size={16}/>{g.connecting?'Waiting for Google…':'Connect Google Calendar'}</button>}
   <button className="text-link" aria-expanded={setup} onClick={()=>setSetup(!setup)}>Connection setup</button>
   {clientId&&!g.ready&&<button className="text-link" onClick={g.prepare}>Retry loading Google sign-in</button>}
   {g.connecting&&<button className="text-link" onClick={()=>g.clear('Google connection cancelled.')}>Cancel connection</button>}</div>
   {grant&&<p className="hint" role="status">{loading||loadingCalendars?'Loading Google events…':visible&&updated?`Google events updated at ${updated} · ${timezone}`:''}</p>}
  </section>
  {setup&&<section className="card google-setup"><h2>One-time Google setup</h2><p>Your client ID stays saved. After a page reload or an expired session, use Connect Google Calendar again.</p><p>Your private calendar needs an OAuth client registered with Google. Use your own Google Cloud project; your calendar can stay private.</p><ol>
   <li>Open <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Google Cloud Console</a>, create or choose a project, and enable the <strong>Google Calendar API</strong>.</li>
   <li>In <strong>Google Auth Platform</strong>, set up the consent screen. For a personal app in Testing, add your own Google email as a test user. Add the read-only Calendar events and Calendar list scopes under Data Access.</li>
   <li>Create an OAuth client of type <strong>Web application</strong>. Add this exact <strong>Authorized JavaScript origin</strong>:<code className="google-origin">{origin||'Your website origin'}</code>Add your live site’s origin too if you are setting up a preview. Origins have no trailing slash or path.</li>
   <li>Paste the <strong>Client ID</strong> below, save, then connect and approve both read permissions in Google’s window. No client secret or API key is needed.</li>
  </ol><form onSubmit={saveSetup}><fieldset className="form-fields" disabled={busy||g.connecting}><label className="field"><span>Google OAuth client ID</span><input name="clientId" required maxLength={200} defaultValue={clientId} placeholder="1234567890-example.apps.googleusercontent.com" autoComplete="off" spellCheck={false}/></label><button className="secondary">Save connection setup</button></fieldset></form><p className="hint">If Google says “origin_mismatch”, check that this exact website origin is authorized. If access is denied, check your test-user email, API activation and both read permissions.</p></section>}
  {notice&&<p className="workspace-notice" role="status">{notice}</p>}{g.message&&<p className="workspace-notice" role="status">{g.message}</p>}{error&&<p className="error" role="alert">{error}</p>}
  {children(visible?.events??[],Boolean(visible))}
 </div>;
}
