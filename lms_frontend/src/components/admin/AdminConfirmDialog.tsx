import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { AdminModal } from './AdminModal';

interface AdminConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  titleId?: string;
}

export const AdminConfirmDialog: React.FC<AdminConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
  titleId,
}) => {
  const iconTone =
    variant === 'danger'
      ? 'bg-rose-50 text-rose-600 border-rose-200'
      : variant === 'warning'
        ? 'bg-amber-50 text-amber-600 border-amber-200'
        : 'bg-teal-50 text-teal-700 border-teal-200';

  const confirmClass =
    variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white focus-visible:ring-rose-600'
      : variant === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 text-white focus-visible:ring-amber-600'
        : 'bg-teal-700 hover:bg-teal-800 text-white focus-visible:ring-teal-600';

  return (
    <AdminModal
      open={open}
      onClose={onCancel}
      title={title}
      titleId={titleId}
      maxWidthClass="max-w-md"
      closeDisabled={loading}
      headerIcon={
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${iconTone}`}>
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            data-dialog-autofocus
            disabled={loading}
            onClick={onCancel}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 ${confirmClass}`}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Processing…' : confirmLabel}</span>
          </button>
        </>
      }
    >
      <p className="text-sm leading-6 text-slate-600">{description}</p>
    </AdminModal>
  );
};
