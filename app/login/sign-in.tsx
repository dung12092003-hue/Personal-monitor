'use client';
import { useState } from 'react';
import { Leaf, ArrowRight } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
export default function Login() {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try {
      const { error } = await createClient().auth.signInWithPassword({
        email: String(form.get('email')).trim(), password: String(form.get('password')),
      });
      if (error) throw error;
      window.location.assign('/');
    } catch { setError('Could not sign in. Check your email and password, then try again.'); setBusy(false); }
  }
  return <main className="auth-page"><section className="auth-card card">
    <span className="brand-mark"><Leaf /></span><div className="eyebrow">YOUR LIFE, ONE SMALL STEP</div>
    <h1>Welcome back.</h1><p>A quiet place to build the life you want.</p>
    <form onSubmit={submit}><fieldset className="form-fields" disabled={busy}>
      <label className="field"><span>Email</span><input name="email" type="email" autoComplete="username" required /></label>
      <label className="field"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary wide">{busy ? 'Signing in…' : 'Open my space'}<ArrowRight size={17}/></button>
    </fieldset></form>
    <p className="hint">Your session stays signed in on this browser and refreshes automatically. Sign in once on each device.</p>
  </section></main>;
}
