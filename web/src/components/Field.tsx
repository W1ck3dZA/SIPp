import type { ReactNode } from 'react';
import type { ApiFailure } from '../lib/api';

/** A labelled admin field with its hint and its error from the last save, read by name from the API's 400. */
export function Field(p: {
  label: string;
  name: string;
  error?: ApiFailure | null;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
}) {
  const err = p.error?.field(p.name);
  return (
    <label className="fld">
      <span className="fld-l">
        {p.label}
        {p.optional && <em className="opt"> optional</em>}
      </span>
      {p.children}
      {err ? (
        <span className="fld-h sp-ferr" role="alert">
          {err}
        </span>
      ) : (
        p.hint && <span className="fld-h">{p.hint}</span>
      )}
    </label>
  );
}
