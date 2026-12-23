import React from 'react';
import { Trophy, X } from 'lucide-react';
import { PRNotification } from '../types/workout';

interface PRToastProps {
  notification: PRNotification | null;
  onDismiss: () => void;
}

export const PRToast: React.FC<PRToastProps> = ({ notification, onDismiss }) => {
  if (!notification) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md animate-toast-down"
    >
      <div className="rounded-2xl bg-[#C8FF2E] text-[#0B0D10] px-4 py-3 shadow-2xl shadow-black/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0B0D10] text-[#C8FF2E] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold leading-tight">
              New Personal Record · {notification.bucketLabel}
            </div>
            <div className="text-xs font-mono font-semibold opacity-85 truncate mt-0.5 tabular-nums">
              {notification.summaryText}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss PR notification"
          className="min-h-[44px] min-w-[44px] -mr-1 rounded-xl hover:bg-black/10 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
