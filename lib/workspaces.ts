export type PlannerSection = 'schedule' | 'tasks' | 'review';
export const workspaces = [
  { id: 'today', label: 'Today', home: 'Today', description: 'Your next small steps', sections: [{ view: 'Today', label: 'Today' }] },
  { id: 'planner', label: 'Planner', home: 'Planner', description: 'Calendar, tasks & review', sections: [{ view: 'Planner', label: 'Schedule' }] },
  { id: 'growth', label: 'Learning & growth', home: 'Progress', description: 'Study, focus & career', sections: [
    { view: 'Progress', label: 'Progress' }, { view: 'Learning', label: 'Study & skills' }, { view: 'Focus', label: 'Focus' }, { view: 'CV & career', label: 'Career' },
  ] },
  { id: 'health', label: 'Health', home: 'Health', description: 'Habits, sleep, food & movement', sections: [
    { view: 'Health', label: 'Overview' }, { view: 'Habits', label: 'Habits' }, { view: 'Wellbeing', label: 'Sleep & wellbeing' }, { view: 'Movement', label: 'Movement' }, { view: 'Nutrition', label: 'Nutrition' },
  ] },
  { id: 'money', label: 'Money', home: 'Finance', description: 'Spending, budgets & savings', sections: [{ view: 'Finance', label: 'Money' }] },
] as const;

// Existing dashboard links and feature callbacks resolve into the shared workspace.
export function resolveDestination(view: string): { view: string; plannerSection?: PlannerSection } {
  if (view === 'Tasks & notes') return { view: 'Planner', plannerSection: 'tasks' };
  if (view === 'Weekly review') return { view: 'Planner', plannerSection: 'review' };
  if (['Calendar', 'Plan & review', 'Planner'].includes(view)) return { view: 'Planner', plannerSection: 'schedule' };
  return { view };
}
export function workspaceFor(view: string) {
  const resolved = resolveDestination(view).view;
  return workspaces.find(workspace => workspace.sections.some(section => section.view === resolved)) || workspaces[0];
}
export function destinationDate(view: string, selected: string, today: string, started = '') {
  if (resolveDestination(view).view === 'Planner') return selected;
  return selected > today ? today : selected < started ? started : selected;
}
