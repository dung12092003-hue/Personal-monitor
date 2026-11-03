import { z } from 'zod';
import { createId } from '../../lib/id';
import { validGoogleClientId } from '../../lib/google-calendar';

export const sections = ['Learning', 'Habits', 'Meals', 'Wellbeing', 'Calendar'] as const;
export type Section = (typeof sections)[number];
export const wellbeingFields = ['Gratitude', 'Meditation minutes', 'Sleep minutes'] as const;
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s);
const id = z.string().uuid(),
  title = z.string().trim().min(1).max(120),
  note = z.string().max(4000);
const unique = <T>(items: T[]) => new Set(items).size === items.length;
const weekdays = z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(unique);
export const profileSchema = z.object({
  name: title,
  timezone: z
    .string()
    .max(100)
    .refine((s) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: s });
        return !!s;
      } catch {
        return false;
      }
    }, 'Enter a valid timezone'),
  tiles: z.array(z.enum(sections)).max(sections.length).refine(unique),
  fields: z.array(z.enum(wellbeingFields)).max(3).refine(unique)
});
const weekSchema = z.object({ id, title, activities: z.array(title).max(60), materials: note });
const pathSchema = z
  .object({
    id,
    title,
    goal: note,
    start: date,
    startWeek: id,
    weeks: z.array(weekSchema).min(1).max(104),
    archived: z.boolean()
  })
  .refine(
    (p) => unique(p.weeks.map((w) => w.id)) && p.weeks.some((w) => w.id === p.startWeek),
    'Choose a starting week in this path'
  );
export const entrySchema = z.object({
  title,
  details: note,
  portion: z.string().max(80),
  days: weekdays,
  paused: z.boolean()
});
const version = z.object({ from: date, value: entrySchema });
const routineSchema = z.object({
  id,
  kind: z.enum(['Habits', 'Meals']),
  versions: z
    .array(version)
    .min(1)
    .max(1000)
    .refine((v) => v.every((row, i) => !i || v[i - 1].from < row.from)),
  overrides: z.record(date, entrySchema.nullable())
});
const logSchema = z.object({
  id,
  pathId: id,
  day: date,
  subject: title,
  week: title,
  activity: title,
  minutes: z.number().int().min(1).max(1440)
});
export const worldSchema = z.object({
  version: z.literal(1),
  settings: profileSchema,
  life: z.object({
    googleCalendar: z.object({
      clientId: z
        .string()
        .max(200)
        .refine((s) => s === '' || validGoogleClientId(s))
    })
  }),
  paths: z
    .array(pathSchema)
    .max(150)
    .refine((x) => unique(x.map((v) => v.id))),
  routines: z
    .array(routineSchema)
    .max(400)
    .refine((x) => unique(x.map((v) => v.id))),
  logs: z.array(logSchema).max(20000),
  habitChecks: z.record(date, z.array(id).max(400).refine(unique)),
  wellbeing: z.record(
    date,
    z.object({
      gratitude: note.optional(),
      meditation: z.number().int().min(0).max(1440).optional(),
      sleep: z.number().int().min(0).max(1440).optional()
    })
  )
});
export type World = z.infer<typeof worldSchema>;
export type Profile = World['settings'];
export type StudyPath = World['paths'][number];
export type Routine = World['routines'][number];
export type Entry = z.infer<typeof entrySchema>;
export type Commit = (edit: (draft: World) => void) => Promise<boolean>;

export function newWorld(profile: Profile): World {
  return worldSchema.parse({
    version: 1,
    settings: profile,
    life: { googleCalendar: { clientId: '' } },
    paths: [],
    routines: [],
    logs: [],
    habitChecks: {},
    wellbeing: {}
  });
}
export function makePath(name: string, start: string): StudyPath {
  const week = { id: createId(), title: 'Week 1', activities: [], materials: '' };
  return {
    id: createId(),
    title: name,
    goal: '',
    start,
    startWeek: week.id,
    weeks: [week],
    archived: false
  };
}
export function weekOn(path: StudyPath, day: string) {
  const elapsed = Math.floor((Date.parse(day) - Date.parse(path.start)) / (7 * 86400000));
  if (elapsed < 0 || path.archived) return undefined;
  return path.weeks[path.weeks.findIndex((w) => w.id === path.startWeek) + elapsed];
}
export function versionOn(routine: Routine, day: string) {
  return routine.versions.findLast((v) => v.from <= day)?.value;
}
export function entryOn(routine: Routine, day: string) {
  if (Object.hasOwn(routine.overrides, day)) return routine.overrides[day] ?? undefined;
  const value = versionOn(routine, day),
    weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  return value && !value.paused && value.days.includes(weekday) ? value : undefined;
}
export function editRoutine(
  routine: Routine,
  day: string,
  value: Entry | null,
  scope: 'once' | 'forward'
) {
  if (scope === 'once') {
    routine.overrides[day] = value;
    return;
  }
  if (!value) throw new Error('A recurring schedule needs a value.');
  // A new baseline applies until the next explicitly scheduled revision.
  routine.versions = routine.versions.filter((v) => v.from !== day);
  routine.versions.push({ from: day, value });
  routine.versions.sort((a, b) => a.from.localeCompare(b.from));
  delete routine.overrides[day];
}
export function move<T>(list: T[], at: number, direction: -1 | 1) {
  const other = at + direction;
  if (at < 0 || other < 0 || at >= list.length || other >= list.length) return;
  [list[at], list[other]] = [list[other], list[at]];
}
