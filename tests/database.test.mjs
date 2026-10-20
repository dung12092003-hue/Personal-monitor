import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('Supabase migration isolates users, rejects signed-out writes and atomically detects stale saves', async () => {
  const db = new PGlite();
  const a = '00000000-0000-0000-0000-000000000001', b = '00000000-0000-0000-0000-000000000002';
  try {
    // Test-only Supabase auth shim in an isolated in-memory PostgreSQL instance.
    await db.exec(`create schema auth; create role anon; create role authenticated;
      grant usage on schema auth, public to anon, authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      insert into auth.users values ('${a}'), ('${b}');`);
    await db.exec(await readFile(new URL('../supabase/migrations/202610200001_tracker.sql', import.meta.url), 'utf8'));
    await db.exec('set role anon');
    await assert.rejects(db.query('select public.save_tracker_state($1::jsonb, 0)', [JSON.stringify({ schema: 1 })]), e => e.code === '42501');
    await assert.rejects(db.query('select * from public.tracker_states'), e => e.code === '42501');
    await db.exec('reset role; set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [a]);
    const save = revision => db.query('select public.save_tracker_state($1::jsonb, $2) as revision', [JSON.stringify({ schema: 1, note: 'owner a' }), revision]);
    assert.equal((await save(0)).rows[0].revision, 1);
    await assert.rejects(save(0), e => e.code === '40001');
    const results = await Promise.allSettled([save(1), save(1)]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.filter(r => r.status === 'rejected' && r.reason.code === '40001').length, 1);
    assert.equal((await db.query('select revision from public.tracker_states')).rows[0].revision, 2);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [b]);
    assert.equal((await db.query('select * from public.tracker_states')).rows.length, 0);
    await assert.rejects(db.query('insert into public.tracker_states(user_id, body, revision) values ($1, $2::jsonb, 1)', [a, '{}']), e => e.code === '42501');
    assert.equal((await db.query('update public.tracker_states set revision=999 where user_id=$1 returning user_id', [a])).rows.length, 0);
    await assert.rejects(save(2), e => e.code === '40001');
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    await assert.rejects(save(0), e => e.code === '42501');
  } finally { await db.close(); }
});
