import { z } from 'zod';
import {areaSchema} from './learning';
import {plannerSourceSchema} from './day-planner-schema';
import type { State } from './model';
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v);
const text = z.string().max(2000);
export const blockAreas = ['Finnish', 'Python', 'GIS', 'Spatial analysis', 'Life', 'Recovery'] as const;
export const blockSchema = z.object({
  id: z.string().min(1).max(100), date: day, title: text.min(1),
  start: z.number().int().min(0).max(1439), minutes: z.number().int().min(1).max(720),
  area: areaSchema, done: z.boolean(), planner: plannerSourceSchema.optional(),
}).refine(b => b.start + b.minutes <= 1440, 'A block must finish within its calendar day.');
export const growthSchema = z.object({
  days: z.record(day, z.object({
    capacity: z.number().int().min(0).max(1440), mode: z.enum(['normal', 'busy', 'minimum']),
    priorities: z.array(z.string().max(300)).max(3), minimum: z.string().max(500),
  })),
  blocks: z.array(blockSchema).max(10000),
  reviews: z.record(day, z.object({ wins: text, friction: text, next: text, updated: z.string().datetime() })),
  focus: z.array(z.object({
    id: z.string().min(1).max(100), date: day, minutes: z.number().int().min(1).max(1440),
    planned: z.number().int().min(1).max(240), distractions: z.number().int().min(0).max(10000), reflection: text,
  })).max(20000),
});
export type GrowthState = z.infer<typeof growthSchema>;
export const createGrowth = (): GrowthState => ({ days: {}, blocks: [], reviews: {}, focus: [] });
export function monday(date: string) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
export function focusMinutes(blocks: GrowthState['blocks']) {
  return blocks.filter(b => b.area !== 'Life' && b.area !== 'Recovery').reduce((n, b) => n + b.minutes, 0);
}
export function overlaps(block: GrowthState['blocks'][number], blocks: GrowthState['blocks']) {
  return blocks.some(b => b.id !== block.id && b.date === block.date && b.start < block.start + block.minutes && block.start < b.start + b.minutes);
}
export function dayCapacity(s: State, date: string) {
  const plan = s.growth.days[date];
  const planned = focusMinutes(s.growth.blocks.filter(b => b.date === date));
  return { plan, planned, remaining: plan ? plan.capacity - planned : null };
}
export const clockTime = (minutes: number) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');


