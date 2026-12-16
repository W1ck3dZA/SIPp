import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Field } from '../../components/Field';
import type { ApiFailure } from '../../lib/api';
import { get } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { CallList, Credential } from '../../lib/types';
import type { RunForm, SetField } from './form';

type Props = { form: RunForm; set: SetField; error: ApiFailure | null };

/** "a, b and c". */
export const sentence = (parts: string[]) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? '');

/** The run settings each list column fills in, in plain words. */
export function fills(columns: string[]): string[] {
  const out: string[] = [];
  if (columns.includes('number')) out.push('the number to call');
  if (columns.includes('caller')) out.push('the caller');
  if (columns.includes('username') && columns.includes('password')) out.push('the login');
  return out;
}

export const useLists = () => {
  const { base } = useSession();
  return useQuery({ queryKey: ['lists'], queryFn: () => get<CallList[]>(`${base}/lists`) });
};

/** SIP domain, a saved login for digest auth, and a list that gives each call its own values. */
export function LoginFields({ form, set, error }: Props) {
  const { base } = useSession();
  const logins = useQuery({
    queryKey: ['credentials'],
    queryFn: () => get<Credential[]>(`${base}/credentials`),
  });
  return (
    <div className="sp-fields">
      <Field
        label="SIP domain"
        name="domain"
        error={error}
        optional
        hint="The realm the PBX expects, such as acme.pbx.example. Empty uses the host"
      >
        <input
          className="txt"
          value={form.domain}
          onChange={(e) => set('domain', e.target.value)}
          spellCheck={false}
        />
      </Field>
      <Field
        label="Login"
        name="credential_id"
        error={error}
        optional
        hint={
          <>
            Answers 401 and 407 challenges.{' '}
            <Link to="/logins" className="field-link">
              Manage logins
            </Link>
          </>
        }
      >
        <select
          className="txt"
          value={form.credential_id}
          onChange={(e) => set('credential_id', e.target.value)}
        >
          <option value="">None</option>
          {logins.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.username})
            </option>
          ))}
        </select>
      </Field>
      <ListFields form={form} set={set} error={error} />
    </div>
  );
}

/** The list, and how its rows are picked once one is chosen. */
function ListFields({ form, set, error }: Props) {
  const lists = useLists();
  const list = lists.data?.find((l) => l.id === form.list_id);
  const filled = list ? fills(list.columns) : [];
  return (
    <>
      <Field
        label="List"
        name="list_id"
        error={error}
        optional
        hint={
          list ? (
            `${list.row_count.toLocaleString('en-GB')} rows. Gives each call ${sentence(filled) || 'its [fieldN] values'}`
          ) : (
            <>
              One row per call.{' '}
              <Link to="/lists" className="field-link">
                Manage lists
              </Link>
            </>
          )
        }
      >
        <select
          className="txt"
          value={form.list_id}
          onChange={(e) => set('list_id', e.target.value)}
        >
          <option value="">None</option>
          {lists.data?.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      {list && (
        <Field
          label="Rows"
          name="list_order"
          error={error}
          hint={
            form.list_order === 'random'
              ? 'Each call picks a row'
              : 'Back to the top once every row is used'
          }
        >
          <select
            className="txt"
            value={form.list_order}
            onChange={(e) => set('list_order', e.target.value)}
          >
            <option value="sequential">In order</option>
            <option value="random">At random</option>
          </select>
        </Field>
      )}
    </>
  );
}
