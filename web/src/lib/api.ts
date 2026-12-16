/**
 * The API client. Every call sends the saved token in X-Auth-Token, wraps bodies in {"data": ...} and unwraps the
 * envelope, so pages deal only in data. Failures throw ApiFailure with the field errors of a 400.
 */
const TOKEN = 'sipp-token';

export type FieldErrors = Record<string, Record<string, { message: string }>>;

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly data: Record<string, unknown> = {},
  ) {
    super(message);
  }
  /** The first message for a field ("steps.2.code"), or undefined. */
  field(name: string): string | undefined {
    const rules = (this.data as FieldErrors)[name];
    return rules ? Object.values(rules)[0]?.message : undefined;
  }
}

export const token = {
  get: () => sessionValue(() => localStorage.getItem(TOKEN)),
  set: (t: string) => sessionValue(() => localStorage.setItem(TOKEN, t)),
  clear: () => sessionValue(() => localStorage.removeItem(TOKEN)),
};

function sessionValue<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null; // storage can be blocked; the person signs in each visit
  }
}

export type Page<T> = { data: T[]; next_start_key?: string };
type Method = 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE';

/** One call. Returns the whole envelope so list pages can read next_start_key. */
export async function call<T>(method: Method, path: string, data?: unknown) {
  const headers: Record<string, string> = {};
  const saved = token.get();
  if (saved) headers['x-auth-token'] = saved;
  if (data !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(path, {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify({ data }),
  });
  const body = await res.json().catch(() => ({ message: 'The server sent something unexpected' }));
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('sipp:signed-out'));
    throw new ApiFailure(
      res.status,
      body.message ?? `Request failed (${res.status})`,
      body.data ?? {},
    );
  }
  return body as { data: T; auth_token?: string; next_start_key?: string };
}

export const get = async <T>(path: string) => (await call<T>('GET', path)).data;

/** A file the API serves outside the envelope (a recording, a pcap), fetched with the token. */
export async function download(path: string): Promise<Blob> {
  const saved = token.get();
  const res = await fetch(path, { headers: saved ? { 'x-auth-token': saved } : {} });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) window.dispatchEvent(new Event('sipp:signed-out'));
    throw new ApiFailure(res.status, body.message ?? `Download failed (${res.status})`, {});
  }
  return res.blob();
}

/** Hand a downloaded file to the browser to save. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export const send = async <T>(method: Exclude<Method, 'GET'>, path: string, data?: unknown) =>
  (await call<T>(method, path, data)).data;

/** Words for an error a person can act on. */
export function explain(err: unknown): string {
  if (!(err instanceof ApiFailure))
    return 'Could not reach the server. Check the connection and try again.';
  if (err.status === 400) return 'Some fields need attention.';
  if (err.status === 403) return 'Only an admin can do that.';
  if (err.status === 404) return 'That no longer exists. It may have been deleted.';
  if (err.status === 409) return 'It is still in use.';
  return 'Something went wrong on the server. Try again.';
}
