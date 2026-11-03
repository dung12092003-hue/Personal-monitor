import type {State} from './model';
import {dayKey, shift} from './model';

// These dates are fixed to the owner's restart request, including on later devices.
export const TRACKING_START = '2026-11-03';
export const TRACKING_CYCLE = `restart-${TRACKING_START}`;
const octoberCycle = 'restart-2026-10-31';

function splitRows<T extends {date: string}>(rows: T[]): [T[], T[]] {
  return [rows.filter(row => row.date < TRACKING_START), rows.filter(row => row.date >= TRACKING_START)];
}

function splitDates<T>(records: Record<string, T>): [Record<string, T>, Record<string, T>] {
  const entries = Object.entries(records);
  return [Object.fromEntries(entries.filter(([day]) => day < TRACKING_START)),
          Object.fromEntries(entries.filter(([day]) => day >= TRACKING_START))];
}

export function beginRequestedCycle(state: State): State {
  // Only the published October restart needs correcting. Later cycles must stay intact.
  if (state.trackingCycle && state.trackingCycle.id !== octoberCycle) return state;
  const next = structuredClone(state);
  const previous = next.trackingCycle;
  const [sessions, activeSessions] = splitRows(next.sessions);
  const [checks, activeChecks] = splitRows(next.checks);
  const [workouts, activeWorkouts] = splitRows(next.workouts);
  const [meals, activeMeals] = splitRows(next.meals);
  const [checkins, activeCheckins] = splitRows(next.life.checkins);
  const [weights, activeWeights] = splitRows(next.life.weights);
  const [gratitude, activeGratitude] = splitRows(next.life.gratitude);
  const [meditations, activeMeditations] = splitRows(next.life.meditations);
  const [sleepNights, activeNights] = splitRows(next.sleep.nights);
  const [days, activeDays] = splitDates(next.growth.days);
  const [blocks, activeBlocks] = splitRows(next.growth.blocks);
  const [focus, activeFocus] = splitRows(next.growth.focus);
  // Reviews are keyed by the week's Monday. A review written after the restart stays active.
  const reviews: State['growth']['reviews'] = {}, activeReviews: State['growth']['reviews'] = {};
  for (const [week, review] of Object.entries(next.growth.reviews)) {
    const target = dayKey(new Date(review.updated), state.settings.timezone) < TRACKING_START ? reviews : activeReviews;
    target[week] = review;
  }
  next.trackingCycle = {id: TRACKING_CYCLE, date: TRACKING_START, ...(previous && {previous}), archive: {
    started: next.started, study: next.study, sessions, checks, workouts, meals, milestones: next.milestones,
    growth: {days, blocks, reviews, focus}, life: {checkins, weights, gratitude, meditations}, sleepNights,
  }};
  next.started = TRACKING_START;
  // On an already-used October cycle, keep work with an actual date in the corrected cycle.
  const logs = Object.fromEntries(Object.entries(previous ? next.study.logs : {}).filter(([, log]) => log.date >= TRACKING_START));
  const cards = Object.fromEntries(Object.entries(previous ? next.study.cards : {}).filter(([, card]) => card.last >= TRACKING_START));
  const checksForLoggedDays = Object.fromEntries(Object.entries(next.study.checks).filter(([key]) => {
    const day = key.slice(0, key.lastIndexOf('-'));
    return Object.hasOwn(logs, day);
  }));
  next.study = {...next.study, starts: {finnish: shift(TRACKING_START, -7), gis: TRACKING_START},
    firstWeeks: {finnish: 2, gis: 1}, checks: checksForLoggedDays, logs, projects: {}, cards, reviews: {}};
  next.sessions = activeSessions.map(({studyKey, ...session}) => {
    if (previous && studyKey && Object.hasOwn(logs, studyKey) && session.id === `study:${previous.date}:${studyKey}`) {
      return {...session, id: `study:${TRACKING_START}:${studyKey}`, studyKey};
    }
    return session;
  });
  next.sleep.nights = activeNights;
  next.checks = activeChecks;
  next.workouts = activeWorkouts;
  next.meals = activeMeals;
  next.growth = {days: activeDays, blocks: activeBlocks, reviews: activeReviews, focus: activeFocus};
  next.milestones = next.milestones.map(m => ({...m, done: false}));
  Object.assign(next.life, {checkins: activeCheckins, weights: activeWeights, gratitude: activeGratitude, meditations: activeMeditations});
  return next;
}
