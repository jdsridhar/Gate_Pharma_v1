'use client';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
export default function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), titleId = useId(), close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const root = document.getElementById('app-shell');
    const wasInert = root?.inert || false; if (root) root.inert = true;
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close.current(); }
      if (event.key === 'Tab') {
        const elements = [...(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') || [])].filter(e => e.getClientRects().length > 0);
        const first = elements[0], last = elements.at(-1);
        if (!first) { event.preventDefault(); ref.current?.focus(); }
        else if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', handler);
    return () => { document.removeEventListener('keydown', handler); if (root) root.inert = wasInert; document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return createPortal(<div className="modal-overlay fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 p-4 flex items-start justify-center" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`modal-panel my-8 w-full ${wide ? 'max-w-4xl' : 'max-w-2xl'} rounded-2xl bg-white p-5 sm:p-8 shadow-xl outline-none`}>
      <div className="no-print flex items-center justify-between gap-4 mb-6"><h2 id={titleId} className="text-xl font-bold">{title}</h2><button aria-label={`Close ${title}`} onClick={onClose} className="rounded-lg border px-3 py-2">Close</button></div>{children}
    </div>
  </div>, document.body);
}
