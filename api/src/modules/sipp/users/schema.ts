import { validator } from '../../../core/api.js';
import type { UserInput, UserPatch } from './types.js';

type V = ReturnType<typeof validator>;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function checkEmail(v: V, email: string) {
  if (!email) v.add('email', 'required', 'Enter an email address');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    v.add('email', 'format', 'Enter a valid email address');
}

function checkRole(v: V, role: unknown) {
  if (role !== 'admin' && role !== 'user') v.add('priv_level', 'enum', 'Choose admin or user');
}

function checkPassword(v: V, password: string) {
  if (password.length < 10) v.add('password', 'minLength', 'Use at least 10 characters');
}

/** A new user: every field is required. */
export function parseInput(data: Record<string, unknown>): UserInput {
  const v = validator();
  const email = str(data.email).toLowerCase();
  const name = str(data.name);
  checkEmail(v, email);
  if (!name) v.add('name', 'required', 'Enter a name');
  checkRole(v, data.priv_level);
  checkPassword(v, typeof data.password === 'string' ? data.password : '');
  v.throw();
  return {
    email,
    name,
    priv_level: data.priv_level as UserInput['priv_level'],
    password: String(data.password),
  };
}

/** A change: only the fields sent are checked. */
export function parsePatch(data: Record<string, unknown>): UserPatch {
  const v = validator();
  const out: UserPatch = {};
  if ('email' in data) checkEmail(v, (out.email = str(data.email).toLowerCase()));
  if ('name' in data && !(out.name = str(data.name))) v.add('name', 'required', 'Enter a name');
  if ('priv_level' in data) {
    checkRole(v, data.priv_level);
    out.priv_level = data.priv_level as UserInput['priv_level'];
  }
  if ('password' in data)
    checkPassword(v, (out.password = typeof data.password === 'string' ? data.password : ''));
  if (typeof data.current_password === 'string') out.current_password = data.current_password;
  v.throw();
  return out;
}
