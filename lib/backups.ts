import { stateSchema, type State } from './model';
export function readBackup(value: unknown): State {
  const wrapper = value as { format?: string; version?: number; state?: unknown } | null;
  if (wrapper?.format && (wrapper.format !== 'dung-life-os' || wrapper.version !== 1)) throw new Error('This backup format is not supported.');
  const parsed = stateSchema.strict().safeParse(wrapper?.format ? wrapper.state : value);
  if (!parsed.success) throw new Error('This file is not a valid Life OS backup. Your current data has not changed.');
  const state = parsed.data;
  for (const rows of [state.habits, state.sessions, state.workouts, state.meals, state.milestones, state.breaks, state.life.tasks, state.life.notes, state.life.meditations, state.growth.blocks, state.finance.transactions, state.finance.goals]) {
    if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('This backup contains duplicate record IDs. Restore was cancelled.');
  }
  // A timer from an old device must not fabricate practice while the backup was stored.
  state.life.timer = null;
  state.life.meditationTimer = null;
  return state;
}
export function backupDocument(state: State) {
  return { format: 'dung-life-os', version: 1, exportedAt: new Date().toISOString(), state };
}
export function downloadBackup(state: State) {
  const blob = new Blob([JSON.stringify(backupDocument(state), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = 'dung-life-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

