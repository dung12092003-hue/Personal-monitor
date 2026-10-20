import { initialState, stateSchema } from './model';
// Used only by the development-only /demo page. Never talks to the account API.
export async function previewRequest(init: RequestInit = {}) {
  const key = 'dung-life-os-development-preview';
  const raw = localStorage.getItem(key);
  const current = raw ? JSON.parse(raw) : { state: initialState(), revision: 0 };
  if (init.method === 'PUT') {
    const request = JSON.parse(String(init.body));
    if (request.revision !== current.revision) throw new Error('Another preview tab saved changes. Refresh, then retry.');
    const state = stateSchema.parse(request.state), revision = current.revision + 1;
    localStorage.setItem(key, JSON.stringify({ state, revision }));
    return { revision };
  }
  return { state: stateSchema.parse(current.state), revision: current.revision };
}
