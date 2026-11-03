'use client';
import { useEffect, useRef, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { newWorld, worldSchema, type World, type Commit } from '../../reference/my-world/model';
import { ProfileForm, WorldHome } from './world-home';

const demoKey = 'my-world-reference.demo.v1';
type Document = { world: World | null; revision: number };
const empty: Document = { world: null, revision: 0 };
const conflict = 'Another tab or device saved first. Reload the saved version before trying again.';
function readDemo(): Document {
  const raw = localStorage.getItem(demoKey);
  if (!raw) return empty;
  const data = JSON.parse(raw);
  if (!Number.isSafeInteger(data.revision) || data.revision < 1)
    throw new Error('Could not read the saved demo.');
  return { world: worldSchema.parse(data.world), revision: data.revision };
}
export default function ReferenceApp({ demo = false }: { demo?: boolean }) {
  const [db, setDb] = useState<SupabaseClient | null>(null),
    [user, setUser] = useState<string | null>(null),
    [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState('');
  useEffect(() => {
    if (demo) return;
    const url = process.env.NEXT_PUBLIC_MY_WORLD_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_MY_WORLD_SUPABASE_KEY;
    if (!url || !key) {
      setReady(true);
      return;
    }
    const client = createClient(url, key, { auth: { storageKey: 'my-world-reference.auth.v1' } });
    setDb(client);
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.id ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [demo]);
  if (demo) return <Workspace key="demo" demo />;
  if (!ready)
    return (
      <main className="mw-frame">
        <p role="status">Opening your world…</p>
      </main>
    );
  if (!db)
    return (
      <main className="mw-frame mw-welcome">
        <small>MY WORLD / REFERENCE EDITION</small>
        <h1>A planner you can make your own.</h1>
        <p>
          Try the editable demo on this device. Account mode is available when a separate pilot database
          is configured.
        </p>
        <a className="mw-primary" href="/my-world/demo">
          Try the demo →
        </a>
      </main>
    );
  if (!user) return <Auth db={db} />;
  return (
    <>
      <Workspace key={user} db={db} user={user} />
      <footer className="mw-frame">
        <button
          onClick={async () => {
            const { error } = await db.auth.signOut({ scope: 'local' });
            if (error) setAuthError('Sign-out failed. Please retry.');
          }}
        >
          Sign out
        </button>
        {authError && <p role="alert">{authError}</p>}
      </footer>
    </>
  );
}
function Auth({ db }: { db: SupabaseClient }) {
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      email = String(f.get('email')).trim(),
      password = String(f.get('password'));
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = signup
        ? await db.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: location.origin + '/my-world' }
          })
        : await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (signup && !data.session) setMessage('Check your email for a confirmation link, then sign in.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not reach the sign-in service.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mw-frame mw-welcome">
      <small>MY WORLD / PERSONAL PLANNER</small>
      <h1>{signup ? 'Start your world' : 'Welcome back'}</h1>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={signup ? 8 : 1}
              required
              autoComplete={signup ? 'new-password' : 'current-password'}
            />
          </label>
          <button className="mw-primary">{signup ? 'Create account' : 'Sign in'}</button>
        </fieldset>
      </form>
      <button
        onClick={() => {
          setSignup(!signup);
          setMessage('');
        }}
      >
        {signup ? 'Use an existing account' : 'Create an account'}
      </button>
      {message && <p role="status">{message}</p>}
      <p>
        <a href="/my-world/demo">Explore the browser demo</a>
      </p>
    </main>
  );
}
function Workspace({ demo = false, db, user }: { demo?: boolean; db?: SupabaseClient; user?: string }) {
  const [doc, setDoc] = useState<Document | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0);
  const lock = useRef(false),
    live = useRef(true);
  useEffect(() => {
    live.current = true;
    let ignore = false;
    setDoc(null);
    setError('');
    async function load() {
      try {
        let record: Document;
        if (demo) record = readDemo();
        else {
          const { data, error } = await db!
            .from('my_world_profiles')
            .select('body,revision')
            .eq('user_id', user!)
            .maybeSingle();
          if (error) throw error;
          record = data ? { world: worldSchema.parse(data.body), revision: data.revision } : empty;
        }
        if (!ignore) setDoc(record);
      } catch {
        if (!ignore) setError('Your world could not be loaded. Check the connection and try again.');
      }
    }
    void load();
    return () => {
      ignore = true;
      live.current = false;
    };
  }, [db, user, demo, reload]);
  async function save(candidate: World) {
    if (!doc || lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const parsed = worldSchema.safeParse(candidate);
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const world = parsed.data;
      let revision: number;
      if (demo) {
        const write = () => {
          if (readDemo().revision !== doc.revision) throw new Error(conflict);
          const next = doc.revision + 1;
          localStorage.setItem(demoKey, JSON.stringify({ world, revision: next }));
          return next;
        };
        revision = navigator.locks ? await navigator.locks.request(demoKey, write) : write();
      } else {
        const { data, error } = await db!.rpc('save_my_world', {
          p_body: world,
          p_revision: doc.revision,
          p_expected_user: user
        });
        if (error)
          throw new Error(
            error.code === '40001'
              ? conflict
              : 'Could not save this change. Please check your connection.'
          );
        if (!Number.isSafeInteger(data))
          throw new Error('Could not verify the save. Reload the saved version.');
        revision = data;
      }
      if (live.current) setDoc({ world, revision });
      return true;
    } catch (e) {
      if (live.current) setError(e instanceof Error ? e.message : 'Could not save.');
      return false;
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  const change: Commit = async (edit) => {
    if (!doc?.world) return false;
    const next = structuredClone(doc.world);
    edit(next);
    return save(next);
  };
  return (
    <main className="mw-frame">
      {demo && <p className="mw-demo">Reference demo · saved in this browser only</p>}
      {error && (
        <div role="alert" className="mw-error">
          {error}{' '}
          <button disabled={busy} onClick={() => setReload((x) => x + 1)}>
            Reload saved version
          </button>
        </div>
      )}
      {!doc ? (
        !error && <p role="status">Loading…</p>
      ) : doc.world ? (
        <WorldHome world={doc.world} change={change} busy={busy} />
      ) : (
        <ProfileForm busy={busy} onSave={(p) => save(newWorld(p))} />
      )}
    </main>
  );
}
