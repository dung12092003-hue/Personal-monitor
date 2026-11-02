import {z} from 'zod';

const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
const duration=z.number().int().min(0).max(1440).nullable();
const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable();
export const sleepNightSchema=z.object({
 date,total:z.number().int().min(1).max(1440),rem:duration,nrem:duration,light:duration,deep:duration,awake:duration,
 bedtime:clock,wakeTime:clock,rested:z.number().int().min(1).max(5).nullable(),
 lateCaffeine:z.boolean().nullable(),bedtimeAlcohol:z.boolean().nullable(),notes:z.string().max(2000),
}).superRefine((n,ctx)=>{
 const fail=(message:string)=>ctx.addIssue({code:z.ZodIssueCode.custom,message});
 if((n.light===null)!==(n.deep===null))fail('Enter both light and deep sleep, or leave both blank.');
 const nrem=n.light!==null&&n.deep!==null?n.light+n.deep:n.nrem;
 if(n.nrem!==null&&nrem!==null&&Math.abs(n.nrem-nrem)>2)fail('NREM should equal light plus deep sleep (allowing 2 minutes of rounding).');
 if(nrem!==null&&nrem>n.total+2)fail('NREM cannot exceed total sleep.');
 if(n.rem!==null&&n.rem>n.total+2)fail('REM cannot exceed total sleep.');
 if(nrem!==null&&n.rem!==null&&Math.abs(nrem+n.rem-n.total)>2)fail('REM plus NREM should match total sleep (allowing 2 minutes of rounding).');
 if(n.awake!==null&&n.total+n.awake>1440)fail('Sleep plus awake time cannot exceed 24 hours.');
 if((n.bedtime===null)!==(n.wakeTime===null))fail('Enter both sleep-start and wake-up times, or leave both blank.');
});
export const sleepSchema=z.object({
 target:z.number().int().min(240).max(720).default(480),
 nights:z.array(sleepNightSchema).max(10000).refine(rows=>new Set(rows.map(x=>x.date)).size===rows.length,'Only one sleep entry per wake-up date.'),
});
export type SleepNight=z.infer<typeof sleepNightSchema>;
export type SleepState=z.infer<typeof sleepSchema>;
export const createSleep=():SleepState=>({target:480,nights:[]});
export function parseSleepDuration(value:string):number|null{
 const text=value.trim();if(!text)return null;
 if(!/^\d{1,2}:[0-5]\d$/.test(text))throw new Error('Use hours:minutes, for example 7:30 or 0:20.');
 const [h,m]=text.split(':').map(Number),total=h*60+m;
 if(total>1440)throw new Error('A duration cannot exceed 24 hours.');return total;
}
export function inputDuration(minutes:number|null|undefined){return minutes==null?'':`${Math.floor(minutes/60)}:${String(minutes%60).padStart(2,'0')}`;}
export function sleepDuration(minutes:number|null|undefined){if(minutes==null)return 'Not recorded';const n=Math.round(minutes);return `${Math.floor(n/60)}h ${String(n%60).padStart(2,'0')}m`;}
export function nremMinutes(n:SleepNight){return n.light!==null&&n.deep!==null?n.light+n.deep:n.nrem;}
export function sleepMetrics(n:SleepNight){
 const nrem=nremMinutes(n),stageTotal=n.rem!==null&&nrem!==null?n.rem+nrem:null;
 // Normalize complete stages to their own rounded sum; never invent missing stages.
 const denominator=stageTotal||n.total;
 return {nrem,remPercent:n.rem===null?null:100*n.rem/denominator,nremPercent:nrem===null?null:100*nrem/denominator,
  asleepShare:n.awake===null?null:100*n.total/(n.total+n.awake),
  durationBand:n.total<420?'Below adult reference':n.total>540?'Above adult reference':'Within adult reference'};
}
export const clockDifference=(a:string,b:string)=>{const mins=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3));const d=Math.abs(mins(a)-mins(b));return Math.min(d,1440-d);};
export function sleepTrend(nights:SleepNight[],through:string,days=7){
 const cutoff=new Date(Date.parse(through+'T12:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
 const rows=nights.filter(n=>n.date>=cutoff&&n.date<=through).sort((a,b)=>a.date.localeCompare(b.date));
 const average=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
 const shifts:{bed:number;wake:number}[]=[];
 for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];if(Date.parse(b.date)-Date.parse(a.date)===86400000&&a.bedtime&&b.bedtime&&a.wakeTime&&b.wakeTime)shifts.push({bed:clockDifference(a.bedtime,b.bedtime),wake:clockDifference(a.wakeTime,b.wakeTime)});}
 const rem=rows.map(n=>sleepMetrics(n).remPercent).filter((n):n is number=>n!==null);
 const nrem=rows.map(n=>sleepMetrics(n).nremPercent).filter((n):n is number=>n!==null);
 return {rows,count:rows.length,average:average(rows.map(n=>n.total)),inRange:rows.filter(n=>n.total>=420&&n.total<=540).length,rem:average(rem),nrem:average(nrem),stageCount:rem.length,bedShift:average(shifts.map(x=>x.bed)),wakeShift:average(shifts.map(x=>x.wake)),pairs:shifts.length};
}
export const sleepSources=[
 {title:'Why We Sleep — Matthew Walker (publisher excerpt)',url:'https://www.simonandschuster.com/books/Why-We-Sleep/Matthew-Walker/9781501144325'},
 {title:'NIH: how much sleep is enough?',url:'https://www.nhlbi.nih.gov/health/sleep/how-much-sleep'},
 {title:'CDC: sleep quality and habits',url:'https://www.cdc.gov/sleep/about/index.html'},
 {title:'NIH: REM and non-REM stages',url:'https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep'},
 {title:'Garmin: how sleep tracking works',url:'https://www.garmin.com/en-US/blog/fitness/how-garmin-watches-track-your-sleep-calculate-sleep-score/'},
 {title:'AASM: limits of consumer sleep technology',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5940440/'},
];
