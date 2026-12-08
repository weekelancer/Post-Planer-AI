import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export interface WorkspaceConfirmRequest {
  title: string;
  description: string;
  serviceName: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
}

interface WorkspaceConfirmModalProps {
  request: WorkspaceConfirmRequest | null;
  isLoading: boolean;
  onCancel: () => void;
  onProceed: () => void;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  request,
  isLoading,
  onCancel,
  onProceed,
}) => {
  const { t } = useLanguage();
  if (!request) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {request.serviceName} {t.workspaceConfirmSuffix}
              </p>
              <h3
                id="workspace-confirm-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {request.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
            aria-label={t.cancelBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {request.description}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer min-h-[40px]"
          >
            {t.cancelBtn}
          </button>
          <button
            type="button"
            onClick={onProceed}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg cursor-pointer min-h-[40px]"
          >
            {isLoading ? t.executingBtn : request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
