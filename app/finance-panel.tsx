'use client';
import { createId } from '../lib/id';
import React, { useState } from 'react';
import { Check, Plus, Trash2, Wallet } from 'lucide-react';
import type { State } from '../lib/model';
import { money, monthTotals, parseCents } from '../lib/finance';

type Props = { state: State; busy: boolean; date: string; today: string; change: (fn: (draft: State) => void) => Promise<boolean> };
const field = (label: string, children: React.ReactNode) => <label className="field"><span>{label}</span>{children}</label>;
const categories = ['Food', 'Housing', 'Transport', 'Study', 'Health & sport', 'Leisure', 'Other'];
export default function FinancePanel({ state: s, busy, date, today, change }: Props) {
  const [month, setMonth] = useState(date.slice(0, 7)), [edit, setEdit] = useState<string | null>(null), [goalEdit, setGoalEdit] = useState<string | null>(null);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const totals = monthTotals(s.finance, month), row = s.finance.transactions.find(t => t.id === edit), goal = s.finance.goals.find(g => g.id === goalEdit);
  const rows = s.finance.transactions.filter(t => t.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  async function submit(event: React.FormEvent<HTMLFormElement>, kind: 'entry' | 'budget' | 'goal') {
    event.preventDefault(); const form = event.currentTarget, f = new FormData(form); setError(''); setNotice('');
    try {
      let ok = false;
      if (kind === 'budget') { const amount = parseCents(String(f.get('budget'))); ok = await change(d => { d.finance.budgets[month] = amount; }); }
      if (kind === 'entry') {
        const amount = parseCents(String(f.get('amount')));
        if (!amount) throw new Error('Enter an amount greater than zero.');
        const entry = { id: edit || createId(), date: String(f.get('date')), type: String(f.get('type')) as 'income' | 'expense', amount, category: String(f.get('category')).trim(), note: String(f.get('note') || '').trim() };
        if (entry.date > today) throw new Error('Use a date up to today for a recorded transaction.');
        ok = await change(d => { d.finance.transactions = d.finance.transactions.filter(t => t.id !== entry.id); d.finance.transactions.push(entry); });
        if (ok) { setEdit(null); setMonth(entry.date.slice(0, 7)); form.reset(); }
      }
      if (kind === 'goal') {
        const target = parseCents(String(f.get('target'))), saved = parseCents(String(f.get('saved')));
        if (!target) throw new Error('A savings target must be greater than zero.');
        const g = { id: goalEdit || createId(), name: String(f.get('name')).trim(), target, saved };
        ok = await change(d => { d.finance.goals = d.finance.goals.filter(x => x.id !== g.id); d.finance.goals.push(g); });
        if (ok) { setGoalEdit(null); form.reset(); }
      }
      if (ok) setNotice('Financial record saved.');
    } catch (e) { setError((e as Error).message); }
  }
  return <><div className="view-toolbar"><span className="muted">Your own records, in EUR.</span>
    <label className="month-picker">Month <input type="month" required value={month} onChange={e => { if (e.target.value) { setMonth(e.target.value); setNotice(''); } }}/></label></div>
    <div className="stats-grid"><section className="card stat"><span className="stat-label">Recorded income</span><strong className="money-total">{money(totals.income)}</strong><small>For {month}</small></section>
      <section className="card stat"><span className="stat-label">Recorded expenses</span><strong className="money-total">{money(totals.expenses)}</strong><small>For {month}</small></section>
      <section className="card stat"><span className="stat-label">Income − expenses</span><strong className="money-total">{money(totals.net)}</strong><small>This month's net flow, not your bank balance</small></section>
      <section className="card stat"><span className="stat-label">Expense budget remaining</span><strong className="money-total">{totals.remaining === null ? '—' : money(totals.remaining)}</strong><small>{totals.budget ? 'Of ' + money(totals.budget) + ' set for this month' : 'Set your own monthly budget below'}</small></section></div>
    {notice && <p className="save-notice" role="status">{notice}</p>}{error && <p className="error" role="alert">{error}</p>}
    <div className="two-columns"><section className="card"><div className="section-head"><h2>{edit ? 'Edit transaction' : 'Record a transaction'}</h2><Wallet size={21}/></div>
      <form key={edit || 'new-entry'} onSubmit={e => submit(e, 'entry')}><fieldset className="form-fields" disabled={busy}>
        <div className="form-grid">{field('Type', <select name="type" defaultValue={row?.type || 'expense'}><option value="expense">Expense</option><option value="income">Income</option></select>)}{field('Amount · EUR', <input name="amount" type="number" step="0.01" min="0.01" max="10000000" required defaultValue={row ? (row.amount / 100).toFixed(2) : ''} placeholder="0.00"/>)}</div>
        <div className="form-grid">{field('Date', <input name="date" type="date" max={today} required defaultValue={row?.date || date}/>)}{field('Category', <input name="category" list="finance-categories" maxLength={80} required defaultValue={row?.category || 'Food'}/>)}</div>
        <datalist id="finance-categories">{categories.map(c => <option key={c}>{c}</option>)}<option>Income</option></datalist>
        {field('Note · optional', <input name="note" maxLength={500} defaultValue={row?.note} placeholder="Groceries, campus lunch, salary…"/>)}
        <div className="button-row"><button className="primary"><Plus size={16}/>{edit ? 'Save transaction' : 'Add transaction'}</button>{edit && <button type="button" className="text-link" onClick={() => setEdit(null)}>Cancel edit</button>}</div>
      </fieldset></form></section><section className="card"><h2>A budget with breathing room.</h2><p className="hint">Set the total you want to spend in {month}. Zero removes the target; it does not remove your records.</p>
      <form key={month} onSubmit={e => submit(e, 'budget')}><fieldset className="form-fields" disabled={busy}>{field('Expense budget · EUR', <input name="budget" type="number" min={0} max="10000000" step="0.01" required defaultValue={((s.finance.budgets[month] || 0) / 100).toFixed(2)}/>)}<button className="secondary"><Check size={16}/> Save monthly budget</button></fieldset></form>
      {totals.budget > 0 && <><div className="bar blue finance-bar"><span style={{ width: Math.min(100, totals.expenses / totals.budget * 100) + '%' }}/></div><p className={totals.remaining! < 0 ? 'capacity-warning' : 'hint'}>{totals.remaining! < 0 ? money(-totals.remaining!) + ' over this month’s expense budget.' : money(totals.expenses) + ' of ' + money(totals.budget) + ' spent.'}</p></>}
      <h3 className="panel-subhead">Where expenses went</h3><div className="category-list">{Array.from(new Set(rows.filter(t => t.type === 'expense').map(t => t.category))).map(c => <div key={c}><span>{c}</span><strong>{money(rows.filter(t => t.type === 'expense' && t.category === c).reduce((n, t) => n + t.amount, 0))}</strong></div>)}</div>{!totals.expenses && <p className="hint">Add an expense to see categories.</p>}
    </section></div>
    <section className="card"><div className="section-head"><h2>Transactions · {month}</h2><span className="count">{rows.length}</span></div>
      {rows.length ? rows.map(t => <div className="finance-row" key={t.id}><button className="transaction-copy" onClick={() => setEdit(t.id)}><strong>{t.note || t.category}</strong><small>{t.date} · {t.category} · Edit</small></button><strong className={t.type === 'income' ? 'income' : ''}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</strong><button className="icon-button" aria-label={'Delete transaction ' + (t.note || t.category)} disabled={busy} onClick={() => { if (confirm('Delete this transaction?')) change(d => { d.finance.transactions = d.finance.transactions.filter(x => x.id !== t.id); }); }}><Trash2 size={16}/></button></div>) : <p className="empty">No transactions recorded for this month.</p>}
    </section>
    <div className="two-columns"><section className="card"><h2>{goalEdit ? 'Edit savings goal' : 'Give your savings a purpose.'}</h2>
      <form key={goalEdit || 'new-goal'} onSubmit={e => submit(e, 'goal')}><fieldset className="form-fields" disabled={busy}>
        {field('Goal name', <input name="name" maxLength={100} required defaultValue={goal?.name} placeholder="Emergency buffer"/>)}<div className="form-grid">{field('Target · EUR', <input name="target" type="number" step="0.01" min="0.01" required defaultValue={goal ? (goal.target / 100).toFixed(2) : ''}/>)}{field('Saved so far · EUR', <input name="saved" type="number" step="0.01" min={0} required defaultValue={goal ? (goal.saved / 100).toFixed(2) : '0.00'}/>)}</div>
        <div className="button-row"><button className="primary">Save goal</button>{goalEdit && <button type="button" className="text-link" onClick={() => setGoalEdit(null)}>Cancel edit</button>}</div><p className="hint">Saved amounts are entered by you. They are independent of your income, expenses and monthly budget.</p>
      </fieldset></form></section><section className="card"><h2>Your savings goals</h2>{s.finance.goals.length ? s.finance.goals.map(g => <article className="savings-goal" key={g.id}><div className="section-head"><button className="text-link" onClick={() => setGoalEdit(g.id)}>{g.name}</button><button className="icon-button" aria-label={'Delete savings goal ' + g.name} disabled={busy} onClick={() => { if (confirm('Delete this savings goal?')) change(d => { d.finance.goals = d.finance.goals.filter(x => x.id !== g.id); }); }}><Trash2 size={16}/></button></div><strong>{money(g.saved)} <small>of {money(g.target)}</small></strong><div className="bar mint"><span style={{ width: Math.min(100, g.saved / g.target * 100) + '%' }}/></div></article>) : <p className="empty">Add a goal when you have something you want to save for.</p>}</section></div>
  </>;
}
