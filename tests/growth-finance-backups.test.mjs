import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, rate, stateSchema } from '../lib/model.ts';
import { blockSchema, monday, overlaps, dayCapacity } from '../lib/growth.ts';
import { parseCents, monthTotals } from '../lib/finance.ts';
import { backupDocument, readBackup } from '../lib/backups.ts';

test('money uses exact integer cents and rejects ambiguous precision or negative entries', () => {
  assert.equal(parseCents('0.10') + parseCents('0.20'), 30);
  assert.equal(parseCents('12,50'), 1250);
  for (const value of ['-1', '1.001', 'NaN', '1e3', '', '10000001']) assert.throws(() => parseCents(value));
});
test('month totals separate income, expenses, budget and other months', () => {
  const f = initialState().finance; f.budgets['2026-10'] = 10000;
  f.transactions = [{ id: 'a', date: '2026-10-01', type: 'income', amount: 20000, category: 'Income', note: '' },
    { id: 'b', date: '2026-10-02', type: 'expense', amount: 12500, category: 'Food', note: '' },
    { id: 'c', date: '2026-09-02', type: 'expense', amount: 5000, category: 'Food', note: '' }];
  assert.deepEqual(monthTotals(f, '2026-10'), { income: 20000, expenses: 12500, net: 7500, budget: 10000, remaining: -2500 });
  assert.equal(monthTotals(f, '2026-11').remaining, null);
});
test('original exports gain blank modules while preserving study progress and real records', () => {
  const old = initialState(); delete old.growth; delete old.finance;
  old.sessions.push({ id: 'real-practice', date: '2026-10-19', area: 'Python', minutes: 20, note: 'Functions' });
  old.life.timer = { id: 'old-timer', start: '2026-01-01T10:00:00.000Z', area: 'Finnish', note: '' };
  const restored = readBackup(old);
  assert.deepEqual(restored.sessions, old.sessions);
  assert.deepEqual(restored.study, old.study);
  assert.equal(Object.values(restored.study.checks).filter(Boolean).length, 46);
  assert.deepEqual(restored.finance.transactions, []); assert.deepEqual(restored.growth.blocks, []);
  assert.equal(restored.life.timer, null);
  assert.equal(stateSchema.safeParse(restored).success, true);
  assert.deepEqual(readBackup(backupDocument(restored)), restored);
});
test('invalid, future-format and duplicate-ID backups cannot silently replace a document', () => {
  assert.throws(() => readBackup({ schema: 999 }));
  assert.throws(() => readBackup({ ...initialState(), futureUnknownRecords: [] }));
  assert.throws(() => readBackup({ format: 'dung-life-os', version: 2, state: initialState() }));
  const s = initialState(); s.habits.push({ ...s.habits[0] }); assert.throws(() => readBackup(s), /duplicate/);
});
test('week boundaries and block conflicts handle year changes, adjacency and midnight', () => {
  assert.equal(monday('2027-01-01'), '2026-12-28');
  const b = { id: 'a', date: '2026-10-20', title: 'Python', area: 'Python', start: 1080, minutes: 25, done: false };
  assert.equal(overlaps({ ...b, id: 'b', start: 1105 }, [b]), false);
  assert.equal(overlaps({ ...b, id: 'b', start: 1104 }, [b]), true);
  assert.equal(overlaps({ ...b, id: 'a' }, [b]), false);
  assert.equal(overlaps({ ...b, id: 'b', date: '2026-10-21' }, [b]), false);
  assert.equal(blockSchema.safeParse({ ...b, start: 1430 }).success, false);
});
test('capacity counts focus, keeps completed plans and excludes life and recovery commitments', () => {
  const s = initialState(), date = '2026-10-20';
  assert.equal(dayCapacity(s, date).remaining, null);
  s.growth.days[date] = { capacity: 30, mode: 'busy', priorities: [], minimum: '' };
  const b = { id: 'a', date, title: 'One exercise', area: 'Python', start: 1080, minutes: 45, done: true };
  s.growth.blocks = [b, { ...b, id: 'b', area: 'Life', minutes: 120 }, { ...b, id: 'c', area: 'Recovery', minutes: 30 }];
  assert.equal(dayCapacity(s, date).planned, 45); assert.equal(dayCapacity(s, date).remaining, -15);
});
test('tiny and standard completions each count as one scheduled habit action', () => {
  const s = initialState(), date = '2026-10-20'; s.habits = [{ ...s.habits[0], created: date, days: [2] }];
  s.checks = [{ habit: s.habits[0].id, date, size: 'full' }]; assert.equal(rate(s, [date]).done, 1);
  s.checks[0].size = 'tiny'; assert.equal(rate(s, [date]).done, 1);
});


test('record IDs also work when a local HTTP browser has no randomUUID method', async () => {
  const { createId } = await import('../lib/id.ts');
  const fallback = { getRandomValues: array => crypto.getRandomValues(array) };
  const a = createId(fallback), b = createId(fallback);
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(a, b);
});
