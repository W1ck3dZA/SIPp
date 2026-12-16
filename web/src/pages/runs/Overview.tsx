import { REASONS } from '../../lib/reasons';
import type { CallSettings, RunDetail } from '../../lib/types';
import { RunQualityCard } from './Quality';

/** Final responses, call quality, why calls failed, the settings, and the exact command, for copying into a terminal. */
export function Overview({ run }: { run: RunDetail }) {
  return (
    <div className="dp-grid">
      <Codes codes={run.codes} pings={run.pings_answered ?? 0} />
      <RunQualityCard quality={run.quality ?? null} calls={run.call_count} />
      <Failures failures={run.stats?.failures ?? {}} />
      <Settings run={run} />
      <section className="dp-card">
        <h3 className="dp-h">Command</h3>
        <p className="s sp-tight">Run from the run's own folder, where its logs are written.</p>
        <Command text={run.command} />
      </section>
    </div>
  );
}

function Codes({ codes, pings }: { codes: Record<string, number>; pings: number }) {
  const rows = Object.entries(codes).sort(([a], [b]) => a.localeCompare(b));
  return (
    <section className="dp-card">
      <h3 className="dp-h">Final responses</h3>
      {pings > 0 && (
        <p className="s sp-tight">
          Also answered {pings.toLocaleString('en-GB')} OPTIONS {pings === 1 ? 'ping' : 'pings'}{' '}
          with 200 OK. Pings are not counted as calls.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="s sp-tight">No calls logged yet.</p>
      ) : (
        <table className="rtable sp-table">
          <thead>
            <tr>
              <th>Response</th>
              <th className="num">Calls</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([code, n]) => (
              <tr key={code}>
                <td className="rt-title" data-label="Response">
                  {code === 'none' ? 'No final response' : `${code} ${REASONS[Number(code)] ?? ''}`}
                </td>
                <td className="num" data-label="Calls">
                  {n.toLocaleString('en-GB')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const FAILURE_WORDS: Record<string, string> = {
  unexpected_message: 'A message the scenario did not expect',
  call_rejected: 'Rejected by the far end',
  max_udp_retrans: 'No answer after retransmitting',
  timeout_on_recv: 'Waited too long for a message',
  timeout_on_send: 'Could not send in time',
  cmd_not_sent: 'A command could not be sent',
  regexp_doesnt_match: 'A captured header did not match',
  regexp_hdr_not_found: 'A header to capture was missing',
  outbound_congestion: 'Too many calls at once for the network',
  call_rejected_by_rtp: 'Media failed',
};

function Failures({ failures }: { failures: Record<string, number> }) {
  const rows = Object.entries(failures);
  return (
    <section className="dp-card">
      <h3 className="dp-h">Why calls failed</h3>
      {rows.length === 0 ? (
        <p className="s sp-tight">No failures.</p>
      ) : (
        <dl className="kv sp-kv">
          {rows.map(([k, n]) => [
            <dt key={`${k}t`}>{n.toLocaleString('en-GB')}</dt>,
            <dd key={`${k}d`}>{FAILURE_WORDS[k] ?? k.replace(/_/g, ' ')}</dd>,
          ])}
        </dl>
      )}
    </section>
  );
}

type Rows = [string, string | number][];

/** Who the calls came from: a list's caller or username column wins over the setting. */
function callerOf(s: CallSettings): string {
  const cols = s.list_columns ?? [];
  if (cols.includes('caller')) return 'From the list';
  if (cols.includes('username')) return "The list's usernames";
  return s.caller;
}

/** A calling run's settings; the domain, login and list only when they were used. */
function callRows(s: CallSettings): Rows {
  const order = s.list_order === 'random' ? 'at random' : 'in order';
  return [
    ['Host', `${s.target_host}:${s.target_port}`],
    ...((s.domain ? [['SIP domain', s.domain]] : []) as Rows),
    ...((s.number ? [['Number', s.number]] : []) as Rows),
    ['Caller', callerOf(s)],
    ...((s.credential_name ? [['Login', `${s.credential_name} (${s.auth_user})`]] : []) as Rows),
    ...((s.list_name ? [['List', `${s.list_name}, ${s.list_rows} rows ${order}`]] : []) as Rows),
    ['Transport', s.transport.toUpperCase()],
    ['Rate', `${s.rate} a second`],
    ['Calls', s.total_calls],
    ['At once', s.max_concurrent],
    ['Stop after', `${s.max_duration_s} s`],
  ];
}

function Settings({ run }: { run: RunDetail }) {
  const s = run.settings;
  const rows: Rows =
    'target_host' in s
      ? callRows(s)
      : [
          ['Port', s.listen_port],
          ['Transport', s.transport.toUpperCase()],
          ['Calls', s.total_calls || 'Until stopped'],
          ['Stop after', `${s.max_duration_s} s`],
        ];
  return (
    <section className="dp-card">
      <h3 className="dp-h">Settings</h3>
      <dl className="kv sp-kv">
        {rows.map(([k, v]) => [<dt key={`${k}t`}>{k}</dt>, <dd key={`${k}d`}>{v}</dd>])}
        {run.exit_code !== null && [<dt key="et">Exit code</dt>, <dd key="ed">{run.exit_code}</dd>]}
      </dl>
    </section>
  );
}

/** Each argument stays on one line; the text copies exactly as written. */
function Command({ text }: { text: string }) {
  const parts = text.split(' ');
  return (
    <pre className="sp-pre sp-cmd txt-mono">
      {parts.map((part, i) => (
        <span key={i}>
          <span className="sp-arg">{part}</span>
          {i < parts.length - 1 ? ' ' : ''}
        </span>
      ))}
    </pre>
  );
}
