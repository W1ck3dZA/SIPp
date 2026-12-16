import type { AnswerSettings, CallSettings, ListOrder, Run } from '../../lib/types';

/** The new-run form keeps every field as text while it is edited; the API checks the values. */
export type RunForm = Record<
  | 'transport'
  | 'target_host'
  | 'target_port'
  | 'number'
  | 'caller'
  | 'rate'
  | 'total_calls'
  | 'max_concurrent'
  | 'max_duration_s'
  | 'listen_port'
  | 'answer_calls'
  | 'domain'
  | 'credential_id'
  | 'list_id'
  | 'list_order',
  string
>;
export type SetField = (name: keyof RunForm, value: string) => void;

export const EMPTY: RunForm = {
  transport: 'udp',
  target_host: '',
  target_port: '5060',
  number: '',
  caller: '',
  rate: '1',
  total_calls: '1',
  max_concurrent: '10',
  max_duration_s: '300',
  listen_port: '5080',
  answer_calls: '0',
  domain: '',
  credential_id: '',
  list_id: '',
  list_order: 'sequential',
};

/** Start from an earlier run's settings ("Run again"). */
export function fromRun(r: Run): RunForm {
  const s = r.settings;
  if ('target_host' in s) {
    const { transport, target_host, number, caller } = s;
    const nums = {
      target_port: s.target_port,
      rate: s.rate,
      total_calls: s.total_calls,
      max_concurrent: s.max_concurrent,
      max_duration_s: s.max_duration_s,
    };
    const extras = {
      domain: s.domain ?? '',
      credential_id: s.credential_id ?? '',
      list_id: s.list_id ?? '',
      list_order: s.list_order ?? 'sequential',
      // A caller filled in by default or from the login is not something the person typed.
      caller: caller === 'sipp' || caller === 'ladder' || caller === s.auth_user ? '' : caller,
    };
    return { ...EMPTY, transport, target_host, number, ...text(nums), ...extras };
  }
  return {
    ...EMPTY,
    transport: s.transport,
    ...text({
      listen_port: s.listen_port,
      answer_calls: s.total_calls,
      max_duration_s: s.max_duration_s,
    }),
  };
}

const text = (o: Record<string, number>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)]));
const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

export function callSettings(f: RunForm): Partial<CallSettings> {
  return {
    transport: f.transport as CallSettings['transport'],
    target_host: f.target_host.trim(),
    target_port: num(f.target_port),
    number: f.number.trim(),
    caller: f.caller.trim(),
    rate: num(f.rate),
    total_calls: num(f.total_calls),
    max_concurrent: num(f.max_concurrent),
    max_duration_s: num(f.max_duration_s),
    domain: f.domain.trim(),
    credential_id: f.credential_id || null,
    list_id: f.list_id || null,
    list_order: f.list_order as ListOrder,
  };
}

export function answerSettings(f: RunForm): Partial<AnswerSettings> {
  return {
    transport: f.transport as AnswerSettings['transport'],
    listen_port: num(f.listen_port),
    total_calls: num(f.answer_calls),
    max_duration_s: num(f.max_duration_s),
  };
}
