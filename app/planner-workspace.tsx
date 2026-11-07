'use client';
import {useEffect,useState} from 'react';
import {CalendarDays,Check,Plus,Target} from 'lucide-react';
import {type State,range,shift} from '../lib/model';
import {monday} from '../lib/growth';
import type {PlannerSection} from '../lib/workspaces';
import type {GoogleCalendarConnection} from './use-google-calendar';
import {LifeCalendar,TasksNotes} from './life-panels';
import {BlockEditor,CapacityCard,WeeklyReview} from './growth-panels';

type Props={state:State;busy:boolean;date:string;today:string;selectDate:(date:string)=>void;change:(fn:(draft:State)=>void)=>Promise<boolean>;section:PlannerSection;onSectionChange:(section:PlannerSection)=>void;connection:GoogleCalendarConnection;onLearning:(plan:'finnish'|'gis',date:string)=>void};
export default function PlannerWorkspace({state,busy,date,today,selectDate,change,section,onSectionChange,connection,onLearning}:Props){
 const [editor,setEditor]=useState<string|null>(null),[capacity,setCapacity]=useState(false),[arrange,setArrange]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{setEditor(null);setCapacity(false);setArrange(false);setNotice('');},[date]);
 const week=range(shift(monday(date),6),7);
 const tasks=state.life.tasks.filter(task=>task.due===date);
 const blocks=state.growth.blocks.filter(block=>week.includes(block.date));
 const review=state.growth.reviews[monday(date)];
 const props={state,busy,date,today,change};
 return <div className="planner-workspace">
  <nav className="workspace-sections" aria-label="Planner sections">{([{id:'schedule',label:'Schedule',icon:CalendarDays},{id:'tasks',label:'Tasks & notes',icon:Target},{id:'review',label:'Weekly review',icon:Check}] as const).map(item=><button key={item.id} className={section===item.id?'selected':''} aria-current={section===item.id?'page':undefined} onClick={()=>onSectionChange(item.id)}><item.icon size={16}/>{item.label}</button>)}</nav>
  <div className="planner-context"><span><strong>{date}</strong> · {tasks.filter(task=>task.done).length}/{tasks.length} tasks complete</span><span>Week of {monday(date)} · {blocks.filter(block=>block.done).length}/{blocks.length} blocks complete · {review?'Review saved':'Review not recorded'}</span></div>
  {notice&&<p role="status" className="save-notice">{notice}</p>}
  {section==='schedule'&&<LifeCalendar {...props} connection={connection} selectDate={selectDate} onLearning={onLearning} showDayPlanner={arrange} onManageTasks={()=>onSectionChange('tasks')} onEditBlock={id=>{setEditor(id);setCapacity(false);setArrange(false);}} dayTools={<>
    <div className="planner-day-actions"><button className="primary" disabled={busy} onClick={()=>{setEditor('new');setCapacity(false);setArrange(false);}}><Plus size={16}/>Add time block</button><button className="secondary" aria-expanded={capacity} onClick={()=>{setCapacity(!capacity);setEditor(null);setArrange(false);}}>Day priorities & capacity</button><button className="secondary" aria-expanded={arrange} onClick={()=>{setArrange(!arrange);setEditor(null);setCapacity(false);}}>Arrange my tasks</button></div>
    {editor!==null&&<div className="planner-editor"><button className="text-link" onClick={()=>setEditor(null)}>Cancel block editing</button><BlockEditor key={`${date}-${editor}`} {...props} editing={editor==='new'?undefined:editor} onDone={savedDate=>{setEditor(null);selectDate(savedDate);setNotice('Schedule updated. Planned blocks stay separate from recorded practice.');}}/></div>}
    {capacity&&<CapacityCard key={date} {...props}/>}
  </>}/>}
  {section==='tasks'&&<><p className="hint">Capture a task here, then arrange it in Schedule. New tasks use the selected date; the list includes tasks across dates.</p><TasksNotes key={date} {...props}/></>}
  {section==='review'&&<WeeklyReview key={monday(date)} {...props}/>}
 </div>;
}
