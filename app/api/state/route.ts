import { createClient } from '../../../lib/supabase/server';
import { isConfigured, isOwner } from '../../../lib/supabase/config';
import { stateSchema } from '../../../lib/model';
import { z } from 'zod';
export const dynamic = 'force-dynamic';
const json = (body: unknown, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store' },
});
async function authenticate() {
  if (!isConfigured()) return { response: json({ error: 'Finish the Supabase setup before saving.' }, 503) };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { response: json({ error: 'Sign in to access your tracker.' }, 401) };
  if (!isOwner(user.email)) return { response: json({ error: 'This account does not own this tracker.' }, 403) };
  return { db, user };
}
export async function GET() {
  try {
    const auth = await authenticate(); if (auth.response) return auth.response;
    const { data, error } = await auth.db!.from('tracker_states').select('body, revision').eq('user_id', auth.user!.id).maybeSingle();
    if (error) throw error;
    return json({ state: data ? stateSchema.parse(data.body) : null, revision: data?.revision ?? 0 });
  } catch { return json({ error: 'Your saved data could not be loaded. Check your connection and database setup.' }, 503); }
}
export async function PUT(request: Request) {
  try {
    const auth = await authenticate(); if (auth.response) return auth.response;
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'Invalid origin.' }, 403);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4_000_000) return json({ error: 'Tracker is too large. Export a backup before removing old records.' }, 413);
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return json({ error: 'Invalid JSON request.' }, 400); }
    const parsed = z.object({ state: stateSchema, revision: z.number().int().min(0) }).safeParse(value);
    if (!parsed.success) return json({ error: 'Please check the values and try again.' }, 400);
    const { data, error } = await auth.db!.rpc('save_tracker_state', {
      p_state: parsed.data.state, p_revision: parsed.data.revision,
    });
    if (error?.code === '40001') return json({ error: 'Another device saved changes. Refresh your saved data, then retry this change.' }, 409);
    if (error || !Number.isSafeInteger(data)) throw error || new Error('Invalid revision');
    return json({ revision: data });
  } catch { return json({ error: 'Could not save. Your last saved data is safe; please retry.' }, 503); }
}
