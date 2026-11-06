import {calendarDays} from './life';

export const GOOGLE_CALENDAR_SCOPES=[
 'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
 'https://www.googleapis.com/auth/calendar.events.readonly',
];
export const validGoogleClientId=(value:string)=>/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(value);
export type GoogleCalendar={id:string;summary:string;primary?:boolean};
export type GoogleEvent={id:string;summary?:string;description?:string;location?:string;status?:string;transparency?:string;start:{date?:string;dateTime?:string};end:{date?:string;dateTime?:string}};
export class GoogleCalendarError extends Error{constructor(message:string,public status:number){super(message);}}
const dateKey=(value:number,timezone:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export function calendarDates(anchor:string,mode:'month'|'week'){return calendarDays(anchor,mode).filter((x):x is string=>Boolean(x));}
function eventRange(event:GoogleEvent, formatter:Intl.DateTimeFormat) {
 if(event.status==='cancelled')return null;
 if(event.start.date && event.end.date)return {first:event.start.date, end:event.end.date, exclusive:true};
 const start=Date.parse(event.start.dateTime||''),end=Date.parse(event.end.dateTime||'');
 if(!Number.isFinite(start)||!Number.isFinite(end))return null;
 return {first:formatter.format(start),end:formatter.format(Math.max(start,end-1)),exclusive:false};
}
function localDays(timezone:string){
 return new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
}
function intersects(range:ReturnType<typeof eventRange>,first:string,last:string){
 return range!==null && range.first<=last && (range.exclusive?range.end>first:range.end>=first);
}
export function eventOnDay(event:GoogleEvent,day:string,timezone:string){
 return intersects(eventRange(event,localDays(timezone)),day,day);
}
export function googleEventsByDay(events:GoogleEvent[],days:(string|null)[],timezone:string){
 const grouped=new Map<string,GoogleEvent[]>(), formatter=localDays(timezone);
 for(const event of events){
  const range=eventRange(event,formatter);
  for(const day of days){
   if(!day||!intersects(range,day,day))continue;
   const group=grouped.get(day);
   if(group)group.push(event);else grouped.set(day,[event]);
  }
 }
 return grouped;
}
export function eventStartMinute(event:GoogleEvent,day:string,timezone:string){
 if(event.start.date)return -1;
 const start=Date.parse(event.start.dateTime||'');
 if(dateKey(start,timezone)<day)return 0;
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(start);
 const [hours,minutes]=clock.split(':').map(Number);
 return hours*60+minutes;
}
export function eventTimeLabel(event:GoogleEvent,timezone:string){
 if(event.start.date)return 'All day';
 const start=new Date(event.start.dateTime||''),end=new Date(event.end.dateTime||'');
 if(isNaN(start.getTime())||isNaN(end.getTime()))return 'Time unavailable';
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'2-digit',minute:'2-digit'});
 if(dateKey(start.getTime(),timezone)!==dateKey(Math.max(start.getTime(),end.getTime()-1),timezone))return `${dateKey(start.getTime(),timezone)} ${fmt.format(start)} → ${dateKey(end.getTime(),timezone)} ${fmt.format(end)}`;
 return `${fmt.format(start)}–${fmt.format(end)}`;
}

async function googleGet<T>(path:string,params:URLSearchParams,token:string,signal?:AbortSignal):Promise<T>{
 const response=await fetch(`https://www.googleapis.com/calendar/v3/${path}?${params}`,{headers:{Authorization:`Bearer ${token}`},signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok){
  const messages:Record<number,string>={401:'Your Google session has expired. Connect again to refresh it.',403:'Google denied calendar access. Check Calendar API is enabled and both read permissions were granted.',404:'This calendar is no longer available. Choose another calendar.',429:'Google is receiving too many requests. Try refreshing in a moment.'};
  throw new GoogleCalendarError(messages[response.status]||'Google Calendar could not be loaded. Try again.',response.status);
 }
 return response.json();
}
async function allPages<T>(path:string,params:URLSearchParams,token:string,signal?:AbortSignal){
 const items:T[]=[];
 for(let page=0;page<20;page++){
  const result=await googleGet<{items?:T[];nextPageToken?:string}>(path,params,token,signal);
  if(result.items)items.push(...result.items);
  if(!result.nextPageToken)return items;
  params.set('pageToken',result.nextPageToken);
 }
 throw new Error('This calendar has too many entries for this view. Choose a shorter date range.');
}
export async function fetchGoogleCalendars(token:string,signal?:AbortSignal){
 return allPages<GoogleCalendar>('users/me/calendarList',new URLSearchParams({minAccessRole:'reader',maxResults:'250',fields:'items(id,summary,primary),nextPageToken'}),token,signal);
}
export async function fetchGoogleEvents(token:string,calendarId:string,anchor:string,mode:'month'|'week',timezone:string,signal?:AbortSignal){
 const days=calendarDates(anchor,mode),first=Date.parse(days[0]+'T00:00:00Z'),last=Date.parse(days.at(-1)+'T00:00:00Z');
 // Widen the query across UTC offsets; eventOnDay clips to the exact local dates.
 const params=new URLSearchParams({singleEvents:'true',orderBy:'startTime',showDeleted:'false',maxResults:'2500',timeMin:new Date(first-86400000).toISOString(),timeMax:new Date(last+2*86400000).toISOString(),timeZone:timezone,fields:'items(id,summary,description,location,status,transparency,start,end),nextPageToken'});
 const events=await allPages<GoogleEvent>(`calendars/${encodeURIComponent(calendarId)}/events`,params,token,signal);
 const formatter=localDays(timezone);
 return events.filter(event=>intersects(eventRange(event,formatter),days[0],days[days.length-1]));
}

