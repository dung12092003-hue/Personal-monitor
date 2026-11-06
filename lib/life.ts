import { z } from 'zod';
import {areaSchema} from './learning';
import {taskPlanningSchema,plannerSettingsSchema,aiGuidanceSchema} from './day-planner-schema';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
const text = z.string().max(2000);
const id = z.string().min(1).max(100);
export const lifeSchema = z.object({
  timer:z.object({id,start:z.string().datetime(),area:areaSchema,note:text,target:z.number().int().min(1).max(240).optional(),distractions:z.number().int().min(0).max(10000).optional()}).nullable(),
  tasks:z.array(z.object({id,title:text.min(1),due:day,priority:z.enum(['low','medium','high']),done:z.boolean(),planning:taskPlanningSchema.optional()})).max(10000),
  dayPlanner:z.object({days:z.record(day,z.object({settings:plannerSettingsSchema,signature:z.string().max(2000000),googleIncluded:z.boolean(),generatedAt:z.string().datetime(),ai:aiGuidanceSchema.optional()}))}).default({days:{}}),
  notes:z.array(z.object({id,title:text.min(1),body:text,created:day})).max(10000),
  checkins:z.array(z.object({date:day,mood:z.number().int().min(1).max(5),energy:z.number().int().min(1).max(5),stress:z.number().int().min(1).max(5),note:text})).max(10000),
  weights:z.array(z.object({date:day,kg:z.number().positive().max(500)})).max(10000),
  gratitude:z.array(z.object({date:day,note:text.min(1)})).max(10000).default([]),
  meditations:z.array(z.object({id,date:day,minutes:z.number().int().min(1).max(1440),note:text})).max(20000).default([]),
  meditationTimer:z.object({id,start:z.string().datetime()}).nullable().default(null),
  googleCalendar:z.object({clientId:z.string().max(200).refine(v=>v===''||/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(v))}).default({clientId:''}),
});
export type LifeState=z.infer<typeof lifeSchema>;
export const createLife=():LifeState=>lifeSchema.parse({timer:null,tasks:[],notes:[],checkins:[],weights:[]});

/** Calendar layout ported from the supplied app; month and year are now dynamic. */
export function calendarDays(anchor:string,mode:'month'|'week'):(string|null)[]{
 const dt=new Date(anchor+'T12:00:00Z');
 if(mode==='week'){
  dt.setUTCDate(dt.getUTCDate()-(dt.getUTCDay()+6)%7);
  return Array.from({length:7},(_,i)=>new Date(dt.getTime()+i*86400000).toISOString().slice(0,10));
 }
 const first=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth(),1,12));
 const leading=(first.getUTCDay()+6)%7;
 const count=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,0)).getUTCDate();
 const cells:(string|null)[]=Array(leading).fill(null);
 for(let d=1;d<=count;d++) cells.push(new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth(),d,12)).toISOString().slice(0,10));
 while(cells.length%7)cells.push(null);
 return cells;
}
export function moveCalendar(anchor:string,mode:'month'|'week',direction:number){
 const dt=new Date(anchor+'T12:00:00Z');
 if(mode==='week')dt.setUTCDate(dt.getUTCDate()+direction*7);
 else{dt.setUTCDate(1);dt.setUTCMonth(dt.getUTCMonth()+direction);}
 return dt.toISOString().slice(0,10);
}

/** Only whole completed minutes are logged, assigned to their actual local date. */
export function timerSessions(timer:NonNullable<LifeState['timer']>,end:number,timezone:string){
 const start=Date.parse(timer.start),minutes=Math.floor((end-start)/60000);
 if(minutes<1)throw new Error('Keep going for at least one minute, or discard this timer.');
 if(minutes>1440)throw new Error('This timer is over 24 hours old. Discard it and log your actual study time manually.');
 const perDay:Record<string,number>={};
 const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
 for(let i=0;i<minutes;i++){const date=formatter.format(new Date(start+i*60000+30000));perDay[date]=(perDay[date]||0)+1;}
 return Object.entries(perDay).map(([date,minutes])=>({id:`focus-${timer.id}-${date}`,date,minutes,area:timer.area,note:timer.note||'Focus timer session'}));
}

/** Reuse elapsed-time and midnight rules; deterministic IDs make a retry safe. */
export function meditationSessions(timer:NonNullable<LifeState['meditationTimer']>,end:number,timezone:string){
 return timerSessions({...timer,area:'Recovery',note:'Meditation timer'},end,timezone)
  .map(({id,date,minutes,note})=>({id:id.replace(/^focus-/, 'meditation-'),date,minutes,note}));
}


