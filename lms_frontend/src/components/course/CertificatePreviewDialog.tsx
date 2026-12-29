import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface CertificatePreviewDialogProps {
  title: string;
  description: string;
  onDismiss: () => void;
  children: React.ReactNode;
}

export function CertificatePreviewDialog({
  title, description, onDismiss, children,
}: CertificatePreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="certificate-preview-title"
      aria-describedby="certificate-preview-description"
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) onDismiss();
      }}
      style={{ width: 'min(1100px, 96vw, calc((94dvh - 140px) * 1.414))' }}
      className="fixed inset-0 m-auto max-h-[94vh] max-w-none overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/70 backdrop:backdrop-blur-sm"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div>
          <h2 id="certificate-preview-title" className="text-lg font-bold">{title}</h2>
          <p id="certificate-preview-description" className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <button type="button" autoFocus onClick={onDismiss} aria-label="Close certificate preview"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700">
          <X className="h-5 w-5" />
        </button>
      </header>
      <div className="bg-slate-100 p-3 sm:p-6">{children}</div>
    </dialog>
  );
}
