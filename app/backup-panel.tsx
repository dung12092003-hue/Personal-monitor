'use client';
import { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { State } from '../lib/model';
import { downloadBackup, readBackup } from '../lib/backups';
export default function BackupPanel({ state, busy, restore }: { state: State; busy: boolean; restore: (state: State) => Promise<boolean> }) {
  const [candidate, setCandidate] = useState<State | null>(null), [error, setError] = useState(''), [confirmed, setConfirmed] = useState(false), [notice, setNotice] = useState('');
  async function choose(file?: File) {
    setCandidate(null); setConfirmed(false); setError(''); setNotice('');
    if (!file) return;
    try {
      if (file.size > 4_000_000) throw new Error('Choose a JSON backup smaller than 4 MB.');
      setCandidate(readBackup(JSON.parse(await file.text())));
    } catch (e) { setError(e instanceof SyntaxError ? 'This file is not valid JSON.' : (e as Error).message); }
  }
  async function apply() {
    if (!candidate || !confirmed) return;
    downloadBackup(state);
    if (await restore(candidate)) { setCandidate(null); setConfirmed(false); setNotice('Backup restored. A copy of your previous data was downloaded first.'); }
  }
  return <section className="card backup-panel"><div className="section-head"><div><h2>Your data, under your control.</h2><p>Move your existing tracker data here, or keep a portable backup.</p></div><Download size={22}/></div>
    <div className="button-row"><button className="secondary" onClick={() => downloadBackup(state)}><Download size={16}/> Download backup</button>
      <label className={'secondary file-button ' + (busy ? 'disabled' : '')}><Upload size={16}/> Choose backup<input type="file" accept=".json,application/json" disabled={busy} onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/></label></div>
    {error && <p className="error" role="alert">{error}</p>}{notice && <p className="save-notice" role="status">{notice}</p>}
    {candidate && <div className="restore-preview"><h3>Review this backup before restoring</h3><p>Habits: {candidate.habits.length} · Practice logs: {candidate.sessions.length} · Workouts: {candidate.workouts.length} · Food entries: {candidate.meals.length} · Transactions: {candidate.finance.transactions.length} · Planned blocks: {candidate.growth.blocks.length}</p>
      <p className="hint">Your study checkmarks, vocabulary review, projects and skill evidence are included. A running timer is stopped during restore.</p>
      <label className="checkbox-label"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> Replace my current account data with this backup.</label>
      <div className="button-row"><button className="primary" disabled={busy || !confirmed} onClick={apply}>Restore reviewed backup</button><button className="text-link" onClick={() => setCandidate(null)}>Cancel</button></div>
    </div>}
    <p className="hint">Restoring replaces the account document; it does not merge records. Older Life OS JSON exports are supported. Files are checked before any account data changes.</p>
  </section>;
}
