'use client';

import {GardenSpotlight} from '../components/ui/garden-spotlight';
import NumberFlow from '@number-flow/react';
import {DotPattern} from '../components/ui/dot-pattern';
import {Button} from '../components/ui/button';
import {Hint} from '../components/workspace-tools';
import { useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, CircleCheck, Clock3, Leaf, Plus, Target } from 'lucide-react';
import { planned, range, rate, type State } from '../lib/model';

interface TodayDashboardProps {
  state: State;
  date: string;
  today: string;
  busy: boolean;
  change: (fn: (draft: State) => void) => Promise<boolean>;
  onNavigate: (view: string) => void;
  onLogPractice: () => void;
}

const formatMinutes = (minutes: number) => minutes >= 60
  ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`
  : `${minutes}m`;
const dayLabel = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });

export default function TodayDashboard({ state, date, today, busy, change, onNavigate, onLogPractice }: TodayDashboardProps) {
  const [announcement, setAnnouncement] = useState('');
  const changing = useRef(false);
  const days = range(date, 7).filter(day => day >= state.started);
  const sessions = state.sessions.filter(session => days.includes(session.date));
  const minutes = sessions.reduce((total, session) => total + session.minutes, 0);
  const consistency = rate(state, days);
  const milestones = state.milestones.filter(milestone => milestone.done).length;
  const habits = state.habits.filter(habit => planned(habit, date));
  const completedHabits = habits.filter(habit => state.checks.some(check => check.habit === habit.id && check.date === date)).length;
  const dailyMinutes = days.map(day => ({ day, minutes: sessions.filter(session => session.date === day).reduce((total, session) => total + session.minutes, 0) }));
  const maximum = Math.max(1, ...dailyMinutes.map(day => day.minutes));
  const activeDays = dailyMinutes.filter(day => day.minutes > 0).length;
  const priorities = { high: 0, medium: 1, low: 2 };
  const tasks = state.life.tasks.filter(task => task.due === date).sort((a, b) => Number(a.done) - Number(b.done) || priorities[a.priority] - priorities[b.priority]);
  const recentSessions = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);

  async function update(fn: (draft: State) => void, message: string) {
    if (busy || changing.current) return;
    changing.current = true;
    try {
      if (await change(fn)) setAnnouncement(message);
    } finally {
      changing.current = false;
    }
  }

  return <div className="today-dashboard">
    <span className="td-sr-only" role="status" aria-live="polite">{announcement}</span>
    <section className="td-intention" aria-labelledby="td-intention-title">
      <GardenSpotlight/><div className="studio-dots"><DotPattern width={22} height={22}/></div><div className="studio-garden" aria-hidden="true"><div className="garden-orbit"/><Leaf size={100} strokeWidth={.7}/><span>GROW AT YOUR OWN PACE</span></div>
      <div className="td-intention-copy">
        <span className="td-kicker">ONE SMALL STEP</span>
        <h2 id="td-intention-title">Small steps.
A life that feels like you.</h2>
        <p>{date === today ? 'Start where you are. One meaningful action is enough to begin.' : `You’re looking back at ${date}. Your records stay yours to update.`}</p>
      </div>
      <Button className="td-primary" disabled={busy} onClick={onLogPractice}><Plus size={17} aria-hidden="true" /> Log practice</Button>
    </section>

    <div className="td-period"><span>Your last {days.length} {days.length === 1 ? 'day' : 'days'}</span><span>Ending {date}</span></div>
    <div className="td-metrics">
      <button className="td-metric" onClick={() => onNavigate('Learning')}>
        <span className="td-metric-label"><Clock3 size={16} aria-hidden="true" /> Learning time <ArrowRight size={14} aria-hidden="true" /></span>
        <strong><NumberFlow value={minutes}/><small> min</small></strong><span>{sessions.length} recorded {sessions.length === 1 ? 'session' : 'sessions'}</span>
      </button>
      <button className="td-metric" onClick={() => onNavigate('Habits')}>
        <span className="td-metric-label"><CircleCheck size={16} aria-hidden="true" /> Habit consistency <ArrowRight size={14} aria-hidden="true" /></span>
        <strong>{consistency.pct === null ? '—' : <NumberFlow value={consistency.pct} suffix="%"/>}</strong><span>{consistency.due ? `${consistency.done} of ${consistency.due} scheduled actions` : 'No habits scheduled in this period'}</span>
      </button>
      <button className="td-metric" onClick={() => onNavigate('Progress')}>
        <span className="td-metric-label"><Target size={16} aria-hidden="true" /> Skills demonstrated <ArrowRight size={14} aria-hidden="true" /></span>
        <strong><NumberFlow value={milestones}/><small> / {state.milestones.length}</small></strong><span>Milestones · current status</span>
      </button>
    </div>

    <div className="td-grid">
      <section className="td-panel" aria-labelledby="td-habits-title">
        <div className="td-panel-head"><div><h2 id="td-habits-title">{date === today ? 'Today’s small wins' : 'Small wins for this day'}</h2><p>{habits.length ? `${completedHabits} of ${habits.length} habits complete` : 'A little space for your next good habit.'}</p></div><Leaf size={19} aria-hidden="true" /></div>
        {habits.length ? <ul className="td-checklist">{habits.slice(0, 3).map(habit => {
          const checked = state.checks.some(check => check.habit === habit.id && check.date === date);
          return <li key={habit.id}><button className={`td-check-row ${checked ? 'td-done' : ''}`} aria-pressed={checked} aria-label={`${checked ? 'Undo' : 'Complete'} ${habit.name}`} disabled={busy} onClick={() => update(draft => {
            const index = draft.checks.findIndex(check => check.habit === habit.id && check.date === date);
            if (index >= 0) draft.checks.splice(index, 1);
            else draft.checks.push({ habit: habit.id, date });
          }, `${habit.name} ${checked ? 'marked incomplete' : 'completed'}.`)}><span className="td-checkbox">{checked && <Check size={15} aria-hidden="true" />}</span><span><strong>{habit.name}</strong><small>{habit.tiny || habit.cue}</small></span></button></li>;
        })}</ul> : <div className="td-empty"><Leaf size={24} aria-hidden="true" /><p>No habits scheduled for this day.</p><span>Rest counts, too. Add a small routine when you’re ready.</span></div>}
        <button className="td-text-button" onClick={() => onNavigate('Habits')}>{habits.length > 3 ? `View all ${habits.length} habits` : 'Manage habits'} <ArrowRight size={15} aria-hidden="true" /></button>
      </section>

      <section className="td-panel" aria-labelledby="td-rhythm-title">
        <div className="td-panel-head"><div><h2 id="td-rhythm-title">Your practice rhythm</h2><p>{activeDays ? `You made time to learn on ${activeDays} of ${days.length} days.` : 'Your first session starts the story.'}</p></div><Hint label="Only recorded practice is counted here."><button className="icon-button" aria-label="About your practice rhythm"><BookOpen size={19}/></button></Hint></div>
        <div className="td-chart" role="list" aria-label="Daily recorded learning minutes">
          {dailyMinutes.map(item => <div key={item.day} className={`td-chart-day ${item.day === date ? 'td-selected-day' : ''}`} role="listitem" aria-label={`${item.day}: ${item.minutes} minutes`}>
            <span className="td-chart-value" aria-hidden="true">{item.minutes ? `${item.minutes}m` : '—'}</span>
            <div className="td-chart-track" aria-hidden="true"><span style={{ height: `${item.minutes / maximum * 100}%` }} /></div>
            <span aria-hidden="true">{dayLabel(item.day)}</span>
          </div>)}
        </div>
        <button className="td-text-button" onClick={() => onNavigate('Progress')}>Explore your progress <ArrowRight size={15} aria-hidden="true" /></button>
      </section>

      <section className="td-panel" aria-labelledby="td-tasks-title">
        <div className="td-panel-head"><div><h2 id="td-tasks-title">Keep it manageable</h2><p>{tasks.length ? `Tasks dated ${date} · current completion` : 'Choose a few things that matter.'}</p></div><Target size={19} aria-hidden="true" /></div>
        {tasks.length ? <ul className="td-checklist">{tasks.slice(0, 3).map(task => <li key={task.id}><button className={`td-check-row ${task.done ? 'td-done' : ''}`} aria-pressed={task.done} aria-label={`${task.done ? 'Undo' : 'Complete'} task: ${task.title}`} disabled={busy} onClick={() => update(draft => {
          const match = draft.life.tasks.find(item => item.id === task.id);
          if (match) match.done = !match.done;
        }, `${task.title} ${task.done ? 'marked incomplete' : 'completed'}.`)}><span className="td-checkbox">{task.done && <Check size={15} aria-hidden="true" />}</span><span><strong>{task.title}</strong><small>{task.done ? 'Complete' : `${task.priority.charAt(0).toUpperCase()}${task.priority.slice(1)} priority`}</small></span></button></li>)}</ul> : <div className="td-empty"><Target size={24} aria-hidden="true" /><p>No tasks dated for this day.</p><span>Pick one useful next step, or leave some breathing room.</span></div>}
        <button className="td-text-button" onClick={() => onNavigate('Tasks & notes')}>{tasks.length > 3 ? `View all ${tasks.length} tasks` : 'Open tasks & notes'} <ArrowRight size={15} aria-hidden="true" /></button>
      </section>

      <section className="td-panel" aria-labelledby="td-recent-title">
        <div className="td-panel-head"><div><h2 id="td-recent-title">Evidence of your effort</h2><p>Recent practice in this period</p></div><Clock3 size={19} aria-hidden="true" /></div>
        {recentSessions.length ? <ul className="td-recent">{recentSessions.map(session => <li key={session.id}><span className="td-session-icon"><BookOpen size={16} aria-hidden="true" /></span><div><strong>{session.area}</strong><span>{session.note || 'Practice session'}</span><small>{session.date}</small></div><b>{formatMinutes(session.minutes)}</b></li>)}</ul> : <div className="td-empty"><BookOpen size={24} aria-hidden="true" /><p>No practice recorded in this period.</p><span>Even five focused minutes are worth keeping.</span></div>}
        <button className="td-text-button" onClick={() => onNavigate('Learning')}>Open your learning space <ArrowRight size={15} aria-hidden="true" /></button>
      </section>
    </div>
    {state.life.timer && <button className="td-running-focus" onClick={() => onNavigate('Focus')}><span className="td-live-dot" /> Focus session in progress <strong>{state.life.timer.area}</strong><ArrowRight size={16} aria-hidden="true" /></button>}
  </div>;
}
