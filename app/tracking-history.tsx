'use client';
import type {State} from '../lib/model';
import {Download,Archive} from 'lucide-react';
import {planProgress} from '../lib/study';

export default function TrackingHistory({state}:{state:State}){
 const cycle=state.trackingCycle;
 if(!cycle)return null;
 const {date,archive,previous}=cycle;
 const periods = previous
   ? [{label:`Before ${previous.date}`,activity:previous.archive},{label:`Cycle that began ${previous.date}`,activity:archive}]
   : [{label:`Before ${date}`,activity:archive}];

 function download(){
   const history={format:'life-os-tracking-history',archivedFor:date,activity:archive,previous};
   const url=URL.createObjectURL(new Blob([JSON.stringify(history,null,2)],{type:'application/json'}));
   const link=document.createElement('a');
   link.href=url;link.download=`life-os-history-before-${date}.json`;link.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 return <details className="card plan-details tracking-history">
   <summary><Archive size={16}/> Before this tracking cycle</summary>
   <p>Your current cycle began on {date} with Finnish at week 2 and GIS/Python at week 1.</p>
   {periods.map(({label,activity})=><section key={label}>
     <h3>{label}</h3>
     <div className="history-counts">
       <span>{activity.sessions.length} practice logs</span><span>{activity.workouts.length} workouts</span>
       <span>{activity.checks.length} habit check-ins</span><span>{activity.life.gratitude.length} gratitude entries</span>
       <span>{activity.life.meditations.length} meditation sessions</span><span>{activity.sleepNights.length} sleep entries</span>
       <span>{planProgress(activity.study,'finnish').completed} earlier Finnish actions</span>
     </div>
     {activity.sessions.slice(-12).reverse().map(x=><p key={x.id}>{x.date} · {x.area} · {x.minutes} min — {x.note}</p>)}
   </section>)}
   <button className="secondary" onClick={download}><Download size={15}/> Download earlier activity</button>
   <p className="hint">This file contains your archived activity. To restore your whole account, use the full backup in Progress.</p>
 </details>;
}
