import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  loading = false,
}: ConfirmDialogProps) {
  const { t } = useApp();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-lg border border-[#E5E2DC] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-rose-50 p-2 text-rose-700 shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#0B192C]">
              {title || t.admin.confirmDeleteTitle}
            </h3>
            <p className="mt-1.5 text-sm text-[#475569]">
              {message || t.admin.confirmDeleteMsg}
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-md border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#FAF9F6] cursor-pointer"
          >
            {t.admin.cancel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="rounded-md bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60 cursor-pointer"
          >
            {confirmLabel || t.admin.delete}
          </button>
        </div>
      </div>
    </div>
  );
}
