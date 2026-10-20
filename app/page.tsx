import { redirect } from 'next/navigation';
import Tracker from './tracker';
import Setup from './setup';
import { createClient } from '../lib/supabase/server';
import { isConfigured, isOwner } from '../lib/supabase/config';
import { signOut } from './auth-actions';
export const dynamic = 'force-dynamic';
export default async function Home() {
  if (!isConfigured()) return <Setup />;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect('/login');
  if (!isOwner(user.email)) return <main className="auth-page"><section className="auth-card card">
    <h1>This space belongs to another account.</h1><p>Sign in with the owner email configured for this tracker.</p>
    <form action={signOut}><button className="primary">Sign out</button></form>
  </section></main>;
  return <Tracker />;
}
