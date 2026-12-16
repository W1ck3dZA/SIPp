import { useLayoutEffect, useRef, useState } from 'react';

/** The element's width in pixels, kept up to date, so charts draw at real size and text never scales. */
export function useWidth<T extends HTMLElement>(fallback = 600) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.round(el.getBoundingClientRect().width) || fallback);
    const watch = new ResizeObserver(([e]) => e && setWidth(Math.round(e.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, [fallback]);
  return [ref, width] as const;
}
