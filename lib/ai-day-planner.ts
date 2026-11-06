import {z} from 'zod';
import type {State} from './model';
import type {BusyWindow} from './day-planner';
import {aiGuidanceSchema,defaultTaskPlanning,plannerSettingsSchema,taskPlanningSchema,type AiGuidance,type PlannerSettings} from './day-planner-schema';

const dateSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>!Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d);
export const aiRequestSchema=z.object({
 date:dateSchema,instructions:z.string().trim().min(1).max(1000),settings:plannerSettingsSchema,
 tasks:z.array(z.object({id:z.string().min(1).max(100),title:z.string().min(1).max(2000),priority:z.enum(['low','medium','high']),planning:taskPlanningSchema.omit({notes:true})}).strict()).min(1).max(20),
 busy:z.array(z.object({start:z.number().int().min(0).max(1439),end:z.number().int().min(1).max(1440)}).strict().refine(w=>w.end>w.start)).max(100),
}).strict().refine(r=>new Set(r.tasks.map(t=>t.id)).size===r.tasks.length,'Task IDs must be unique.');
export type AiPlanRequest=z.infer<typeof aiRequestSchema>;

/** The provider receives only selected-day planning data, never the whole account. */
export function buildAiRequest(date:string,instructions:string,settings:PlannerSettings,tasks:State['life']['tasks'],busy:BusyWindow[],saved:State['growth']['blocks']):AiPlanRequest{
 const completed=new Set(tasks.filter(t=>t.done).map(t=>t.id));
 return aiRequestSchema.parse({date,instructions,settings,
  tasks:tasks.filter(t=>!t.done).map(t=>{const {notes:_,...planning}=t.planning??defaultTaskPlanning();return {id:t.id,title:t.title,priority:t.priority,planning};}),
  busy:[...busy.map(({start,end})=>({start,end})),...saved.filter(b=>b.planner?.taskId&&completed.has(b.planner.taskId)).map(b=>({start:b.start,end:b.start+b.minutes}))],
 });
}

export function validateAiGuidance(value:unknown,input:AiPlanRequest):AiGuidance{
 const advice=aiGuidanceSchema.parse(value);
 const flexible=new Set(input.tasks.filter(t=>t.planning.fixed===null).map(t=>t.id));
 if(advice.order.length!==flexible.size||new Set(advice.order).size!==flexible.size||advice.order.some(id=>!flexible.has(id)))throw new Error('AI must include every flexible task exactly once.');
 if(new Set(advice.windows.map(w=>w.taskId)).size!==advice.windows.length||advice.windows.some(w=>!flexible.has(w.taskId)))throw new Error('AI timing constraints must refer to unique flexible tasks.');
 return advice;
}

/** Instructions edited while an AI request is running invalidate its response. */
export function aiPreviewIsFresh(preview:{signature:string;googleLoaded:boolean;instructions?:string}|null,signature:string,googleLoaded:boolean,instructions:string){
 return Boolean(preview&&preview.signature===signature&&preview.googleLoaded===googleLoaded&&(preview.instructions===undefined||preview.instructions===instructions.trim()));
}
