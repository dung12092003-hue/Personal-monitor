import type {State} from './model';
import {dayKey} from './model';
import {clockTime} from './growth';
import {eventOnDay,eventStartMinute,type GoogleEvent} from './google-calendar';
import {defaultTaskPlanning,plannerSettingsSchema,type PlannerSettings,type AiGuidance} from './day-planner-schema';
export {defaultPlannerSettings,defaultTaskPlanning,plannerSettingsSchema,taskPlanningSchema} from './day-planner-schema';
type Task=State['life']['tasks'][number];
export type BusyWindow={id:string;title:string;start:number;end:number;location:string;source:'google'|'manual'};
export type PlannedRow={kind:'task'|'travel'|'break'|'buffer'|'free';start:number;end:number;title:string;taskId?:string;location?:string;done?:boolean};
export type DayPlan={rows:PlannedRow[];unscheduled:{task:Task;reason:string}[];warnings:string[];conflicts:boolean};
const place=(s:string)=>s.trim().toLocaleLowerCase();
export function busyWindows(s:State,date:string,events:GoogleEvent[]):BusyWindow[]{
 const tz=s.settings.timezone;
 const result:BusyWindow[]=s.growth.blocks.filter(b=>b.date===date&&!b.planner).map(b=>({id:b.id,title:b.title,start:b.start,end:b.start+b.minutes,location:'',source:'manual'}));
 for(const e of events){
  if(e.transparency==='transparent'||!eventOnDay(e,date,tz))continue;
  let start=0,end=1440;
  if(!e.start.date){
   start=Math.max(0,eventStartMinute(e,date,tz));
   const endAt=new Date(e.end.dateTime||'');
   if(dayKey(endAt,tz)===date){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(endAt).split(':').map(Number);end=parts[0]*60+parts[1];}
   // A repeated DST hour must still reserve time, never turn into an empty event.
   if(end<=start)end=Math.min(1440,start+Math.ceil((Date.parse(e.end.dateTime||'')-Date.parse(e.start.dateTime||''))/60000));
  }
  if(end>start)result.push({id:e.id,title:e.summary||'Busy · Google Calendar',start,end,location:e.location||'',source:'google'});
 }
 return result.sort((a,b)=>a.start-b.start);
}
export function plannerSignature(s:State,date:string,settings:PlannerSettings,busy:BusyWindow[]){
 const input=JSON.stringify({settings,timezone:s.settings.timezone,tasks:s.life.tasks.filter(t=>t.due===date).map(({id,title,priority,planning,done})=>({id,title,priority,planning,done})),busy});
 // Change detection only, not authentication. Persist no Google titles or event payloads.
 let a=2166136261,b=5381;for(let i=0;i<input.length;i++){a=Math.imul(a^input.charCodeAt(i),16777619);b=Math.imul(b,33)^input.charCodeAt(i);}
 return `${(a>>>0).toString(16)}:${(b>>>0).toString(16)}:${input.length}`;
}
export function scheduleDay(tasks:Task[],settings:PlannerSettings,busy:BusyWindow[],saved:State['growth']['blocks']=[],ai?:AiGuidance):DayPlan{
 const {start,end,buffer}=settings,rows:PlannedRow[]=[],warnings:string[]=[],unscheduled:DayPlan['unscheduled']=[];
 let conflicts=false;
 if(!plannerSettingsSchema.safeParse(settings).success)return {rows:[],unscheduled:tasks.map(task=>({task,reason:'Invalid day preferences.'})),warnings:['Choose a valid start, finish and break duration.'],conflicts:true};
 const add=(kind:PlannedRow['kind'],a:number,b:number,title:string,task?:Task)=>{if(b>a)rows.push({kind,start:a,end:b,title,taskId:task?.id,location:task?.planning?.location,done:task?.done});};
 const fixed=tasks.map(task=>({task,p:task.planning??defaultTaskPlanning(),previous:saved.find(b=>b.planner?.kind==='task'&&b.planner.taskId===task.id)}))
  .filter(x=>x.p.fixed!==null||x.task.done&&x.previous).map(x=>({...x,at:x.task.done&&x.previous?x.previous.start:x.p.fixed!}));
 const pending=tasks.filter(t=>!fixed.some(f=>f.task.id===t.id)&&!t.done);
 const reserved=busy.map(b=>({...b,own:false}));
 for(const f of fixed){
  const from=f.at-f.p.travel,to=f.at+f.p.duration;
  add('travel',from,f.at,`Travel to ${f.p.location||f.task.title}`,f.task);add('task',f.at,to,f.task.title,f.task);
  reserved.push({id:f.task.id,title:f.task.title,start:from,end:to,location:f.p.location,source:'manual',own:true});
 }
 reserved.sort((a,b)=>a.start-b.start);

 // Union occupied intervals, with small transition buffers, before placing chores.
 const union:{start:number;end:number;location:string}[]=[];
 for(const b of reserved){const a=Math.max(start,b.start),z=Math.min(end,b.end+buffer);if(a>=z)continue;const last=union.at(-1);if(last&&a<=last.end){if(z>last.end){last.end=z;last.location=b.location;}}else union.push({start:a,end:z,location:b.location});}
 let cursor=start,location=settings.startLocation;
 const gaps:{start:number;end:number;location:string}[]=[];
 for(const b of union){if(cursor<b.start)gaps.push({start:cursor,end:b.start,location});cursor=Math.max(cursor,b.end);location=b.location;}
 if(cursor<end)gaps.push({start:cursor,end,location});
 for(const gap of gaps){
  let at=gap.start,lastPlace=place(gap.location),work=0;
  while(pending.length&&at<gap.end){
   const options=pending.map((task,index)=>{
    const p=task.planning??defaultTaskPlanning(),same=Boolean(place(p.location)&&place(p.location)===lastPlace);
    const travel=same?0:p.travel,[windowStart,windowEnd]=p.window==='morning'?[0,720]:p.window==='afternoon'?[720,1020]:p.window==='evening'?[1020,1440]:[0,1440];
    const advice=ai?.windows.find(w=>w.taskId===task.id),earliest=Math.max(windowStart,advice?.earliestStart??0),latest=Math.min(windowEnd,advice?.latestFinish??1440);
    const trip=Math.max(at,earliest-travel),finish=trip+travel+p.duration;
    const rank=ai?.order.indexOf(task.id)??-1;
    return {task,p,index,travel,trip,finish,latest,score:(rank>=0?(ai!.order.length-rank)*1000:0)+({high:3,medium:2,low:1}[task.priority])*100+(settings.groupLocations&&same?40:0)+(p.window!=='any'?10:0)-index/100};
   }).filter(o=>o.finish<=Math.min(gap.end,o.latest));
   if(!options.length)break;
   const now=options.filter(o=>o.trip===at),earliest=Math.min(...options.map(o=>o.trip));
   const o=(now.length?now:options.filter(o=>o.trip===earliest)).sort((a,b)=>b.score-a.score)[0];
   if(settings.breakEvery>0&&work>=settings.breakEvery&&at+settings.breakLength<gap.end){add('break',at,at+settings.breakLength,'Take a break');at+=settings.breakLength;work=0;continue;}
   if(o.trip>at){add('free',at,o.trip,'Open time');work=0;}
   add('travel',o.trip,o.trip+o.travel,`Travel to ${o.p.location||o.task.title}`,o.task);
   add('task',o.trip+o.travel,o.finish,o.task.title,o.task);work+=o.p.duration;at=o.finish;lastPlace=place(o.p.location);
   add('buffer',at,Math.min(gap.end,at+buffer),'Transition buffer');at=Math.min(gap.end,at+buffer);pending.splice(o.index,1);
  }
  add('free',at,gap.end,'Open time');
 }
 for(const task of pending)unscheduled.push({task,reason:ai?'No uninterrupted slot fits its duration, travel, time preferences and AI timing constraints.':'No uninterrupted slot fits its duration, travel and preferred time of day.'});
 // Once the order is known, a fixed appointment already at the previous stop
 // needs no second trip. Reclaimed minutes remain open instead of moving tasks.
 for(const f of fixed){
  const previous=[...rows.filter(r=>r.kind==='task'&&r.taskId!==f.task.id).map(r=>({end:r.end,location:r.location||''})),...busy.map(b=>({end:b.end,location:b.location}))].filter(r=>r.end<=f.at).sort((a,b)=>b.end-a.end)[0];
  const lastPlace=previous?.location??settings.startLocation;
  const tripIndex=rows.findIndex(r=>r.kind==='travel'&&r.taskId===f.task.id);
  if(place(f.p.location)&&place(lastPlace)===place(f.p.location)&&tripIndex>=0){
   const trip=rows.splice(tripIndex,1)[0];const freeStart=Math.max(start,trip.start,previous?previous.end+buffer:start);
   add('free',freeStart,Math.min(f.at,end),'Open time');
   const reservation=reserved.find(r=>r.own&&r.id===f.task.id);if(reservation)reservation.start=f.at;
  }
 }
 for(const r of reserved){if(r.own&&(r.start<start||r.end>end)){warnings.push(`${r.title}: its fixed time or travel falls outside your day.`);conflicts=true;}}
 for(let i=0;i<reserved.length;i++)for(let j=0;j<i;j++)if(reserved[i].start<reserved[j].end&&reserved[j].start<reserved[i].end){warnings.push(`${reserved[j].title} overlaps ${reserved[i].title}, including reserved travel.`);if(reserved[i].own||reserved[j].own)conflicts=true;}
 return {rows:rows.sort((a,b)=>a.start-b.start),unscheduled,warnings,conflicts};
}
/** Replace only this date's generated blocks. Manual plans are always retained. */
export function applyDayPlan(s:State,date:string,plan:DayPlan,settings:PlannerSettings,signature:string,googleIncluded:boolean,ai?:AiGuidance){
 if(plan.conflicts)throw new Error('Resolve the fixed-time conflicts before saving.');
 s.growth.blocks=s.growth.blocks.filter(b=>b.date!==date||!b.planner);
 plan.rows.filter(r=>r.kind!=='free').forEach((r,i)=>s.growth.blocks.push({id:`dayplan:${date}:${i}`,date,title:r.title,start:r.start,minutes:r.end-r.start,area:r.kind==='break'?'Recovery':'Life',done:r.kind==='task'?Boolean(r.done):false,planner:{kind:r.kind as 'task'|'travel'|'break'|'buffer',...(r.taskId?{taskId:r.taskId}:{})}}));
 s.life.dayPlanner.days[date]={settings,signature,googleIncluded,generatedAt:new Date().toISOString(),...(ai?{ai}:{})};
}
/** Completion works from Today, Plan & review, Calendar and Tasks & notes. */
export function reconcilePlannerTasks(next:State,previous:State){
 for(const task of next.life.tasks){const before=previous.life.tasks.find(t=>t.id===task.id);const linked=next.growth.blocks.filter(b=>b.planner?.kind==='task'&&b.planner.taskId===task.id);
  if(before&&before.done!==task.done)linked.forEach(b=>b.done=task.done);
  else {const changed=linked.find(b=>previous.growth.blocks.some(old=>old.id===b.id&&old.planner?.taskId===task.id&&old.done!==b.done));if(changed)task.done=changed.done;}
 }
 next.growth.blocks=next.growth.blocks.filter(b=>!b.planner?.taskId||next.life.tasks.some(t=>t.id===b.planner!.taskId&&t.due===b.date));
}
export function planMarkdown(date:string,rows:PlannedRow[],busy:BusyWindow[],unscheduled:DayPlan['unscheduled']){
 return [`# Dung Life · ${date}`,'',...([...rows,...busy.map(b=>({kind:'busy',start:b.start,end:b.end,title:`${b.title} (${b.source==='google'?'Google Calendar':'existing block'})`}))].sort((a,b)=>a.start-b.start).map(r=>`- ${r.kind==='task'?`[${'done' in r&&r.done?'x':' '}] `:''}**${clockTime(r.start)}–${clockTime(r.end)}** ${r.title.replace(/\n/g,' ')}`)),...(unscheduled.length?['','## Not scheduled',...unscheduled.map(u=>`- [ ] ${u.task.title}`)]:[]),'','Travel times are manual estimates.'].join('\n');
}
