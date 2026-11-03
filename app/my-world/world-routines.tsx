'use client';
import { useState } from 'react';
import { createId } from '../../lib/id';
import {
  editRoutine,
  entryOn,
  entrySchema,
  versionOn,
  type Entry,
  type Routine
} from '../../reference/my-world/model';
import type { PanelProps } from './world-home';
const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
type Edit = { id: string | null; value: Entry };
export function Routines({
  world,
  change,
  busy,
  day,
  today,
  kind
}: PanelProps & { kind: Routine['kind'] }) {
  const [edit, setEdit] = useState<Edit | null>(null),
    [error, setError] = useState(''),
    [scope, setScope] = useState<'once' | 'forward'>('forward');
  const meal = kind === 'Meals',
    noun = meal ? 'meal' : 'habit',
    past = day < today;
  const routines = world.routines.filter((r) => r.kind === kind);
  function open(id: string | null, value?: Entry) {
    setEdit({
      id,
      value: value ?? {
        title: '',
        details: '',
        portion: '',
        days: [new Date(day + 'T12:00:00Z').getUTCDay()],
        paused: false
      }
    });
    setScope('forward');
    setError('');
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit || past) return;
    const f = new FormData(e.currentTarget);
    const parsed = entrySchema.safeParse({
      title: f.get('title'),
      details: f.get('details'),
      portion: String(f.get('portion') ?? ''),
      days: scope === 'once' ? edit.value.days : f.getAll('weekday').map(Number),
      paused: scope === 'forward' && f.has('paused')
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues.some((i) => i.path[0] === 'days')
          ? 'Select at least one weekday.'
          : parsed.error.issues[0].message
      );
      return;
    }
    const ok = await change((d) => {
      const r = d.routines.find((r) => r.id === edit.id);
      if (r) editRoutine(r, day, parsed.data, scope);
      else
        d.routines.push({
          id: createId(),
          kind,
          versions: [{ from: day, value: parsed.data }],
          overrides: {}
        });
    });
    if (ok) setEdit(null);
  }
  if (edit)
    return (
      <section className="mw-card">
        <h2>
          {edit.id ? 'Edit' : 'Add'} {noun}
        </h2>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            {edit.id && (
              <label>
                Apply this change
                <select value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
                  <option value="forward">From {day} onward</option>
                  <option value="once">Only on {day}</option>
                </select>
              </label>
            )}
            <label>
              {meal ? 'Meal name' : 'Habit name'}
              <input required name="title" maxLength={120} defaultValue={edit.value.title} />
            </label>
            {meal && (
              <label>
                Portion
                <input
                  name="portion"
                  maxLength={80}
                  placeholder="e.g. 1 bowl"
                  defaultValue={edit.value.portion}
                />
              </label>
            )}
            <label>
              {meal ? 'Ingredients and preparation' : 'Smallest version or reminder'}
              <textarea maxLength={4000} name="details" defaultValue={edit.value.details} />
            </label>
            <fieldset hidden={scope === 'once'}>
              <legend>Repeat on</legend>
              <div className="mw-options">
                {labels.map((label, i) => (
                  <label key={label}>
                    <input
                      type="checkbox"
                      name="weekday"
                      value={i}
                      defaultChecked={edit.value.days.includes(i)}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <label className="mw-check">
                <input type="checkbox" name="paused" defaultChecked={edit.value.paused} />
                Pause this schedule
              </label>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <div className="mw-actions">
              <button className="mw-primary">Save {noun}</button>
              <button type="button" onClick={() => setEdit(null)}>
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      </section>
    );
  return (
    <>
      <div className="mw-head">
        <h2>{meal ? 'Your meal plan' : 'Your habits'}</h2>
        <button className="mw-primary" disabled={past} onClick={() => open(null)}>
          Add {noun}
        </button>
      </div>
      {past && <p>Earlier schedules are kept for reference. Choose today or a future date to edit.</p>}
      {!routines.length && (
        <p>
          {meal
            ? 'Add a meal you like, its portion, and the days you want to eat it.'
            : 'Start with one small action you want to repeat.'}
        </p>
      )}
      {routines.map((r) => {
        const base = versionOn(r, day);
        if (!base) return null;
        const scheduled = entryOn(r, day),
          value = scheduled ?? base;
        return (
          <article className="mw-card" key={r.id}>
            <small>
              {scheduled ? 'ON YOUR PLAN' : base.paused ? 'PAUSED' : 'OFF SCHEDULE'} ·{' '}
              {base.days.map((i) => labels[i]).join(' / ')}
            </small>
            <h2>{value.title}</h2>
            {value.portion && <b>{value.portion}</b>}
            <p className="mw-preserve">{value.details}</p>
            <div className="mw-actions">
              <button disabled={past || busy} onClick={() => open(r.id, value)}>
                Edit {noun}
              </button>
              <button disabled={past || busy} onClick={() => open(null, { ...value, paused: false })}>
                Use as a copy
              </button>
              {scheduled && (
                <button
                  disabled={past || busy}
                  onClick={() =>
                    change((d) => editRoutine(d.routines.find((v) => v.id === r.id)!, day, null, 'once'))
                  }
                >
                  Skip this date
                </button>
              )}
              {Object.hasOwn(r.overrides, day) && (
                <button
                  disabled={past || busy}
                  onClick={() =>
                    change((d) => {
                      delete d.routines.find((v) => v.id === r.id)!.overrides[day];
                    })
                  }
                >
                  Use regular schedule
                </button>
              )}
            </div>
          </article>
        );
      })}
    </>
  );
}
