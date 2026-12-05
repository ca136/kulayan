import {useEffect, useId, useRef} from 'react';
import {BRAND_CONFIG} from '~/config/brand';

export function SizeGuideDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isPointerOutside = (
    e: React.PointerEvent<HTMLDialogElement>,
    dialog: HTMLDialogElement,
  ) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="ui-modal"
      onClose={onClose}
      onPointerDown={(e) => {
        if (dialogRef.current) {
          pressedOutsideRef.current = isPointerOutside(e, dialogRef.current);
        }
      }}
      onPointerUp={(e) => {
        if (
          pressedOutsideRef.current &&
          dialogRef.current &&
          isPointerOutside(e, dialogRef.current)
        ) {
          dialogRef.current.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              Fit &amp; Measurements
            </p>
            <h1 id={titleId} className="mt-1 font-serif text-3xl font-semibold text-ink">
              Size Guide
            </h1>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close size guide"
            // eslint-disable-next-line jsx-a11y/no-autofocus -- native <dialog> initial focus target
            autoFocus
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-ink-muted transition hover:bg-linen hover:text-ink"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          {BRAND_CONFIG.sizeGuide.note}
        </p>

        <div className="mt-6 overflow-x-auto rounded-xl border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-linen text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">US</th>
                <th className="px-4 py-3">Bust</th>
                <th className="px-4 py-3">Waist</th>
                <th className="px-4 py-3">Hip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {BRAND_CONFIG.sizeGuide.rows.map((row) => (
                <tr key={row.size}>
                  <td className="px-4 py-3 font-semibold text-ink">{row.size}</td>
                  <td className="px-4 py-3 text-ink-muted">{row.us}</td>
                  <td className="px-4 py-3 text-ink-muted">{row.bust}</td>
                  <td className="px-4 py-3 text-ink-muted">{row.waist}</td>
                  <td className="px-4 py-3 text-ink-muted">{row.hip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}
