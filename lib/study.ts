import {z} from 'zod';
import data from '../data/study-plans.json';
import type {State} from './model';
export const studyData=data;
export type PlanId='finnish'|'gis';
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
const short=z.string().max(8000);
export const studyLogSchema=z.object({date,minutes:z.number().int().min(0).max(1440),passiveMinutes:z.number().int().min(0).max(1440).default(0),notes:short,evidence:short,status:z.enum(['planned','in progress','done'])});
export const studySchema=z.object({
 version:z.literal(1),firstWeeks:z.object({finnish:z.number().int().min(1).max(45),gis:z.number().int().min(1).max(52)}).default({finnish:1,gis:1}),starts:z.object({finnish:date,gis:date}),finnishWeeks:z.union([z.literal(24),z.literal(40),z.literal(45)]),mode:z.enum(['normal','busy','minimum']),
 checks:z.record(z.boolean()),logs:z.record(studyLogSchema),
 projects:z.record(z.object({status:z.enum(['planned','in progress','done']),notes:short,evidence:short})),
 skills:z.record(z.object({score:z.number().int().min(0).max(5),evidence:short,updated:z.string().max(30)})),
 cards:z.record(z.object({stage:z.number().int().min(0).max(6),last:date,next:date})),
 reviews:z.record(short),
});
export type StudyState=z.infer<typeof studySchema>;
export type StudyLog=z.infer<typeof studyLogSchema>;
export function createStudyState():StudyState{return studySchema.parse({version:1,starts:{finnish:data.finnish.start,gis:data.gis.start},finnishWeeks:24,mode:'normal',checks:{...data.seed.checks},logs:structuredClone(data.seed.logs),projects:{},skills:Object.fromEntries(data.gis.skills.map(x=>[x.id,{score:x.current,evidence:'',updated:''}])),cards:{},reviews:{}});}
export const actionNames=[['anki','Anki review'],['vocabulary','Vocabulary'],['grammar','Grammar'],['listening','Active listening'],['speaking','Speaking'],['diary','Diary']] as const;
export function scheduledDate(start:string,offset:number){const d=new Date(start+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);}
export function weekFor(start:string,day:string,max:number){return Math.max(1,Math.min(max,Math.floor((Date.parse(day)-Date.parse(start))/86400000/7)+1));}
export function finnishDone(s:StudyState,day:number){return actionNames.filter(([key])=>s.checks[`finnish-day-${day}-${key}`]).length;}
export function planProgress(s:StudyState,plan:PlanId){
 const keys=plan==='finnish'?data.finnish.days.filter(d=>d.week>=s.firstWeeks.finnish&&d.week<=s.finnishWeeks).map(d=>`finnish-day-${d.day}`):data.gis.tasks.filter(t=>t.week>=s.firstWeeks.gis).map(t=>t.id);
 const total=plan==='finnish'?keys.length*6:keys.length;
 const completed=plan==='finnish'?data.finnish.days.filter(d=>d.week>=s.firstWeeks.finnish&&d.week<=s.finnishWeeks).reduce((n,d)=>n+finnishDone(s,d.day),0):keys.filter(k=>s.logs[k]?.status==='done').length;
 return {total,completed,percent:total?Math.round(completed/total*100):0,minutes:keys.reduce((n,k)=>n+(s.logs[k]?.minutes||0),0)};
}
export function setStudyLog(state:State,key:string,log:StudyLog){
 state.study.logs[key]=log;
 // Each plan record owns one aggregate practice entry: edits replace it rather than adding duplicates.
 const id=state.trackingCycle?`study:${state.trackingCycle.date}:${key}`:'study:'+key;
 state.sessions=state.sessions.filter(x=>x.id!==id);
 if(log.minutes>0){const task=data.gis.tasks.find(x=>x.id===key);state.sessions.push({id,date:log.date,area:key.startsWith('finnish-')?'Finnish':(task?.area||'GIS') as 'GIS'|'Python'|'Spatial analysis',minutes:log.minutes,note:(log.notes||task?.focus||'Finnish study plan').slice(0,2000),studyKey:key});}
}
export function reviewCard(state:StudyState,id:string,remembered:boolean,today:string){const previous=state.cards[id];const stage=remembered?(previous?.last===today&&previous.stage>0?previous.stage:Math.min(6,(previous?.stage||0)+1)):0;const interval=[1,1,3,7,14,30,60][stage];state.cards[id]={stage,last:today,next:scheduledDate(today,interval)};}
export function safeResource(url:string){try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function resourcesForFinnish(week:number){const ids=week<=8?['fr2','fr6','fr8','fr9','fr19']:week<=16?['fr2','fr4','fr9','fr13','fr14']:['fr4','fr5','fr9','fr11','fr15'];return data.finnish.resources.filter(r=>ids.includes(r.id));}

