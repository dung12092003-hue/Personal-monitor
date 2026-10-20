import { z } from 'zod';
const cents = z.number().int().min(0).max(1_000_000_000);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v);
export const financeSchema = z.object({
  currency: z.literal('EUR'),
  budgets: z.record(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), cents),
  transactions: z.array(z.object({
    id: z.string().min(1).max(100), date: day, type: z.enum(['income', 'expense']),
    amount: cents.refine(v => v > 0), category: z.string().min(1).max(80), note: z.string().max(500),
  })).max(50000),
  goals: z.array(z.object({ id: z.string().min(1).max(100), name: z.string().min(1).max(100), target: cents.refine(v => v > 0), saved: cents })).max(100),
});
export type FinanceState = z.infer<typeof financeSchema>;
export const createFinance = (): FinanceState => ({ currency: 'EUR', budgets: {}, transactions: [], goals: [] });
export function parseCents(value: string) {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized)) throw new Error('Enter an amount with up to two decimal places.');
  const [whole, fraction = ''] = normalized.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (result > 1_000_000_000) throw new Error('This amount exceeds the supported limit.');
  return result;
}
export const money = (amount: number) => new Intl.NumberFormat('en-FI', { style: 'currency', currency: 'EUR' }).format(amount / 100);
export function monthTotals(finance: FinanceState, month: string) {
  const rows = finance.transactions.filter(t => t.date.slice(0, 7) === month);
  const income = rows.filter(t => t.type === 'income').reduce((n, t) => n + t.amount, 0);
  const expenses = rows.filter(t => t.type === 'expense').reduce((n, t) => n + t.amount, 0);
  const budget = finance.budgets[month] || 0;
  return { income, expenses, net: income - expenses, budget, remaining: budget ? budget - expenses : null };
}
