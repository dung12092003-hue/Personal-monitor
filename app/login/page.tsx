import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase/server';
import { isConfigured, isOwner } from '../../lib/supabase/config';
import Setup from '../setup';
import Login from './sign-in';
export const dynamic = 'force-dynamic';
export default async function LoginPage() {
  if (!isConfigured()) return <Setup />;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (user && isOwner(user.email)) redirect('/');
  return <Login />;
}
