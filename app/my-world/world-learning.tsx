'use client';
import { useState } from 'react';
import { createId } from '../../lib/id';
import { makePath, move, weekOn, type StudyPath, type World } from '../../reference/my-world/model';
import type { PanelProps } from './world-home';

export function Learning({ world, change, busy, day, today }: PanelProps) {
  const [edit, setEdit] = useState<StudyPath | null>(null),
    [logging, setLogging] = useState<{ path: StudyPath; weekId: string } | null>(null);
  const [editingLog, setEditingLog] = useState<World['logs'][number] | null>(null),
    [archived, setArchived] = useState(false);
  if (edit)
    return (
      <PathEditor
        initial={edit}
        busy={busy}
        cancel={() => setEdit(null)}
        save={async (path) => {
          const ok = await change((d) => {
            const index = d.paths.findIndex((p) => p.id === path.id);
            if (index < 0) d.paths.push(path);
            else d.paths[index] = path;
          });
          if (ok) setEdit(null);
        }}
      />
    );
  async function log(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!logging && !editingLog) return;
    const f = new FormData(e.currentTarget);
    const week = logging?.path.weeks.find((w) => w.id === f.get('week'));
    const record = {
      id: editingLog?.id ?? createId(),
      pathId: editingLog?.pathId ?? logging!.path.id,
      subject: editingLog?.subject ?? logging!.path.title,
      week: week?.title ?? editingLog!.week,
      day: String(f.get('day')),
      activity: String(f.get('activity')).trim(),
      minutes: Number(f.get('minutes'))
    };
    if (
      await change((d) => {
        const index = d.logs.findIndex((l) => l.id === record.id);
        if (index < 0) d.logs.push(record);
        else d.logs[index] = record;
      })
    ) {
      setLogging(null);
      setEditingLog(null);
    }
  }
  if (logging || editingLog)
    return (
      <section className="mw-card">
        <h2>{editingLog ? 'Edit practice' : 'Log practice'}</h2>
        <p>{editingLog?.subject ?? logging?.path.title}</p>
        <form onSubmit={log}>
          <fieldset disabled={busy}>
            {logging && (
              <label>
                Study week
                <select
                  name="week"
                  defaultValue={logging.weekId}
                  onChange={(e) => setLogging({ ...logging, weekId: e.target.value })}
                >
                  {logging.path.weeks.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              What did you practise?
              <input
                required
                maxLength={120}
                name="activity"
                list="activity-options"
                defaultValue={editingLog?.activity}
              />
            </label>
            <datalist id="activity-options">
              {logging?.path.weeks
                .find((w) => w.id === logging.weekId)
                ?.activities.map((a, i) => (
                  <option key={i}>{a}</option>
                ))}
            </datalist>
            <div className="mw-row">
              <label>
                Date
                <input
                  name="day"
                  required
                  type="date"
                  defaultValue={editingLog?.day ?? (day > today ? today : day)}
                  max={today}
                />
              </label>
              <label>
                Minutes
                <input
                  name="minutes"
                  required
                  type="number"
                  min={1}
                  max={1440}
                  defaultValue={editingLog?.minutes ?? 15}
                />
              </label>
            </div>
            <div className="mw-actions">
              <button className="mw-primary">Save practice</button>
              <button
                type="button"
                onClick={() => {
                  setEditingLog(null);
                  setLogging(null);
                }}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      </section>
    );
  const paths = world.paths.filter((p) => p.archived === archived);
  return (
    <>
      <div className="mw-head">
        <h2>Your study paths</h2>
        <button className="mw-primary" onClick={() => setEdit(makePath('', day))}>
          Add study path
        </button>
      </div>
      <button onClick={() => setArchived(!archived)}>
        {archived ? 'View active paths' : 'View archived paths'}
      </button>
      {!paths.length && (
        <p>
          {archived
            ? 'No archived paths.'
            : 'Choose a subject you want to learn. Start with one week and add more as you go.'}
        </p>
      )}
      {paths.map((p) => {
        const week = weekOn(p, day);
        return (
          <article className="mw-card" key={p.id}>
            <small>{p.archived ? 'ARCHIVED' : (week?.title ?? 'OUTSIDE SCHEDULE')}</small>
            <h2>{p.title}</h2>
            <p>{p.goal}</p>
            {week && (
              <>
                <ul>
                  {week.activities.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
                {week.materials && <p className="mw-preserve">{week.materials}</p>}
              </>
            )}
            <div className="mw-actions">
              {!p.archived && (
                <button onClick={() => setLogging({ path: p, weekId: week?.id ?? p.startWeek })}>
                  Log practice
                </button>
              )}
              <button onClick={() => setEdit(structuredClone(p))}>Edit path</button>
              <button
                disabled={busy}
                onClick={() =>
                  change((d) => {
                    d.paths.find((item) => item.id === p.id)!.archived = !p.archived;
                  })
                }
              >
                {p.archived ? 'Restore' : 'Archive'}
              </button>
            </div>
          </article>
        );
      })}
      <section className="mw-card">
        <h2>Practice history</h2>
        {!world.logs.length && <p>Saved sessions appear here.</p>}
        {[...world.logs]
          .sort((a, b) => b.day.localeCompare(a.day))
          .map((l) => (
            <div key={l.id} className="mw-line">
              <span>
                <b>{l.activity}</b> · {l.minutes} min
                <br />
                <small>
                  {l.day} · {l.subject} · {l.week}
                </small>
              </span>
              <button onClick={() => setEditingLog(l)}>Edit session</button>
            </div>
          ))}
      </section>
    </>
  );
}
function PathEditor({
  initial,
  busy,
  cancel,
  save
}: {
  initial: StudyPath;
  busy: boolean;
  cancel: () => void;
  save: (p: StudyPath) => Promise<void>;
}) {
  const [path, setPath] = useState(initial);
  function patch(part: Partial<StudyPath>) {
    setPath({ ...path, ...part });
  }
  function weekChange(index: number, part: Partial<StudyPath['weeks'][number]>) {
    patch({ weeks: path.weeks.map((w, i) => (i === index ? { ...w, ...part } : w)) });
  }
  return (
    <section className="mw-card">
      <h2>{initial.title ? 'Edit study path' : 'Create a study path'}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save({
            ...path,
            weeks: path.weeks.map((w) => ({
              ...w,
              activities: w.activities.map((a) => a.trim()).filter(Boolean)
            }))
          });
        }}
      >
        <fieldset disabled={busy}>
          {!initial.title && !path.title && (
            <div className="mw-actions">
              <span>Optional starter</span>
              {['Language study', 'Practical skill'].map((name) => (
                <button
                  type="button"
                  key={name}
                  onClick={() => {
                    const weeks = (
                      name === 'Language study'
                        ? ['Listen and repeat', 'Hold a short conversation', 'Write a short note']
                        : ['Learn the basics', 'Practise a technique', 'Make a small project']
                    ).map((title) => ({ id: createId(), title, activities: [title], materials: '' }));
                    patch({ title: name, weeks, startWeek: weeks[0].id });
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <label>
            Subject
            <input
              required
              maxLength={120}
              placeholder="e.g. Guitar"
              value={path.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label>
            Learning goal
            <textarea
              maxLength={4000}
              value={path.goal}
              placeholder="What would you like to be able to do?"
              onChange={(e) => patch({ goal: e.target.value })}
            />
          </label>
          <div className="mw-row">
            <label>
              Start date
              <input
                required
                type="date"
                value={path.start}
                onChange={(e) => patch({ start: e.target.value })}
              />
            </label>
            <label>
              Starting week
              <select value={path.startWeek} onChange={(e) => patch({ startWeek: e.target.value })}>
                {path.weeks.map((w, i) => (
                  <option key={w.id} value={w.id}>
                    {i + 1}. {w.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {path.weeks.map((w, i) => (
            <fieldset className="mw-inset" key={w.id}>
              <legend>Week {i + 1}</legend>
              <label>
                Week title
                <input
                  required
                  maxLength={120}
                  value={w.title}
                  onChange={(e) => weekChange(i, { title: e.target.value })}
                />
              </label>
              <label>
                Activities in order · one per line
                <textarea
                  value={w.activities.join('\n')}
                  maxLength={7200}
                  onChange={(e) => weekChange(i, { activities: e.target.value.split('\n') })}
                />
              </label>
              <label>
                Materials and links
                <textarea
                  maxLength={4000}
                  value={w.materials}
                  onChange={(e) => weekChange(i, { materials: e.target.value })}
                />
              </label>
              <div className="mw-actions">
                {([-1, 1] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={i + d < 0 || i + d >= path.weeks.length}
                    onClick={() => {
                      const weeks = [...path.weeks];
                      move(weeks, i, d);
                      patch({ weeks });
                    }}
                  >
                    {d < 0 ? 'Earlier' : 'Later'}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={path.weeks.length === 1}
                  onClick={() => {
                    const weeks = path.weeks.filter((other) => other.id !== w.id);
                    patch({ weeks, startWeek: w.id === path.startWeek ? weeks[0].id : path.startWeek });
                  }}
                >
                  Remove week
                </button>
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            disabled={path.weeks.length >= 104}
            onClick={() =>
              patch({
                weeks: [
                  ...path.weeks,
                  {
                    id: createId(),
                    title: 'Week ' + (path.weeks.length + 1),
                    activities: [],
                    materials: ''
                  }
                ]
              })
            }
          >
            Add week
          </button>
          <div className="mw-actions">
            <button className="mw-primary">Save study path</button>
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
