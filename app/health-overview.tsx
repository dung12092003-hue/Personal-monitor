'use client';

import {useRef, useState} from 'react';
import {ArrowRight, Check, Dumbbell, Heart, Leaf, Moon, Utensils} from 'lucide-react';
import {planned, type State} from '../lib/model';
import {sleepDuration} from '../lib/sleep';
import styles from './health-overview.module.css';

type Props = {
  state: State;
  date: string;
  busy: boolean;
  change: (fn: (draft: State) => void) => Promise<boolean>;
  onNavigate: (view: string) => void;
};

export default function HealthOverview({state, date, busy, change, onNavigate}: Props) {
  const [notice, setNotice] = useState('');
  const saving = useRef(false);
  const habits = state.habits.filter(habit => planned(habit, date));
  const completed = habits.filter(habit => state.checks.some(check => check.habit === habit.id && check.date === date)).length;
  const night = state.sleep.nights.find(row => row.date === date);
  const workouts = state.workouts.filter(row => row.date === date);
  const movement = workouts.reduce((minutes, workout) => minutes + workout.minutes, 0);
  const meditation = state.life.meditations.filter(row => row.date === date);
  const quietMinutes = meditation.reduce((minutes, session) => minutes + session.minutes, 0);
  const gratitude = state.life.gratitude.find(row => row.date === date);
  const mealPlan = state.nutrition.plans.find(plan => plan.id === state.nutrition.selected) || state.nutrition.plans[0];
  const food = state.meals.filter(row => row.date === date);
  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long', timeZone:'UTC'});

  async function toggleHabit(id: string, name: string, checked: boolean) {
    if (busy || saving.current) return;
    saving.current = true;
    try {
      const saved = await change(draft => {
        const index = draft.checks.findIndex(check => check.habit === id && check.date === date);
        if (index >= 0) draft.checks.splice(index, 1);
        else draft.checks.push({habit:id, date});
      });
      if (saved) setNotice(`${name} ${checked ? 'marked incomplete' : 'completed'}.`);
    } finally {
      saving.current = false;
    }
  }

  return <div className={styles.workspace}>
    <div className={styles.intro}><div><h2>One place to care for yourself.</h2><p>{label} · Your routines, recovery and movement together.</p></div><Heart size={23} aria-hidden="true"/></div>
    <span className={styles.srOnly} role="status" aria-live="polite">{notice}</span>
    <section className={`card ${styles.daily}`} aria-labelledby="health-daily-title">
      <div className={styles.sectionHeading}><h3 id="health-daily-title">Your daily rhythm</h3><p>Recorded activity for {date}</p></div>
      <div className={styles.rhythm}>
        <button className={styles.record} onClick={()=>onNavigate('Wellbeing')}>
          <Moon size={19} aria-hidden="true"/><span><strong>Sleep & recovery</strong><small>{night ? `Night ending ${date}${night.rested !== null ? ` · Rested ${night.rested}/5` : ''}` : 'No sleep entry for this wake-up date'}</small></span><b>{night ? sleepDuration(night.total) : 'Not recorded'}</b><ArrowRight size={16} aria-hidden="true"/>
        </button>
        <button className={styles.record} onClick={()=>onNavigate('Movement')}>
          <Dumbbell size={19} aria-hidden="true"/><span><strong>Movement</strong><small>{workouts.length ? workouts.map(workout=>workout.type).join(' · ') : 'Leave room for both activity and rest'}</small></span><b>{workouts.length ? `${movement} min` : 'No sessions logged'}</b><ArrowRight size={16} aria-hidden="true"/>
        </button>
        <button className={styles.record} onClick={()=>onNavigate('Wellbeing')}>
          <Heart size={19} aria-hidden="true"/><span><strong>A moment for yourself</strong><small>{gratitude ? 'Gratitude recorded' : 'Gratitude & meditation'}</small></span><b>{meditation.length ? `${quietMinutes} min meditation` : gratitude ? 'Reflection saved' : 'No entries yet'}</b><ArrowRight size={16} aria-hidden="true"/>
        </button>
      </div>
    </section>

    <div className={styles.columns}>
      <section className={`card ${styles.routines}`} aria-labelledby="health-habits-title">
        <div className={styles.sectionHeading}><div><h3 id="health-habits-title">Keep your small promises</h3><p>{habits.length ? `${completed} of ${habits.length} scheduled habits complete` : 'No habits scheduled for this day'}</p></div><Leaf size={19} aria-hidden="true"/></div>
        {habits.length ? <ul className={styles.habits}>{habits.slice(0,4).map(habit=>{
          const checked = state.checks.some(check=>check.habit===habit.id && check.date===date);
          return <li key={habit.id}><button disabled={busy} className={styles.habit} aria-pressed={checked} aria-label={`${checked?'Undo':'Complete'} ${habit.name}`} onClick={()=>toggleHabit(habit.id,habit.name,checked)}><span className={styles.checkbox}>{checked&&<Check size={15} aria-hidden="true"/>}</span><span><strong>{habit.name}</strong><small>{habit.tiny || habit.cue}</small></span></button></li>;
        })}</ul> : <p className={styles.empty}>Choose a tiny routine that fits your life. A day without a scheduled habit has no completion score.</p>}
        <button className={styles.link} onClick={()=>onNavigate('Habits')}>{habits.length>4?`All ${habits.length} habits & routines`:'Manage habits & routines'}<ArrowRight size={16} aria-hidden="true"/></button>
      </section>
      <section className={`card ${styles.meals}`} aria-labelledby="health-meals-title">
        <div className={styles.sectionHeading}><div><h3 id="health-meals-title">Make meals easier</h3><p>Your current preparation plan</p></div><Utensils size={19} aria-hidden="true"/></div>
        {mealPlan ? <><strong className={styles.planName}>{mealPlan.title}</strong><p className={styles.planDetail}>{mealPlan.meals.length} {mealPlan.meals.length===1?'meal':'meals'} to prepare · a plan, not a record of what you ate</p><ul className={styles.mealList}>{mealPlan.meals.slice(0,3).map(meal=><li key={meal.id}><strong>{meal.name}</strong><span>{meal.time||'Any time'}</span></li>)}</ul>{mealPlan.meals.length>3&&<small className={styles.more}>{mealPlan.meals.length-3} more meals in this plan</small>}</> : <p className={styles.empty}>Keep your meal ideas, ingredients and preparation notes together.</p>}
        {food.length>0 && <p className={styles.foodHistory}>{food.length} food {food.length===1?'entry':'entries'} recorded on {date}: {food.reduce((total,meal)=>total+meal.calories,0)} kcal · {Math.round(food.reduce((total,meal)=>total+meal.protein,0)*10)/10} g protein.</p>}
        <button className={styles.link} onClick={()=>onNavigate('Nutrition')}>Open meal plans<ArrowRight size={16} aria-hidden="true"/></button>
      </section>
    </div>
  </div>;
}
