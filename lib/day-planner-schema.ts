import {z} from 'zod';
const minute=z.number().int().min(0).max(1439);
export const taskPlanningSchema=z.object({
 duration:z.number().int().min(1).max(720), location:z.string().max(120),
 travel:z.number().int().min(0).max(240), fixed:minute.nullable(),
 window:z.enum(['any','morning','afternoon','evening']), notes:z.string().max(2000),
});
export const plannerSettingsSchema=z.object({
 start:minute,end:z.number().int().min(1).max(1440),startLocation:z.string().max(120),
 buffer:z.number().int().min(0).max(30),breakEvery:z.number().int().min(0).max(240),
 breakLength:z.number().int().min(1).max(60),groupLocations:z.boolean(),
}).refine(s=>s.end>s.start,'Your day must end after it starts.');
export const defaultPlannerSettings=()=>({start:480,end:1080,startLocation:'Home',buffer:5,breakEvery:90,breakLength:15,groupLocations:true});
export const defaultTaskPlanning=()=>({duration:30,location:'Home',travel:0,fixed:null,window:'any' as const,notes:''});
export type PlannerSettings=z.infer<typeof plannerSettingsSchema>;
export const plannerSourceSchema=z.object({kind:z.enum(['task','travel','break','buffer']),taskId:z.string().min(1).max(100).optional()});
export const aiGuidanceSchema=z.object({
 order:z.array(z.string().min(1).max(100)).max(20),
 windows:z.array(z.object({taskId:z.string().min(1).max(100),earliestStart:minute,latestFinish:z.number().int().min(1).max(1440)}).strict().refine(w=>w.latestFinish>w.earliestStart)).max(20),
 summary:z.string().min(1).max(1200),warnings:z.array(z.string().min(1).max(300)).max(8),
}).strict();
export type AiGuidance=z.infer<typeof aiGuidanceSchema>;
