import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';

/**
 * A small modal form (one or two fields, one action) on a native <dialog>: focus goes to the first field and back
 * to the opener, Escape and the backdrop close it, Enter submits.
 */
export function ModalForm(p: {
  title: string;
  body?: ReactNode;
  open: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
  action: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.open && !d.open) d.showModal();
    if (!p.open && d.open) d.close();
  }, [p.open]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    p.onSubmit();
  };
  return (
    <dialog
      className="modal"
      ref={ref}
      onClose={p.onClose}
      onClick={(e) => e.target === ref.current && p.onClose()}
      aria-label={p.title}
    >
      <form className="modal-in" onSubmit={submit} noValidate>
        <h2 className="modal-title">{p.title}</h2>
        {p.body && <p className="modal-body">{p.body}</p>}
        <div className="modal-fields">{p.children}</div>
        <div className="modal-act">
          {p.action}
          <button className="btn o" type="button" onClick={p.onClose}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
