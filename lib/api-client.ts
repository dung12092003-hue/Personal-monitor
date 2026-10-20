/** An auth redirect is a page navigation, never tracker JSON. */
export class SignInRequiredError extends Error {
  constructor(message = 'Please sign in with the ChatGPT account that owns this tracker.') {
    super(message);
    this.name = 'SignInRequiredError';
  }
}

export async function readApiResponse(response: Response): Promise<Record<string, unknown>> {
  if (response.type === 'opaqueredirect' || response.redirected ||
      (response.status >= 300 && response.status < 400) || response.status === 401 || response.status === 403) {
    throw new SignInRequiredError();
  }
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.ok && contentType.includes('text/html')) throw new SignInRequiredError();
    throw new Error(`The tracker service returned an unexpected response${response.status ? ` (${response.status})` : ''}. Please try again.`);
  }
  let data: unknown;
  try { data = await response.json(); }
  catch { throw new Error('The tracker service returned incomplete data. Please try again.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The tracker service returned incomplete data. Please try again.');
  }
  const result = data as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof result.error === 'string' ? result.error : 'Could not complete the request. Please try again.');
  }
  if (!Number.isSafeInteger(result.revision) || Number(result.revision) < 0) {
    throw new Error('The tracker service returned incomplete data. Please try again.');
  }
  return result;
}

export async function trackerRequest(init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  const response = await fetch('/api/state', {
    ...init, headers, credentials: 'same-origin', cache: 'no-store', redirect: 'manual',
  });
  return readApiResponse(response);
}
