'use client';

import { useState } from 'react';
import { ArrowUpRight, BookOpen, ChevronRight, Download, Leaf, Target, Timer } from 'lucide-react';
import { range, rate, shift, type State } from '../lib/model';
import { learningAreas } from '../lib/learning';
import { downloadBackup } from '../lib/backups';
import BackupPanel from './backup-panel';
import TrackingHistory from './tracking-history';
import { PlanSummary } from './study-plans';
import styles from './progress-dashboard.module.css';

type Props = {
  state: State;
  date: string;
  busy: boolean;
  restore: (candidate: State) => Promise<boolean>;
  onSession: (id: string, area: string) => void;
  onPlans: () => void;
};
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const shortDate = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

export default function ProgressDashboard({ state, date, busy, restore, onSession, onPlans }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const start = state.trackingCycle && state.trackingCycle.date > state.started ? state.trackingCycle.date : state.started;
  const week = range(date, 7).filter(day => day >= start);
  const previous = range(shift(date, -7), 7).filter(day => day >= start);
  const currentSessions = state.sessions.filter(session => week.includes(session.date));
  const minutes = total(currentSessions.map(session => session.minutes));
  const previousMinutes = total(state.sessions.filter(session => previous.includes(session.date)).map(session => session.minutes));
  const consistency = rate(state, week), previousConsistency = rate(state, previous);
  const milestones = state.milestones.filter(milestone => milestone.done).length;
  const history = state.sessions.filter(session => session.date <= date).sort((a, b) => b.date.localeCompare(a.date));
  const days = range(date, 28).filter(day => day >= start);
  const selectedDay = picked && days.includes(picked) ? picked : date;
  const selectedRate = rate(state, [selectedDay]);
  const completePeriods = week.length === 7 && previous.length === 7;
  const practiceChange = completePeriods && previousMinutes > 0 ? Math.round((minutes - previousMinutes) / previousMinutes * 100) : null;
  const consistencyChange = completePeriods && consistency.pct !== null && previousConsistency.pct !== null ? consistency.pct - previousConsistency.pct : null;
  const period = `${shortDate(week[0] || date)} – ${shortDate(date)}`;

  return <div className={styles.dashboard}>
    <div className={styles.heading}>
      <div><span className="eyebrow">YOUR GROWTH, AT A GLANCE</span><h2>Small steps add up.</h2><p>{period} · {week.length === 7 ? 'Last 7 days' : `${week.length} days in this tracking cycle`}</p></div>
      <button className="secondary" onClick={() => downloadBackup(state)}><Download size={16}/> Export data</button>
    </div>

    <div className={styles.metrics}>
      <section className={`card ${styles.metric}`}><span><Timer size={16}/> Practice recorded</span><strong>{minutes}<small> min</small></strong><p>{practiceChange !== null ? `${signed(practiceChange)}% vs previous 7 days` : previousMinutes === 0 ? 'Building your first practice baseline' : 'A full comparison will follow two complete weeks'}</p></section>
      <section className={`card ${styles.metric}`}><span><Leaf size={16}/> Habit consistency</span><strong>{consistency.pct === null ? '—' : `${consistency.pct}%`}</strong><p>{consistency.due ? `${consistency.done} of ${consistency.due} scheduled actions${consistencyChange !== null ? ` · ${signed(consistencyChange)} pp` : ''}` : 'No habits scheduled in this period'}</p></section>
      <section className={`card ${styles.metric}`}><span><Target size={16}/> Skills demonstrated</span><strong>{milestones}<small> / {state.milestones.length}</small></strong><p>Current milestones · independent of date</p></section>
    </div>

    <div className={styles.columns}>
      <section className={`card ${styles.panel}`}>
        <div className={styles.sectionHeading}><div><h2>Your learning rhythm</h2><p>Practice against your weekly targets</p></div><BookOpen size={19}/></div>
        <div className={styles.targets}>{learningAreas(state).map(area => {
          const amount = total(currentSessions.filter(session => session.area === area).map(session => session.minutes));
          const target = state.settings.weekly[area];
          const percent = target > 0 ? Math.round(amount / target * 100) : 0;
          return <div className={styles.target} key={area}><div><strong>{area}</strong><span>{amount} / {target} min</span></div><div className={styles.track} role="progressbar" aria-label={`${area} weekly practice target`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)} aria-valuetext={`${amount} of ${target} minutes, ${percent}%`}><span style={{ width: `${Math.min(100, percent)}%` }}/></div></div>;
        })}</div>
        <button className={`text-link ${styles.link}`} onClick={onPlans}>Open your learning plans <ArrowUpRight size={15}/></button>
      </section>

      <section className={`card ${styles.panel}`}>
        <div className={styles.sectionHeading}><div><h2>Showing up over time</h2><p>{shortDate(days[0] || date)} – {shortDate(date)} · scheduled habits</p></div><Leaf size={19}/></div>
        <div className={styles.heatmap} aria-label="Daily habit completion">{days.map(day => {
          const result = rate(state, [day]);
          const level = result.pct === null ? 'none' : result.pct === 100 ? 'full' : result.done ? 'some' : 'zero';
          return <button key={day} className={`${styles.day} ${styles[level]}`} aria-pressed={selectedDay === day} onClick={() => setPicked(day)} title={`${day}: ${result.done}/${result.due} scheduled actions`} aria-label={`${day}: ${result.due ? `${result.done} of ${result.due} scheduled actions completed` : 'no scheduled habits'}`}><span>{Number(day.slice(-2))}</span><small>{result.pct === null ? '—' : `${result.pct}%`}</small></button>;
        })}</div>
        <p className={styles.dayDetail} role="status">{shortDate(selectedDay)} · {selectedRate.due ? `${selectedRate.done} of ${selectedRate.due} habits completed` : 'No scheduled habits'}</p>
        <div className={styles.legend}><span><i className={styles.zero}/> Not completed</span><span><i className={styles.some}/> Some</span><span><i className={styles.full}/> All</span><span>— Not scheduled</span></div>
      </section>
    </div>

    <div className={styles.detailsList}>
      <details className={`card ${styles.disclosure}`}><summary><span>Practice history</span><small>{history.length} recorded sessions</small></summary><div className={styles.disclosureBody}>{history.length ? <><p className="hint">Most recent 50 sessions through {date}. Select a session to edit it.</p><div className={styles.sessions}>{history.slice(0, 50).map(session => <button key={session.id} className={styles.session} onClick={() => onSession(session.id, session.area)}><span><strong>{session.area}</strong><small>{shortDate(session.date)} · {session.note || 'Practice session'}</small></span><b>{session.minutes}m</b><ChevronRight size={16}/></button>)}</div></> : <p className="hint">Your first recorded practice session will appear here.</p>}</div></details>
      <details className={`card ${styles.disclosure}`}><summary><span>Study plan progress</span><small>Finnish & GIS</small></summary><div className={styles.disclosureBody}><PlanSummary state={state} onOpen={onPlans}/></div></details>
      <details className={`card ${styles.disclosure}`}><summary><span>How progress is measured</span><small>Periods & calculations</small></summary><div className={styles.disclosureBody}>
        <p><strong>Practice:</strong> actual recorded minutes from {week[0] || date} through {date}. {previous.length > 0 ? `The preceding period is ${previous[0]} through ${previous.at(-1)} (${previousMinutes} minutes).` : 'There is no preceding period in this tracking cycle yet.'} Percentage change appears only for two complete seven-day periods and a nonzero previous total.</p>
        <p><strong>Consistency:</strong> completed actions divided by scheduled actions. Only active habits on or after their creation date count. Unlogged scheduled actions count as incomplete. A change is measured in percentage points (pp); a day without scheduled habits is shown as “—”.</p>
        <p><strong>Targets:</strong> weekly practice targets are shown against this period’s logs. Bars stop at 100%, while recorded totals retain every minute. A partial first week still shows the full weekly target.</p>
        <p><strong>Skills:</strong> current self-assessed milestones across your learning topics. These are independent of the selected date and are not a proficiency score.</p>
      </div></details>
      {state.trackingCycle && <TrackingHistory state={state}/>}
      <details className={`card ${styles.disclosure}`}><summary><span>Backup & restore</span><small>Manage your data</small></summary><div className={styles.disclosureBody}><BackupPanel state={state} busy={busy} restore={restore}/></div></details>
    </div>
  </div>;
}
