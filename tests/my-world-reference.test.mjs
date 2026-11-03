import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import {
  editRoutine,
  entryOn,
  makePath,
  move,
  newWorld,
  weekOn,
  worldSchema
} from '../reference/my-world/model.ts';

function world(name) {
  return newWorld({ name, timezone: 'Europe/Helsinki', tiles: ['Learning', 'Meals'], fields: [] });
}
test('new worlds are empty and independent, and can hide or reorder tiles', () => {
  const a = world('A'),
    b = world('B');
  a.paths.push(makePath('Finnish', '2026-11-04'));
  move(a.settings.tiles, 1, -1);
  assert.deepEqual(a.settings.tiles, ['Meals', 'Learning']);
  assert.deepEqual(b.settings.tiles, ['Learning', 'Meals']);
  assert.deepEqual(b.paths, []);
  assert.deepEqual(a.routines, []);
  a.settings.tiles = [];
  assert.equal(worldSchema.safeParse(a).success, true);
  a.settings.tiles = ['Meals', 'Meals'];
  assert.equal(worldSchema.safeParse(a).success, false);
});
test('editable weeks respect the chosen start, and saved sessions keep their original text', () => {
  const w = world('A');
  const path = makePath('Guitar', '2026-11-04'),
    foundation = path.weeks[0],
    second = { ...foundation, id: crypto.randomUUID(), title: 'Chord changes', activities: ['C to G'] };
  path.weeks.push(second);
  path.startWeek = second.id;
  w.paths.push(path);
  assert.equal(weekOn(path, '2026-11-03'), undefined);
  assert.equal(weekOn(path, '2026-11-04').title, 'Chord changes');
  assert.equal(weekOn(path, '2026-11-11'), undefined);
  w.logs.push({
    id: crypto.randomUUID(),
    pathId: path.id,
    subject: path.title,
    week: second.title,
    day: '2026-11-04',
    activity: 'C to G',
    minutes: 15
  });
  move(path.weeks, 1, -1);
  second.title = 'Transitions';
  assert.equal(weekOn(path, '2026-11-11').id, foundation.id);
  path.archived = true;
  assert.equal(weekOn(path, '2026-11-04'), undefined);
  assert.equal(worldSchema.parse(w).logs[0].week, 'Chord changes');
});
test('weekly meals and habits retain past versions and restore one-off exceptions', () => {
  const value = { title: 'Soup', portion: '1 bowl', days: [2], details: 'Lentils', paused: false };
  for (const kind of ['Meals', 'Habits']) {
    const r = {
      id: crypto.randomUUID(),
      kind,
      versions: [{ from: '2026-11-03', value }],
      overrides: {}
    };
    editRoutine(r, '2026-11-10', { ...value, title: 'Curry' }, 'forward');
    editRoutine(r, '2026-11-17', { ...value, title: 'Travel day' }, 'once');
    assert.equal(entryOn(r, '2026-11-03').title, 'Soup');
    assert.equal(entryOn(r, '2026-11-10').title, 'Curry');
    assert.equal(entryOn(r, '2026-11-17').title, 'Travel day');
    assert.equal(entryOn(r, '2026-11-24').title, 'Curry');
    assert.equal(entryOn(r, '2026-11-23'), undefined);
    editRoutine(r, '2026-11-10', null, 'once');
    assert.equal(entryOn(r, '2026-11-10'), undefined);
    delete r.overrides['2026-11-10'];
    assert.equal(entryOn(r, '2026-11-10').title, 'Curry');
    editRoutine(r, '2026-11-24', { ...value, paused: true }, 'forward');
    assert.equal(entryOn(r, '2026-11-24'), undefined);
    assert.equal(entryOn(r, '2026-11-03').title, 'Soup');
  }
});
test('reference database separates accounts, rejects stale saves and checks the identity even after a session switch', async () => {
  const db = new PGlite(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID();
  try {
    await db.exec(
      "create schema auth; create role anon; create role authenticated; grant usage on schema auth, public to anon, authenticated; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;"
    );
    await db.query('insert into auth.users values ($1),($2)', [a, b]);
    await db.exec(await readFile(new URL('../reference/my-world/schema.sql', import.meta.url), 'utf8'));
    const save = (who, n, name) =>
      db.query('select public.save_my_world($1::jsonb,$2,$3) as rev', [
        JSON.stringify(world(name)),
        n,
        who
      ]);
    const login = (who) => db.query("select set_config('request.jwt.claim.sub',$1,false)", [who]);
    await db.exec('set role anon');
    await assert.rejects(save(a, 0, 'A'), (e) => e.code === '42501');
    await db.exec('reset role;set role authenticated');
    await login(a);
    assert.equal((await save(a, 0, 'A')).rows[0].rev, 1);
    await assert.rejects(save(a, 0, 'Old'), (e) => e.code === '40001');
    assert.equal((await save(a, 1, 'Alice')).rows[0].rev, 2);
    await login(b);
    assert.deepEqual((await db.query('select user_id from public.my_world_profiles')).rows, []);
    await assert.rejects(save(a, 0, 'Wrong account'), (e) => e.code === '42501');
    await assert.rejects(save(b, 2, 'Stale'), (e) => e.code === '40001');
    assert.equal((await save(b, 0, 'Bob')).rows[0].rev, 1);
    await assert.rejects(
      db.query('update public.my_world_profiles set revision=9 where user_id=$1', [a]),
      (e) => e.code === '42501'
    );
    await login(a);
    const rows = (await db.query('select body,revision from public.my_world_profiles')).rows;
    assert.deepEqual(
      rows.map((v) => [v.body.settings.name, v.revision]),
      [['Alice', 2]]
    );
  } finally {
    await db.close();
  }
});
