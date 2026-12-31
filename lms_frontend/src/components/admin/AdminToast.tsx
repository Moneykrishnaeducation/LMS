import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export interface AdminToastMessage {
  type: 'success' | 'warning' | 'error' | 'info';
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}

interface AdminToastProps {
  toast: AdminToastMessage | null;
  onDismiss: () => void;
}

export const AdminToast: React.FC<AdminToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const tone =
    toast.type === 'success'
      ? {
          box: 'border-emerald-200 bg-emerald-50/95 text-emerald-950 shadow-emerald-900/10',
          iconWrap: 'bg-emerald-600 text-white',
          icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
        }
      : toast.type === 'warning'
        ? {
            box: 'border-amber-200 bg-amber-50/95 text-amber-950 shadow-amber-900/10',
            iconWrap: 'bg-amber-500 text-white',
            icon: <AlertTriangle className="h-4 w-4" aria-hidden="true" />,
          }
        : toast.type === 'info'
          ? {
              box: 'border-teal-200 bg-teal-50/95 text-teal-950 shadow-teal-900/10',
              iconWrap: 'bg-teal-700 text-white',
              icon: <Info className="h-4 w-4" aria-hidden="true" />,
            }
          : {
              box: 'border-rose-200 bg-rose-50/95 text-rose-950 shadow-rose-900/10',
              iconWrap: 'bg-rose-600 text-white',
              icon: <XCircle className="h-4 w-4" aria-hidden="true" />,
            };

  const isConfirm = Boolean(toast.onConfirm);

  return (
    <>
      {isConfirm && (
        <div
          className="fixed inset-0 z-[79] bg-slate-900/25 backdrop-blur-[1px]"
          onClick={onDismiss}
          aria-hidden="true"
        />
      )}
      <div
        role={toast.type === 'error' ? 'alert' : 'status'}
        aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
        className={`${
          isConfirm
            ? 'fixed left-1/2 top-1/2 z-[80] w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2'
            : 'fixed right-4 top-20 z-[80] max-w-md lms-slide-in sm:right-6'
        } flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-xl backdrop-blur-md ${tone.box}`}
      >
      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tone.iconWrap}`}>
        {tone.icon}
      </span>
      <div className="min-w-0 flex-1">
        {toast.title && <p className="text-xs font-bold">{toast.title}</p>}
        <p className={`${toast.title ? 'mt-0.5 text-[11px] opacity-90' : 'text-xs font-semibold'} leading-relaxed`}>
          {toast.message}
        </p>
        {toast.onConfirm && (
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const action = toast.onConfirm;
                onDismiss();
                action?.();
              }}
              className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-rose-700 cursor-pointer"
            >
              {toast.confirmLabel || 'Confirm'}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            >
              {toast.cancelLabel || 'Cancel'}
            </button>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded-lg p-1 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      </div>
    </>
  );
};
