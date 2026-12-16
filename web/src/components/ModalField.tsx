import type { ReactNode } from 'react';
import { ApiFailure, explain } from '../lib/api';

/** A field in a modal form: its label, the control, and its error from the API or a hint. */
export function ModalField(p: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const text = p.error || p.hint;
  return (
    <label className="field">
      <span>{p.label}</span>
      {p.children}
      {text && <span className={p.error ? 'fld-h sp-ferr' : 'fld-h'}>{text}</span>}
    </label>
  );
}

/** A failure that isn't about one field (a 400 shows beside its fields instead). */
export function FormError({ error }: { error: Error | null }) {
  if (!error || (error instanceof ApiFailure && error.status === 400)) return null;
  return (
    <p className="err" role="alert">
      {explain(error)}
    </p>
  );
}
