'use client';
import { createId } from '../lib/id';
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BatteryMedium, CalendarRange, Check, Leaf, Plus, Target, Trash2 } from 'lucide-react';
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

export function PlanReview({ state: s, busy, date, change }: Props) {
  const [anchor, setAnchor] = useState(monday(date)), [picked, setPicked] = useState(date), [tab, setTab] = useState('Plan');
  const [editing, setEditing] = useState<string | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const days = range(shift(anchor, 6), 7), blocks = s.growth.blocks.filter(b => days.includes(b.date));
  const block = s.growth.blocks.find(b => b.id === editing), review = s.growth.reviews[anchor];
  const recorded = s.sessions.filter(x => days.includes(x.date)).reduce((n, x) => n + x.minutes, 0);
  function move(direction: number) { const next = shift(anchor, direction * 7); setAnchor(next); setPicked(next); setEditing(null); setNotice(''); }
  async function saveBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget, f = new FormData(form), start = String(f.get('start')).split(':').map(Number);
    const parsed = blockSchema.safeParse({ id: editing || createId(), date: String(f.get('date')), title: String(f.get('title')).trim(),
      start: start[0] * 60 + start[1], minutes: Number(f.get('minutes')), area: String(f.get('area')), done: block?.done || false, planner:block?.planner });
    setError(''); setNotice('');
    if (!parsed.success) { setError('Check the block details. A block must end before midnight.'); return; }
    if (block?.planner && parsed.data.date !== block.date) { setError('Move a planned chore by changing its due date in Tasks & notes, then preview and save that day in Calendar.'); return; }
    if (overlaps(parsed.data, s.growth.blocks)) { setError('This overlaps another block. Choose a different time or edit that block first.'); return; }
    const ok = await change(d => { d.growth.blocks = d.growth.blocks.filter(b => b.id !== parsed.data.id); d.growth.blocks.push(parsed.data); });
    if (ok) { setEditing(null); form.reset(); setPicked(parsed.data.date); setAnchor(monday(parsed.data.date)); setNotice('Block saved. Completing it will not automatically add practice minutes.'); }
  }
  async function saveReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget);
    if (await change(d => { d.growth.reviews[anchor] = { wins: String(f.get('wins')), friction: String(f.get('friction')), next: String(f.get('next')), updated: new Date().toISOString() }; })) setNotice('Weekly review saved.');
  }
  return <><div className="view-toolbar"><div className="tabs">{['Plan', 'Review'].map(t => <button key={t} className={tab === t ? 'selected' : ''} onClick={() => { setTab(t); setNotice(''); }}>{t}</button>)}</div>
    <div className="week-navigation"><button className="icon-button" aria-label="Previous week" onClick={() => move(-1)}><ArrowLeft size={18}/></button><strong>{dateLabel(anchor)} – {dateLabel(days[6])}</strong><button className="icon-button" aria-label="Next week" onClick={() => move(1)}><ArrowRight size={18}/></button></div></div>
    <div className="stats-grid planner-stats"><section className="card stat"><span className="stat-label">Planned focus</span><strong>{focusMinutes(blocks)}<span> min</span></strong><small>Learning blocks, including completed blocks</small></section>
      <section className="card stat"><span className="stat-label">Recorded practice</span><strong>{recorded}<span> min</span></strong><small>Actual practice logs for this calendar week</small></section>
      <section className="card stat"><span className="stat-label">Recovery protected</span><strong>{blocks.filter(b => b.area === 'Recovery').reduce((n, b) => n + b.minutes, 0)}<span> min</span></strong><small>Time you deliberately left for rest</small></section></div>
    {notice && <p className="save-notice" role="status">{notice}</p>}
    {tab === 'Plan' ? <><section className="card"><div className="section-head"><div><h2>Make room before adding more.</h2><p>Place classes and commitments first. Add a few realistic focus blocks and protect your recovery.</p></div><CalendarRange size={24}/></div>
      <div className="planner-week">{days.map(day => { const rows = blocks.filter(b => b.date === day).sort((a, b) => a.start - b.start); const c = dayCapacity(s, day); return <section key={day} className={day === picked ? 'picked' : ''}>
        <button className="planner-day" onClick={() => { setPicked(day); setEditing(null); }}><strong>{dateLabel(day)}</strong><small>{c.plan ? c.planned + '/' + c.plan.capacity + 'm focus' : 'No focus budget set'}</small></button>
        {rows.map(b => <button className={'plan-block area-' + b.area.split(' ')[0].toLowerCase()} key={b.id} onClick={() => { setEditing(b.id); setPicked(day); }}><small>{clockTime(b.start)}–{clockTime(b.start + b.minutes)}</small><strong>{b.done ? '✓ ' : ''}{b.title}</strong><span>{b.area}</span></button>)}
        {!rows.length && <p className="planner-empty">Room to breathe</p>}</section>; })}</div></section>
      <div className="two-columns"><section className="card"><h2>{editing ? 'Adjust this block' : 'Protect a little time'}</h2>
        <form key={editing || picked} onSubmit={saveBlock}><fieldset className="form-fields" disabled={busy}>
          {field('A specific action', <input name="title" required maxLength={300} defaultValue={block?.title} placeholder="Build and explain one QGIS buffer"/>)}
          <div className="form-grid">{field('Date', <input name="date" type="date" required readOnly={Boolean(block?.planner)} defaultValue={block?.date || picked}/>)}{field('Area', <select name="area" defaultValue={block?.area || 'Finnish'}>{[...learningAreas(s),'Life','Recovery'].map(a => <option key={a}>{a}</option>)}</select>)}</div>
          <div className="form-grid">{field('Start time', <input name="start" type="time" required defaultValue={block ? clockTime(block.start) : '18:00'}/>)}{field('Minutes', <input name="minutes" type="number" required min={1} max={720} defaultValue={block?.minutes || 25}/>)}</div>
          {error && <p className="error" role="alert">{error}</p>}<button className="primary"><Plus size={16}/>{editing ? 'Save block' : 'Add block'}</button>
          {editing && <div className="button-row"><button type="button" className="secondary" onClick={async () => { if (await change(d => { const row = d.growth.blocks.find(b => b.id === editing); if (row) row.done = !row.done; })) setEditing(null); }}>{block?.done ? 'Reopen block' : 'Mark block done'}</button>
            <button type="button" className="danger-text" onClick={async () => { if (confirm('Delete this planned block?') && await change(d => { d.growth.blocks = d.growth.blocks.filter(b => b.id !== editing); })) setEditing(null); }}><Trash2 size={16}/> Delete</button><button type="button" className="text-link" onClick={() => setEditing(null)}>Cancel edit</button></div>}
          <p className="hint">Use Life for classes, meals, training or relationship time. Those blocks do not consume your learning capacity. Log actual practice separately or use the focus timer. Blocks created by the day planner are replaced when you save a new day plan.</p>
          {block?.planner && <p className="hint">To move a chore to another day, change its due date in Tasks & notes, then preview and save that day in Calendar.</p>}
        </fieldset></form></section><CapacityCard key={picked} state={s} busy={busy} date={picked} change={change}/></div></> : <div className="two-columns"><section className="card"><div className="section-head"><h2>A short, honest review.</h2><Target size={22}/></div>
      <form key={anchor} onSubmit={saveReview}><fieldset className="form-fields" disabled={busy}>
        {field('What worked? Name one concrete win.', <textarea name="wins" maxLength={2000} rows={3} defaultValue={review?.wins} placeholder="I opened QGIS twice, even during a busy week."/>)}
        {field('Where did friction show up?', <textarea name="friction" maxLength={2000} rows={3} defaultValue={review?.friction} placeholder="After badminton I was too tired for a long study block."/>)}
        {field('One adjustment for next week', <textarea name="next" maxLength={2000} rows={3} defaultValue={review?.next} placeholder="Move Python to a lighter evening; keep Finnish to 10 minutes on sports days."/>)}
        <button className="primary"><Check size={16}/> Save weekly review</button>
      </fieldset></form></section><section className="card"><h2>Evidence over a perfect score.</h2><div className="minimum-win"><Leaf size={20}/><p>Before opening your notes, try explaining one thing you learned. Then check your explanation and keep a small example in your learning evidence.</p></div>
        <h3>Energy and practice this week</h3><div className="energy-table">{days.map(day => <div key={day}><span>{dateLabel(day)}</span><span>{s.life.checkins.find(c => c.date === day)?.energy ? 'Energy ' + s.life.checkins.find(c => c.date === day)!.energy + '/5' : 'No check-in'}</span><strong>{s.sessions.filter(x => x.date === day).reduce((n, x) => n + x.minutes, 0)}m</strong></div>)}</div>
        <p className="hint">Energy is your own rating. These records help reflection; they do not establish why a good or difficult day happened.</p>
        <p className="card-note">{blocks.filter(b => b.done).length} of {blocks.length} planned blocks marked done. This is separate from actual practice time and habit consistency.</p>
      </section></div>}
  </>;
}


