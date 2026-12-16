import { DEFAULT_CALLER } from '../engine/args.js';
import { ValidationError } from '../../../../core/api.js';
import type { CredentialService } from '../../credentials/service.js';
import type { ListService } from '../../lists/service.js';
import type { StoredList } from '../../lists/types.js';
import type { CallSettings } from '../types.js';

/** What a calling run hands SIPp besides its settings: the injection file and the login's password. */
export type Prepared = { settings: CallSettings; list?: StoredList; password?: string };
export type PrepareDeps = { credentials: CredentialService; lists: ListService };

const invalid = (field: string, rule: string, message: string) =>
  new ValidationError({ [field]: { [rule]: { message } } });

const has = (list: StoredList | undefined, column: string) =>
  Boolean(list && list.columns.includes(column));
export const listLogins = (list?: StoredList) => has(list, 'username') && has(list, 'password');

/** The chosen login and list, refusing a login when the list brings its own. */
function chosen(d: PrepareDeps, s: CallSettings) {
  const credential = s.credential_id ? d.credentials.forRun(s.credential_id) : undefined;
  const list = s.list_id ? d.lists.forRun(s.list_id) : undefined;
  if (credential && listLogins(list))
    throw invalid('credential_id', 'rejected', 'The list has its own logins: choose no login here');
  if (!s.number && !has(list, 'number'))
    throw invalid(
      'number',
      'required',
      'Enter the number to call, or choose a list with a number column',
    );
  return { credential, list };
}

/** Fill in the chosen login and list, keeping their names on the run, and default the caller. */
export function prepare(d: PrepareDeps, s: CallSettings): Prepared {
  const { credential, list } = chosen(d, s);
  const settings: CallSettings = {
    ...s,
    caller: s.caller || credential?.username || DEFAULT_CALLER,
  };
  if (credential)
    Object.assign(settings, { credential_name: credential.name, auth_user: credential.username });
  if (list)
    Object.assign(settings, {
      list_name: list.name,
      list_columns: list.columns,
      list_rows: list.rows.length,
    });
  return { settings, list, password: credential?.password };
}

/** Stop a run that would send empty values: [fieldN] needs a list that long, and auth needs a login. */
export function checkNeeds(xml: string, p: Prepared): void {
  const used = [...xml.matchAll(/\[field(\d+)/g)].map((m) => Number(m[1]));
  const columns = p.list?.columns.length ?? 0;
  if (used.length && Math.max(...used) >= columns) {
    throw invalid(
      'list_id',
      'required',
      p.list
        ? `The scenario uses [field${Math.max(...used)}]; this list has ${columns} columns`
        : 'The scenario uses [field0] and on: choose a list for those values',
    );
  }
  if (/\[authentication(?![^\]]*password=)/.test(xml) && !p.password && !listLogins(p.list))
    throw invalid(
      'credential_id',
      'required',
      'The scenario answers auth challenges: choose a login',
    );
}

/** Point [service], [caller] and [authentication] at the list's columns, so each call takes its own row. */
export function useListColumns(xml: string, list?: StoredList): string {
  if (!list) return xml;
  const col = (name: string) => list.columns.indexOf(name);
  const field = (name: string) => `[field${col(name)}]`;
  let out = xml;
  if (col('number') >= 0) out = out.replaceAll('[service]', field('number'));
  if (col('caller') >= 0) out = out.replaceAll('[caller]', field('caller'));
  else if (col('username') >= 0) out = out.replaceAll('[caller]', field('username'));
  if (listLogins(list)) {
    const auth = `[authentication username=${field('username')} password=${field('password')}]`;
    out = out.replaceAll('[authentication]', auth);
  }
  return out;
}

/** SIPp's injection file: how to pick rows, then one row per line, separated by semicolons. */
export const injectFile = (list: StoredList, order: CallSettings['list_order']) =>
  [order === 'random' ? 'RANDOM' : 'SEQUENTIAL', ...list.rows.map((r) => r.join(';')), ''].join(
    '\n',
  );
