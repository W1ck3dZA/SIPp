import { explain } from '../lib/api';

/** What a page shows while its data loads or when it could not be loaded. */
export function Loading({ error, retry }: { error?: unknown; retry?: () => void }) {
  if (error) {
    return (
      <div className="err" role="alert">
        {explain(error)}{' '}
        {retry && (
          <button className="linkbtn" type="button" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    );
  }
  return <div className="spinner sp-center" role="status" aria-label="Loading" />;
}
