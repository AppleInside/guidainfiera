'use client';

import { useEffect } from 'react';

const undoDurationMs = 7000;

/** The live region is always present, so screen readers announce the text when it appears. */
export function UndoToast({ notice, onUndo, onClose }: {
  notice: { id: number; text: string } | null;
  onUndo: () => void;
  onClose: () => void;
}) {
  const id = notice?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = window.setTimeout(onClose, undoDurationMs);
    return () => window.clearTimeout(timer);
    // The timer belongs to the notice, not to the render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return (
    <div role="status">
      {notice && (
        <div className="undo-toast" data-testid="toast-undo">
          <span>{notice.text}</span>
          <button type="button" data-testid="button-undo" onClick={onUndo}>Annulla</button>
        </div>
      )}
    </div>
  );
}
