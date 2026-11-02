'use client';
import type {State} from '../lib/model';
import {Download,Archive} from 'lucide-react';
import {planProgress} from '../lib/study';
export default function TrackingHistory({state}:{state:State}){
 const cycle=state.trackingCycle;if(!cycle)return null;const a=cycle.archive, start=cycle.date;
 function download(){const url=URL.createObjectURL(new Blob([JSON.stringify({format:'life-os-tracking-history',archivedFor:start,activity:a},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`life-os-history-before-${start}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <details className="card plan-details tracking-history"><summary><Archive size={16}/> Before this tracking cycle</summary><p>New tracking began on {cycle.date}: Finnish week 2, GIS/Python week 1. Earlier activity stays here and in your full backups. Your materials, custom subjects, notes, CV, diet plans, finances and skill self-ratings were kept.</p><div className="history-counts"><span>{a.sessions.length} practice logs</span><span>{a.workouts.length} workouts</span><span>{a.checks.length} habit check-ins</span><span>{a.life.gratitude.length} gratitude entries</span><span>{a.life.meditations.length} meditation sessions</span><span>{planProgress(a.study,'finnish').completed} earlier Finnish actions</span></div><button className="secondary" onClick={download}><Download size={15}/> Download earlier activity</button><p className="hint">This history file is for reference. Use the full backup in Progress to restore a whole account.</p>{a.sessions.slice(-12).reverse().map(x=><p key={x.id}>{x.date} · {x.area} · {x.minutes} min — {x.note}</p>)}</details>;
}
