import type { KeyboardEvent } from 'react';

type Tab = { id: string; label: string; count?: number; warn?: boolean };

/** Page tabs that switch panels in place (the page keeps the tab in ?tab=). Left and Right move between them. */
export function Tabs(p: {
  label: string;
  tabs: Tab[];
  value: string;
  onChange: (id: string) => void;
}) {
  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = p.tabs[(i + step + p.tabs.length) % p.tabs.length];
    if (!next) return;
    p.onChange(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };
  return (
    <div className="vtabs" role="tablist" aria-label={p.label}>
      {p.tabs.map((t, i) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          className="vtab"
          role="tab"
          type="button"
          aria-selected={t.id === p.value}
          tabIndex={t.id === p.value ? 0 : -1}
          onClick={() => p.onChange(t.id)}
          onKeyDown={(e) => move(e, i)}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={`vtab-n${t.warn ? ' bad' : ''}`}>
              {t.count.toLocaleString('en-GB')}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
