import { Leaf } from 'lucide-react';
export default function Setup() {
  return <main className="auth-page"><section className="auth-card card">
    <span className="brand-mark"><Leaf /></span><div className="eyebrow">DUNG LIFE OS</div>
    <h1>Your space is almost ready.</h1>
    <p>Connect your Supabase project and owner account using the deployment guide included with the source.</p>
    <p className="hint">Set the two public Supabase variables and OWNER_EMAIL, run the supplied database migration, then redeploy.</p>
    {process.env.NODE_ENV === 'development' && <a className="primary" href="/demo">Open a device-only preview</a>}
  </section></main>;
}
