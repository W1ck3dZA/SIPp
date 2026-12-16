import { validator } from '../../../core/api.js';
import type { CredentialInput } from './types.js';

/** SIP user parts allow more than numbers: letters, digits and the unreserved marks. */
const USERNAME = /^[A-Za-z0-9._~!$&'()*+,;=%-]{1,64}$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

type Raw = Record<string, unknown>;

/** The sent value, or on a change the stored one when the field was not sent. */
const sent = (data: Raw, field: keyof CredentialInput, current?: CredentialInput) =>
  field in data || !current ? str(data[field]) : current[field];

/** Check a credential. On a change (patch), missing fields keep their stored values, given in `current`. */
export function parseCredential(data: Raw, current?: CredentialInput): CredentialInput {
  const v = validator();
  const name = sent(data, 'name', current).slice(0, 80);
  const username = sent(data, 'username', current);
  const typed = typeof data.password === 'string' ? data.password : '';
  const password = typed || (current?.password ?? '');
  if (!name)
    v.add('name', 'required', 'Give the login a name, such as the extension it belongs to');
  if (!USERNAME.test(username))
    v.add('username', 'pattern', 'Use the SIP username: letters, digits, . _ - and similar');
  checkPassword(v, password);
  v.throw();
  return { name, username, password };
}

function checkPassword(v: ReturnType<typeof validator>, password: string) {
  if (!password) v.add('password', 'required', 'Enter the password');
  else if (password.length > 128 || /[\r\n"]/.test(password))
    v.add('password', 'pattern', 'Use up to 128 characters, without quotes or line breaks');
}
