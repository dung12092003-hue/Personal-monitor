import { z } from 'zod';
import {lifeSchema,createLife} from './life';
import {studySchema,createStudyState} from './study';
import {growthSchema,createGrowth} from './growth';
import {financeSchema,createFinance} from './finance';
import {areaSchema,learningTopicsSchema,defaultAreas} from './learning';
import {nutritionSchema,createNutrition} from './nutrition';
import {cvSchema,createCV} from './cv';
import {sleepSchema,createSleep} from './sleep';
const text = z.string().max(2000);
const id = z.string().min(1).max(100);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v);
const datetime = z.string().datetime();
const area = areaSchema;
export const habitSchema = z.object({id,name:text.min(1),cue:text,tiny:text,full:text.optional(),reward:text,identity:text,days:z.array(z.number().int().min(0).max(6)).min(1).max(7),created:dateSchema,archived:z.boolean()});
const baseStateSchema = z.object({
 schema:z.literal(1),sleep:sleepSchema.default(createSleep),nutrition:nutritionSchema.default(createNutrition),cv:cvSchema.default(createCV),learningTopics:learningTopicsSchema.default([]),growth:growthSchema.default(createGrowth),finance:financeSchema.default(createFinance),started:dateSchema,life:lifeSchema.default(createLife),study:studySchema.default(createStudyState),
 settings:z.object({name:z.string().min(1).max(60),timezone:z.string().refine(v=>{try{Intl.DateTimeFormat('en',{timeZone:v});return true;}catch{return false;}}),calories:z.number().int().min(0).max(15000),protein:z.number().min(0).max(1000),weekly:z.object({Finnish:z.number().int().min(1).max(5000),Python:z.number().int().min(1).max(5000),GIS:z.number().int().min(1).max(5000),'Spatial analysis':z.number().int().min(1).max(5000)}).catchall(z.number().int().min(1).max(5000)).refine(v=>Object.keys(v).length<=100&&Object.keys(v).every(k=>areaSchema.safeParse(k).success),'Invalid learning topics')}),
 habits:z.array(habitSchema).max(200),checks:z.array(z.object({habit:id,date:dateSchema,size:z.enum(['tiny','full']).optional()})).max(100000),
 sessions:z.array(z.object({id,date:dateSchema,area,minutes:z.number().int().min(1).max(1440),note:text,studyKey:z.string().max(100).optional()})).max(20000),
 milestones:z.array(z.object({id,area,title:text.min(1),evidence:text,done:z.boolean()})).max(500),
 workouts:z.array(z.object({id,date:dateSchema,type:text.min(1),minutes:z.number().int().min(1).max(1440),rpe:z.number().int().min(1).max(10),note:text})).max(20000),
 meals:z.array(z.object({id,date:dateSchema,name:text.min(1),calories:z.number().int().min(0).max(15000),protein:z.number().min(0).max(1000)})).max(50000),
 breaks:z.array(z.object({id,name:text.min(1),start:datetime,cue:text,replacement:text,barrier:text,lapses:z.array(z.object({id,at:datetime,note:text})).max(10000)})).max(100),
});
const archivedActivitySchema=baseStateSchema.pick({started:true,study:true,sessions:true,checks:true,workouts:true,meals:true,milestones:true,growth:true}).extend({
 life:lifeSchema.pick({checkins:true,weights:true,gratitude:true,meditations:true}),
 sleepNights:sleepSchema.shape.nights.default([]),
});
const cycleSchema=z.object({id:z.string().max(100),date:dateSchema,archive:archivedActivitySchema});
export const stateSchema=baseStateSchema.extend({trackingCycle:cycleSchema.extend({previous:cycleSchema.optional()}).nullable().default(null)});
export type State = z.infer<typeof stateSchema>;
export type Area = z.infer<typeof area>;
export const areas:Area[]=defaultAreas;
export const dayKey=(d:Date=new Date(),tz='Europe/Helsinki')=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
export function shift(date:string,n:number){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export const weekday=(date:string)=>new Date(date+'T12:00:00Z').getUTCDay();
export const planned=(h:State['habits'][number],d:string)=>!h.archived&&d>=h.created&&h.days.includes(weekday(d));
export function rate(s:State,dates:string[]){let due=0,done=0;for(const d of dates.filter(d=>!s.trackingCycle||d>=s.trackingCycle.date))for(const h of s.habits)if(planned(h,d)){due++;if(s.checks.some(c=>c.habit===h.id&&c.date===d))done++;}return {due,done,pct:due?Math.round(done/due*100):null};}
export const range=(end:string,n:number)=>Array.from({length:n},(_,i)=>shift(end,i-n+1));
export function initialState():State {
 const today=dayKey();
 const rows:[Area,string][]=[['Finnish','Hold a 3-minute everyday conversation'],['Finnish','Write a short diary entry and review corrections'],['Finnish','Understand the main idea of a simple news clip'],['Python','Write functions with clear inputs and outputs'],['Python','Clean and summarize a dataset with pandas'],['Python','Publish a documented script with Git'],['GIS','Use coordinate reference systems correctly'],['GIS','Join tables and style a clear map in QGIS'],['GIS','Query a spatial dataset with SQL / PostGIS'],['Spatial analysis','Explain buffer, overlay and spatial join results'],['Spatial analysis','Process raster data and explain resolution choices'],['Spatial analysis','Build a reproducible GeoPandas analysis'],['Spatial analysis','Complete a portfolio case study with limitations']];
 return {schema:1,trackingCycle:null,sleep:createSleep(),nutrition:createNutrition(),cv:createCV(),learningTopics:[],growth:createGrowth(),finance:createFinance(),life:createLife(),started:today,study:createStudyState(),settings:{name:'Dung',timezone:'Europe/Helsinki',calories:0,protein:0,weekly:{Finnish:120,Python:90,GIS:90,'Spatial analysis':60}},habits:[{id:'finnish',name:'A little Finnish',cue:'After my morning drink',tiny:'Review 2 words and say them aloud',full:'Practise Finnish for 10 minutes',reward:'Play a favourite song',identity:'I am someone who practises Finnish regularly.',days:[1,2,3,4,5],created:today,archived:false},{id:'coding',name:'Open my learning project',cue:'After I sit down at my desk',tiny:'Open one Python or GIS exercise',full:'Finish and explain one small exercise',reward:'Tick it off and enjoy a short break',identity:'I am becoming a capable spatial analyst.',days:[2,4,6],created:today,archived:false}],checks:[],sessions:[],milestones:rows.map(([area,title],i)=>({id:'m'+i,area,title,evidence:'',done:false})),workouts:[],meals:[],breaks:[]};
}

