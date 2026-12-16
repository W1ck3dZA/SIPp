import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { call } from './api';

/**
 * A key-paged list: remembers the start key of each page visited so Previous works, and goes back to the first
 * page whenever the path (filters included) changes.
 */
export function usePaged<T>(
  key: unknown[],
  path: string,
  opts: { pageSize?: number; refetchInterval?: number } = {},
) {
  const size = opts.pageSize ?? 25;
  const [keys, setKeys] = useState<{ path: string; stack: string[] }>({ path, stack: [] });
  const stack = keys.path === path ? keys.stack : [];
  const start = stack.at(-1);
  const url = pageUrl(path, size, start);
  const q = useQuery({
    queryKey: [...key, path, start ?? ''],
    queryFn: () => call<T[]>('GET', url),
    placeholderData: keepPreviousData,
    refetchInterval: opts.refetchInterval,
  });
  const next = q.data?.next_start_key;
  const rows = q.data?.data ?? [];
  return {
    ...q,
    rows,
    page: stack.length,
    hasNext: Boolean(next),
    shown: shown(stack.length, size, rows.length),
    onNext: () => next && setKeys({ path, stack: [...stack, next] }),
    onPrev: () => setKeys({ path, stack: stack.slice(0, -1) }),
  };
}

function pageUrl(path: string, size: number, start?: string): string {
  const sep = path.includes('?') ? '&' : '?';
  const from = start ? `&start_key=${encodeURIComponent(start)}` : '';
  return `${path}${sep}page_size=${size}${from}`;
}

const shown = (page: number, size: number, count: number) =>
  count ? `Showing ${page * size + 1} to ${page * size + count}` : '';
