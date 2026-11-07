'use client';
import { createId } from '../lib/id';
import React, { useState } from 'react';
import { BatteryMedium, Check, Leaf, Plus, Target, Trash2 } from 'lucide-react';
import { type State, dayKey, shift, range } from '../lib/model';
import {learningAreas} from '../lib/learning';
import { blockSchema, clockTime, dayCapacity, focusMinutes, monday, overlaps } from '../lib/growth';

type Props = { state: State; busy: boolean; date: string; change: (fn: (draft: State) => void) => Promise<boolean> };
const field = (label: string, input: React.ReactNode) => <label className="field"><span>{label}</span>{input}</label>;
const dateLabel = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export function CapacityCard({ state: s, busy, date, change }: Props) {
  const { plan, planned, remaining } = dayCapacity(s, date);
  const [editing, setEditing] = useState(false);
  const blocks = s.growth.blocks.filter(b => b.date === date).sort((a, b) => a.start - b.start);
  const energy = s.life.checkins.find(c => c.date === date)?.energy;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget);
    const ok = await change(d => {
      d.growth.days[date] = { capacity: Number(f.get('capacity')), mode: String(f.get('mode')) as 'normal' | 'busy' | 'minimum',
        priorities: [1, 2, 3].map(i => String(f.get('priority' + i) || '').trim()).filter(Boolean), minimum: String(f.get('minimum') || '').trim() };
      if(date===dayKey(new Date(),d.settings.timezone))d.study.mode = d.growth.days[date].mode;
    });
    if (ok) setEditing(false);
  }
  return <section className="card capacity-card"><div className="section-head"><div>
    <div className="eyebrow"><BatteryMedium size={16}/> PLAN A DAY YOU CAN LIVE</div><h2>What matters today?</h2>
  </div>{plan && <button className="text-link" onClick={() => setEditing(!editing)}>{editing ? 'Close' : 'Edit plan'}</button>}</div>
    <div className="capacity-metrics"><div><strong>{plan ? plan.capacity + 'm' : '—'}</strong><small>available for focus</small></div>
      <div><strong>{planned}m</strong><small>planned focus</small></div><span className="tiny-pill">{plan?.mode || 'Set your pace'}{energy ? ' · energy ' + energy + '/5' : ''}</span></div>
    {remaining !== null && <p className={remaining < 0 ? 'capacity-warning' : 'hint'}>{remaining < 0 ? Math.abs(remaining) + ' minutes over capacity. Shorten or move a block to leave breathing room.' : remaining + ' minutes left unallocated. You do not need to fill them.'}</p>}
    {(!plan || editing) ? <form key={date + '-' + editing} onSubmit={submit}><fieldset className="form-fields" disabled={busy}>
      <div className="form-grid">{field('Available focus minutes', <input name="capacity" type="number" min={0} max={1440} required defaultValue={plan?.capacity ?? 60}/>)}
        {field('Study mode', <select name="mode" defaultValue={plan?.mode || s.study.mode}><option value="normal">Normal · room to practise</option><option value="busy">Busy · a smaller plan</option><option value="minimum">Minimum · just keep contact</option></select>)}</div>
      {[1, 2, 3].map(i => <React.Fragment key={i}>{field(i === 1 ? 'Your main outcome' : 'Optional outcome ' + i, <input name={'priority' + i} maxLength={300} defaultValue={plan?.priorities[i - 1]} placeholder={i === 1 ? 'Finish one Python exercise' : 'Leave blank if today is full'}/>)}</React.Fragment>)}
      {field('If the day gets difficult, my smallest win is…', <input name="minimum" maxLength={500} defaultValue={plan?.minimum} placeholder="Say two Finnish words aloud"/>)}
      <button className="primary"><Check size={16}/> Save my day</button>
      <p className="hint">Choose the time left after classes, meals, movement and rest. Today's mode also updates your learning plan.</p>
    </fieldset></form> : <><ol className="priority-list">{plan.priorities.map((p, i) => <li key={i}><span>{String(i + 1).padStart(2, '0')}</span>{p}</li>)}</ol>
      {plan.minimum && <div className="minimum-win"><Leaf size={18}/><p><strong>A small version still counts</strong><br/>{plan.minimum}</p></div>}</>}
    {blocks.length > 0 && <div className="today-blocks">{blocks.map(b => <div className="life-entry" key={b.id}>
      <button className="check-button" aria-label={(b.done ? 'Reopen ' : 'Complete ') + b.title} aria-pressed={b.done} disabled={busy} onClick={() => change(d => { const x = d.growth.blocks.find(x => x.id === b.id); if (x) x.done = !x.done; })}>{b.done && <Check size={16}/>}</button>
      <div><strong className={b.done ? 'done-text' : ''}>{b.title}</strong><small>{clockTime(b.start)} · {b.minutes}m · {b.area}</small></div>
    </div>)}</div>}
  </section>;
}

export function BlockEditor({ state: s, busy, date, change, editing, onDone }: Props & {editing?: string; onDone: (date: string) => void}) {
  const [error, setError] = useState('');
  const block = s.growth.blocks.find(b => b.id === editing);
  async function saveBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget), start = String(f.get('start')).split(':').map(Number);
    const parsed = blockSchema.safeParse({ id: editing || createId(), date: String(f.get('date')), title: String(f.get('title')).trim(),
      start: start[0] * 60 + start[1], minutes: Number(f.get('minutes')), area: String(f.get('area')), done: block?.done || false, planner: block?.planner });
    setError('');
    if (!parsed.success) { setError('Check the block details. A block must end before midnight.'); return; }
    if (block?.planner && parsed.data.date !== block.date) { setError('Move this chore in Tasks & notes, then arrange the new day again.'); return; }
    if (overlaps(parsed.data, s.growth.blocks)) { setError('This overlaps another block. Choose a different time or edit that block first.'); return; }
    if (await change(d => { d.growth.blocks = d.growth.blocks.filter(b => b.id !== parsed.data.id); d.growth.blocks.push(parsed.data); })) onDone(parsed.data.date);
  }
  return <section className="card planner-block-editor"><h2>{editing ? 'Adjust this block' : 'Add a time block'}</h2>
    <form key={editing || date} onSubmit={saveBlock}><fieldset className="form-fields" disabled={busy}>
      {field('A specific action', <input name="title" required maxLength={300} defaultValue={block?.title} placeholder="Build and explain one QGIS buffer"/>)}
      <div className="form-grid">{field('Block date', <input name="date" type="date" required readOnly={Boolean(block?.planner)} defaultValue={block?.date || date}/>)}{field('Area', <select name="area" defaultValue={block?.area || 'Finnish'}>{[...learningAreas(s),'Life','Recovery'].map(a => <option key={a}>{a}</option>)}</select>)}</div>
      <div className="form-grid">{field('Start time', <input name="start" type="time" required defaultValue={block ? clockTime(block.start) : '18:00'}/>)}{field('Minutes', <input name="minutes" type="number" required min={1} max={720} defaultValue={block?.minutes || 25}/>)}</div>
      {error && <p className="error" role="alert">{error}</p>}<button className="primary"><Plus size={16}/>{editing ? 'Save block' : 'Add block'}</button>
      {editing && <div className="button-row"><button type="button" className="secondary" onClick={async () => { if (await change(d => { const row = d.growth.blocks.find(b => b.id === editing); if (row) row.done = !row.done; })) onDone(date); }}>{block?.done ? 'Reopen block' : 'Mark block done'}</button>
        <button type="button" className="danger-text" onClick={async () => { if (confirm('Delete this planned block?') && await change(d => { d.growth.blocks = d.growth.blocks.filter(b => b.id !== editing); })) onDone(date); }}><Trash2 size={16}/> Delete</button></div>}
      <p className="hint">Life and Recovery blocks protect time without consuming your learning capacity. Completing a block does not log practice minutes.</p>
      {block?.planner && <p className="hint">This block belongs to an arranged day. Saving a new day plan replaces it. Move the task’s due date in Tasks & notes to move it to another day.</p>}
    </fieldset></form>
  </section>;
}

export function WeeklyReview({ state: s, busy, date, change }: Props) {
  const anchor = monday(date), days = range(shift(anchor, 6), 7);
  const blocks = s.growth.blocks.filter(b => days.includes(b.date)), review = s.growth.reviews[anchor];
  const recorded = s.sessions.filter(x => days.includes(x.date)).reduce((n, x) => n + x.minutes, 0);
  const [notice, setNotice] = useState('');
  async function saveReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget);
    if (await change(d => { d.growth.reviews[anchor] = { wins: String(f.get('wins')), friction: String(f.get('friction')), next: String(f.get('next')), updated: new Date().toISOString() }; })) setNotice('Weekly review saved.');
  }
  return <div className="planner-review">
    <div className="section-head"><div><h2>Review the week you actually had</h2><p>{dateLabel(anchor)} – {dateLabel(days[6])}</p></div><Target size={22}/></div>
    <div className="planner-week-summary"><span><strong>{focusMinutes(blocks)}m</strong> planned focus</span><span><strong>{recorded}m</strong> recorded practice</span><span><strong>{blocks.filter(b => b.done).length}/{blocks.length}</strong> blocks complete</span><span><strong>{blocks.filter(b=>b.area==='Recovery').reduce((n,b)=>n+b.minutes,0)}m</strong> recovery protected</span></div>
    {notice && <p className="save-notice" role="status">{notice}</p>}
    <div className="two-columns"><section className="card"><h3>A short, honest reflection</h3>
      <form key={anchor} onSubmit={saveReview}><fieldset className="form-fields" disabled={busy}>
        {field('What worked? Name one concrete win.', <textarea name="wins" maxLength={2000} rows={3} defaultValue={review?.wins} placeholder="I opened QGIS twice, even during a busy week."/>)}
        {field('Where did friction show up?', <textarea name="friction" maxLength={2000} rows={3} defaultValue={review?.friction} placeholder="After badminton I was too tired for a long study block."/>)}
        {field('One adjustment for next week', <textarea name="next" maxLength={2000} rows={3} defaultValue={review?.next} placeholder="Move Python to a lighter evening."/>)}
        <button className="primary"><Check size={16}/> Save weekly review</button>
      </fieldset></form></section><section className="card"><h3>Energy and practice this week</h3>
      <div className="energy-table">{days.map(day => <div key={day}><span>{dateLabel(day)}</span><span>{s.life.checkins.find(c => c.date === day)?.energy ? 'Energy ' + s.life.checkins.find(c => c.date === day)!.energy + '/5' : 'No check-in'}</span><strong>{s.sessions.filter(x => x.date === day).reduce((n, x) => n + x.minutes, 0)}m</strong></div>)}</div>
      <p className="hint">Planned time and recorded practice are separate. Your energy ratings add context, without assuming what caused a good or difficult day.</p>
    </section></div>
  </div>;
}

// Kept for callers outside the unified workspace.
export const PlanReview = WeeklyReview;
