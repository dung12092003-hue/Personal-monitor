import { z } from 'zod';

export const areaSchema = z.string().trim().min(1).max(80).refine(
  name => !['__proto__', 'prototype', 'constructor'].includes(name),
  'Choose a different topic name.',
);
export const defaultAreas = ['Finnish', 'Python', 'GIS', 'Spatial analysis'];
export const learningTopicsSchema = z.array(z.object({
  name: areaSchema, goal: z.string().max(2000), resources: z.string().max(5000),
})).max(100);
export function learningAreas(state: { settings: { weekly: Record<string, number> } }) {
  return Object.keys(state.settings.weekly);
}
export function validateNewTopic(name: string, existing: string[]) {
  const parsed = areaSchema.safeParse(name);
  if (!parsed.success) return 'Use a topic name between 1 and 80 characters.';
  if ([...existing, 'Life', 'Recovery'].some(a => a.toLocaleLowerCase() === name.trim().toLocaleLowerCase()))
    return 'That name is already in use. Choose another topic name.';
  if (existing.length >= 100) return 'You can keep up to 100 learning topics.';
  return null;
}
