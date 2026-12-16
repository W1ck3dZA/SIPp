import type { ReactNode } from 'react';
import type { ApiFailure } from '../../lib/api';
import { METHODS, type Method } from '../../lib/types';

export type Ctx = { at: string; error: ApiFailure | null; media: string[]; labels: string[] };

export function Box(p: {
  label: string;
  name: string;
  ctx: Ctx;
  wide?: boolean;
  children: ReactNode;
}) {
  const err = p.ctx.error?.field(`${p.ctx.at}.${p.name}`);
  return (
    <label className={`sp-sf${p.wide ? ' sp-sf-wide' : ''}`}>
      <span className="fld-l">{p.label}</span>
      {p.children}
      {err && (
        <span className="fld-h sp-ferr" role="alert">
          {err}
        </span>
      )}
    </label>
  );
}

export function Check(p: {
  label: string;
  on?: boolean;
  set: (v: boolean) => void;
  title?: string;
}) {
  return (
    <label className="sp-check" title={p.title}>
      <input type="checkbox" checked={Boolean(p.on)} onChange={(e) => p.set(e.target.checked)} />{' '}
      {p.label}
    </label>
  );
}

export const MethodSelect = ({ value, set }: { value: Method; set: (m: Method) => void }) => (
  <select className="txt" value={value} onChange={(e) => set(e.target.value as Method)}>
    {METHODS.map((m) => (
      <option key={m}>{m}</option>
    ))}
  </select>
);

export const Code = ({ value, set }: { value: number; set: (n: number) => void }) => (
  <input
    className="txt"
    inputMode="numeric"
    value={Number.isNaN(value) ? '' : value}
    onChange={(e) => set(Number(e.target.value))}
  />
);

export function Jump(p: { ctx: Ctx; value?: string; set: (v: string | undefined) => void }) {
  if (!p.ctx.labels.length && !p.value) return null;
  return (
    <Box label="Then jump to" name="next" ctx={p.ctx}>
      <select
        className="txt"
        value={p.value ?? ''}
        onChange={(e) => p.set(e.target.value || undefined)}
      >
        <option value="">The next step</option>
        {p.ctx.labels.map((l) => (
          <option key={l}>{l}</option>
        ))}
      </select>
    </Box>
  );
}

export function Headers(p: { value?: string; set: (v: string | undefined) => void; ctx: Ctx }) {
  return (
    <Box label="Extra headers" name="headers" ctx={p.ctx} wide>
      <textarea
        className="txt txt-mono"
        rows={p.value ? 3 : 1}
        value={p.value ?? ''}
        placeholder="X-Test: [call_number]"
        onChange={(e) => p.set(e.target.value || undefined)}
        spellCheck={false}
      />
    </Box>
  );
}
