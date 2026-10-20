'use server';
import { redirect } from 'next/navigation';
import { createClient } from '../lib/supabase/server';
import { isConfigured } from '../lib/supabase/config';
export async function signOut() {
  if (isConfigured()) await (await createClient()).auth.signOut({ scope: 'local' });
  redirect('/login');
}
