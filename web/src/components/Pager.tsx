/** Previous and Next for key-paged lists. The API pages by key, so there are no page numbers to jump to. */
export function Pager(p: {
  page: number;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  shown: string;
}) {
  if (p.page === 0 && !p.hasNext) return null;
  return (
    <div className="sp-pager">
      <span className="s">{p.shown}</span>
      <div className="sp-pager-act">
        <button className="pb pb-sm" type="button" disabled={p.page === 0} onClick={p.onPrev}>
          Previous
        </button>
        <button className="pb pb-sm" type="button" disabled={!p.hasNext} onClick={p.onNext}>
          Next
        </button>
      </div>
    </div>
  );
}
