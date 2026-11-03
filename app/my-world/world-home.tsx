'use client';
import { useState } from 'react';
import { PixelScene } from '../pixel-dashboard';
import GoogleCalendarPanel from '../google-calendar-panel';
import { useGoogleCalendar } from '../use-google-calendar';
import { dayKey } from '../../lib/model';
import { calendarDays, moveCalendar } from '../../lib/life';
import { googleEventsByDay, eventTimeLabel, type GoogleEvent } from '../../lib/google-calendar';
import {
  entryOn,
  move,
  profileSchema,
  sections,
  weekOn,
  wellbeingFields,
  type Profile,
  type Section,
  type World,
  type Commit
} from '../../reference/my-world/model';
import { Learning } from './world-learning';
import { Routines } from './world-routines';

export type PanelProps = { world: World; change: Commit; busy: boolean; day: string; today: string };
const art = {
  Learning: 'learning',
  Habits: 'habits',
  Meals: 'nutrition',
  Wellbeing: 'wellbeing',
  Calendar: 'planner'
} as const;
const captions = {
  Learning: 'Subjects, weeks & practice',
  Habits: 'Small daily actions',
  Meals: 'Your own weekly menu',
  Wellbeing: 'A moment to check in',
  Calendar: 'Your plans in one place'
};
export function ProfileForm({
  profile,
  busy,
  onSave,
  cancel
}: {
  profile?: Profile;
  busy: boolean;
  onSave: (p: Profile) => Promise<boolean>;
  cancel?: () => void;
}) {
  const [tiles, setTiles] = useState<Section[]>(profile?.tiles ?? ['Learning', 'Habits', 'Meals']);
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = profileSchema.safeParse({
      name: f.get('name'),
      timezone: f.get('timezone'),
      tiles,
      fields: f.getAll('field')
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    await onSave(parsed.data);
  }
  return (
    <section className="mw-welcome">
      <small>MY WORLD / {profile ? 'YOUR SETTINGS' : 'GETTING STARTED'}</small>
      <h1>{profile ? 'Make it yours' : 'What would you like to track?'}</h1>
      <p>
        {profile
          ? 'Choose what appears on your home screen. Hidden sections keep their entries.'
          : 'Choose your first tiles. You can change them whenever you like.'}
      </p>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <div className="mw-row">
            <label>
              Your name
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={profile?.name}
                placeholder="What should we call you?"
              />
            </label>
            <label>
              Timezone
              <input
                name="timezone"
                required
                defaultValue={profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}
                list="world-zones"
              />
              <datalist id="world-zones">
                {['Europe/Helsinki', 'Europe/London', 'Asia/Ho_Chi_Minh', 'America/New_York', 'UTC'].map(
                  (zone) => (
                    <option key={zone}>{zone}</option>
                  )
                )}
              </datalist>
            </label>
          </div>
          <fieldset>
            <legend>Dashboard tiles</legend>
            <div className="mw-options">
              {sections.map((tile) => (
                <label key={tile}>
                  <input
                    type="checkbox"
                    checked={tiles.includes(tile)}
                    onChange={(e) =>
                      setTiles(e.target.checked ? [...tiles, tile] : tiles.filter((v) => v !== tile))
                    }
                  />
                  {tile}
                </label>
              ))}
            </div>
          </fieldset>
          {tiles.length > 1 && (
            <details>
              <summary>Arrange tiles</summary>
              {tiles.map((tile, i) => (
                <div className="mw-line" key={tile}>
                  {i + 1}. {tile}
                  <span>
                    {([-1, 1] as const).map((d) => (
                      <button
                        type="button"
                        key={d}
                        disabled={i + d < 0 || i + d >= tiles.length}
                        aria-label={`Move ${tile} ${d < 0 ? 'earlier' : 'later'}`}
                        onClick={() => {
                          const next = [...tiles];
                          move(next, i, d);
                          setTiles(next);
                        }}
                      >
                        {d < 0 ? '↑' : '↓'}
                      </button>
                    ))}
                  </span>
                </div>
              ))}
            </details>
          )}
          <fieldset hidden={!tiles.includes('Wellbeing')}>
            <legend>What would you like to record?</legend>
            <div className="mw-options">
              {wellbeingFields.map((field) => (
                <label key={field}>
                  <input
                    type="checkbox"
                    name="field"
                    value={field}
                    defaultChecked={(profile?.fields ?? ['Gratitude']).includes(field)}
                  />
                  {field}
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert">{error}</p>}
          <div className="mw-actions">
            <button className="mw-primary">{profile ? 'Save settings' : 'Create my world'}</button>
            {cancel && (
              <button type="button" onClick={cancel}>
                Cancel
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </section>
  );
}
export function WorldHome({ world, change, busy }: Pick<PanelProps, 'world' | 'change' | 'busy'>) {
  const [view, setView] = useState<Section | 'Today' | 'Settings'>('Today'),
    [picked, setPicked] = useState('');
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const today = dayKey(new Date(), world.settings.timezone),
    day = picked || today,
    props = { world, change, busy, day, today };
  const google = useGoogleCalendar(),
    tiles = world.settings.tiles;
  const habits = world.routines.filter((r) => r.kind === 'Habits' && entryOn(r, day)),
    meals = world.routines.filter((r) => r.kind === 'Meals' && entryOn(r, day));
  const weekly = world.paths.filter((p) => weekOn(p, day));
  const cells = calendarDays(day, mode),
    days = cells.filter((d): d is string => d !== null);
  const showGoogle = tiles.includes('Calendar') && (view === 'Today' || view === 'Calendar');
  function agenda(events: GoogleEvent[]) {
    const groups = googleEventsByDay(events, cells, world.settings.timezone);
    const listed = groups.get(day) ?? [];
    return (
      <section className="mw-card">
        <h2>{view === 'Today' ? 'On your schedule' : 'Your agenda'}</h2>
        {view === 'Calendar' && (
          <>
            <div className="mw-actions">
              <button
                aria-label="Previous period"
                onClick={() => setPicked(moveCalendar(day, mode, -1))}
              >
                ←
              </button>
              {(['week', 'month'] as const).map((m) => (
                <button aria-pressed={m === mode} key={m} onClick={() => setMode(m)}>
                  {m === 'week' ? 'Week' : 'Month'}
                </button>
              ))}
              <button aria-label="Next period" onClick={() => setPicked(moveCalendar(day, mode, 1))}>
                →
              </button>
              <button onClick={() => setPicked(today)}>Today</button>
            </div>
            <div className="mw-dates">
              {cells.map((d, i) =>
                d ? (
                  <button key={d} aria-pressed={d === day} onClick={() => setPicked(d)} aria-label={d}>
                    {new Date(d + 'T12:00:00Z').toLocaleDateString('en', {
                      timeZone: 'UTC',
                      weekday: 'short'
                    })}
                    <b>{Number(d.slice(-2))}</b>
                    {(groups.has(d) ||
                      world.routines.some((r) => tiles.includes(r.kind) && entryOn(r, d)) ||
                      (tiles.includes('Learning') && world.paths.some((p) => weekOn(p, d)))) && (
                      <span>•</span>
                    )}
                  </button>
                ) : (
                  <span key={i} />
                )
              )}
            </div>
          </>
        )}
        <p className="mw-meta">
          {day} · {world.settings.timezone}
        </p>
        {listed.map((e) => (
          <p key={e.id}>
            <strong>{eventTimeLabel(e, world.settings.timezone)}</strong> · {e.summary || 'Busy'}{' '}
            <small>Google</small>
          </p>
        ))}
        {tiles.includes('Learning') &&
          weekly.map((p) => (
            <p key={p.id}>
              <strong>{p.title}</strong> · {weekOn(p, day)?.title}
            </p>
          ))}
        {tiles.includes('Habits') &&
          habits.map((r) => (
            <label className="mw-check" key={r.id}>
              <input
                type="checkbox"
                disabled={busy || day > today}
                checked={world.habitChecks[day]?.includes(r.id) ?? false}
                onChange={() =>
                  change((d) => {
                    const ids = d.habitChecks[day] ?? [];
                    d.habitChecks[day] = ids.includes(r.id)
                      ? ids.filter((id) => id !== r.id)
                      : [...ids, r.id];
                  })
                }
              />
              {entryOn(r, day)?.title}
            </label>
          ))}
        {tiles.includes('Meals') &&
          meals.map((r) => (
            <p key={r.id}>
              <strong>{entryOn(r, day)?.title}</strong> · {entryOn(r, day)?.portion || 'Meal'}
            </p>
          ))}
        {!listed.length &&
          !(tiles.includes('Learning') && weekly.length) &&
          !(tiles.includes('Habits') && habits.length) &&
          !(tiles.includes('Meals') && meals.length) && (
            <p>Your agenda is clear. Add a study week, habit or meal to see it here.</p>
          )}
      </section>
    );
  }
  if (view === 'Settings')
    return (
      <ProfileForm
        profile={world.settings}
        busy={busy}
        cancel={() => setView('Today')}
        onSave={async (p) => {
          const ok = await change((d) => {
            d.settings = p;
          });
          if (ok) setView('Today');
          return ok;
        }}
      />
    );
  return (
    <>
      <header className="mw-head">
        <div>
          <small>MY WORLD / {view.toUpperCase()}</small>
          <h1>{view === 'Today' ? world.settings.name + '’s world' : view}</h1>
        </div>
        <button onClick={() => setView('Settings')}>Edit profile & tiles</button>
      </header>
      <nav aria-label="My World sections">
        <button aria-pressed={view === 'Today'} onClick={() => setView('Today')}>
          Today
        </button>
        {tiles.map((t) => (
          <button key={t} aria-pressed={view === t} onClick={() => setView(t)}>
            {t}
          </button>
        ))}
      </nav>
      <label className="mw-date">
        Viewing date
        <input
          type="date"
          key={day}
          defaultValue={day}
          onChange={(e) => {
            if (e.currentTarget.value) setPicked(e.currentTarget.value);
          }}
          onBlur={(e) => {
            if (e.currentTarget.value) setPicked(e.currentTarget.value);
          }}
        />
      </label>
      {view === 'Today' && (
        <div className="mw-tiles">
          {tiles.map((tile) => (
            <button key={tile} className={'mw-tile tile-' + art[tile]} onClick={() => setView(tile)}>
              <PixelScene kind={art[tile]} />
              <b>{tile}</b>
              <span>{captions[tile]}</span>
            </button>
          ))}
          {!tiles.length && <button onClick={() => setView('Settings')}>Choose your first tile</button>}
        </div>
      )}
      {showGoogle ? (
        <GoogleCalendarPanel
          defaultClientId=""
          state={world}
          change={change}
          busy={busy}
          connection={google}
          periodStart={days[0]}
          mode={mode}
        >
          {(events) => agenda(events)}
        </GoogleCalendarPanel>
      ) : (
        view === 'Today' && agenda([])
      )}
      {view === 'Learning' && <Learning {...props} />}
      {(view === 'Meals' || view === 'Habits') && <Routines key={view + day} {...props} kind={view} />}
      {view === 'Wellbeing' && <Wellbeing key={day} {...props} />}
    </>
  );
}
function Wellbeing({ world, change, busy, day, today }: PanelProps) {
  const value = world.wellbeing[day] ?? {},
    fields = world.settings.fields;
  const [saved, setSaved] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await change((d) => {
      const row = { ...d.wellbeing[day] };
      if (fields.includes('Gratitude')) row.gratitude = String(f.get('gratitude') ?? '').trim();
      for (const [label, key] of [
        ['Meditation minutes', 'meditation'],
        ['Sleep minutes', 'sleep']
      ] as const)
        if (fields.includes(label)) {
          const n = f.get(key);
          if (n === '') delete row[key];
          else row[key] = Number(n);
        }
      d.wellbeing[day] = row;
    });
    setSaved(ok);
  }
  return (
    <section className="mw-card">
      <h2>Daily check-in</h2>
      {!fields.length ? (
        <p>Select the fields you want under Edit profile & tiles.</p>
      ) : (
        <form onSubmit={submit} onChange={() => setSaved(false)}>
          <fieldset disabled={busy || day > today}>
            {fields.includes('Gratitude') && (
              <label>
                What are you grateful for?
                <textarea name="gratitude" maxLength={4000} defaultValue={value.gratitude} />
              </label>
            )}
            {(
              [
                ['Meditation minutes', 'meditation'],
                ['Sleep minutes', 'sleep']
              ] as const
            )
              .filter(([label]) => fields.includes(label))
              .map(([label, key]) => (
                <label key={key}>
                  {label}
                  <input name={key} type="number" min={0} max={1440} defaultValue={value[key]} />
                </label>
              ))}
            <button className="mw-primary">Save check-in</button>
          </fieldset>
          {saved && <p role="status">Check-in saved.</p>}
        </form>
      )}
    </section>
  );
}
