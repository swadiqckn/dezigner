'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';

function duration(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}

interface Props {
  /** The file being made now, counted from 1. */
  current: number;
  total: number;
  onCancel: () => void;
}

/**
 * Covers the editor while files are being made: moving through the rows at the
 * same time would put the wrong row into a file.
 */
export default function BulkProgressOverlay({ current, total, onCancel }: Props) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const [cancelling, setCancelling] = useState(false);

  const done = Math.max(0, current - 1);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const timeLeft = done > 0 ? duration(((now - startedAt) / done) * (total - done)) : null;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', warn);
    };
  }, []);

  // The count shows on the browser tab too.
  useEffect(() => {
    const title = document.title;
    document.title = `(${done}/${total}) ${title}`;
    return () => {
      document.title = title;
    };
  }, [done, total]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bulk download progress"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/70 p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-slate-800 shadow-2xl space-y-3">
        <div className="flex items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <h2 className="text-sm font-bold">Downloading files</h2>
          <span className="ml-auto text-sm font-bold tabular-nums">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="h-3 overflow-hidden rounded-full bg-slate-200"
        >
          <div className="h-full rounded-full bg-indigo-600 transition-all duration-300" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-xs text-slate-600 tabular-nums">
          {done} of {total} done
          {timeLeft ? `, about ${timeLeft} left` : ''}
        </p>
        <p className="text-xs text-slate-500">Keep this tab open and in front until it finishes.</p>
        <button
          type="button"
          onClick={() => {
            setCancelling(true);
            onCancel();
          }}
          disabled={cancelling}
          className="w-full rounded-xl border border-slate-300 py-2 text-xs font-bold hover:bg-slate-100 disabled:opacity-50"
        >
          {cancelling ? 'Stopping…' : 'Cancel'}
        </button>
      </div>
    </div>,
    document.body,
  );
}
