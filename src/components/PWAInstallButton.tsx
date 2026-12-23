import React, { useState } from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Header variant stays completely invisible when already installed or when browser doesn't expose install prompt on desktop
  if (variant === 'header') {
    if (isInstalled) return null;
    if (!isInstallable && !isIOS) return null;

    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              install();
            } else {
              setShowGuide(true);
            }
          }}
          className="min-h-[40px] px-3 rounded-xl bg-[#C8FF2E]/15 hover:bg-[#C8FF2E]/25 border border-[#C8FF2E]/40 text-xs font-semibold text-[#C8FF2E] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>

        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  // Settings card variant: always helpful so user knows how to install on iPhone/Android
  return (
    <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#F5F7FA] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#C8FF2E]" />
            <span>Install on Your Phone</span>
          </div>
          <p className="text-xs text-[#949CA9] mt-0.5">
            {isInstalled
              ? 'Running as an installed Home Screen app — updates apply automatically.'
              : 'Add Soleus to your Home Screen for full-screen gym use, offline access, and instant automatic updates.'}
          </p>
        </div>
      </div>

      {isInstalled ? (
        <div className="min-h-[44px] px-3.5 rounded-xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/30 text-xs font-semibold text-[#C8FF2E] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>Installed on Home Screen</span>
        </div>
      ) : isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="w-full min-h-[48px] px-4 rounded-xl bg-[#C8FF2E] hover:bg-[#d5ff5c] text-[#0B0D10] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Install Soleus App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full min-h-[48px] px-4 rounded-xl bg-[#1D222B] hover:bg-[#242A35] text-xs font-semibold text-[#F5F7FA] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Share className="w-4 h-4 text-[#C8FF2E]" />
          <span>{isIOS ? 'How to Add on iPhone / iPad' : 'How to Add to Home Screen'}</span>
        </button>
      )}

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </div>
  );
};

const InstallGuideModal: React.FC<{ isIOS: boolean; onClose: () => void }> = ({
  isIOS,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-fast"
    role="dialog"
    aria-modal="true"
    aria-label="Add Soleus to Home Screen"
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div className="w-full sm:max-w-sm bg-[#15181E] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8 sm:pb-6 space-y-4 animate-sheet-up">
      <div className="w-10 h-1.5 rounded-full bg-white/15 mx-auto sm:hidden" />

      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-[#F5F7FA]">
          {isIOS ? 'Install on iPhone / iPad' : 'Install on Your Phone'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install guide"
          className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1D222B] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3 text-xs text-[#949CA9] leading-relaxed">
        <div className="rounded-xl bg-[#0B0D10] border border-white/[0.06] p-3 space-y-1">
          <div className="font-semibold text-[#F5F7FA]">iPhone / iPad (Safari)</div>
          <p>
            1. Open your published Soleus URL in <span className="text-[#F5F7FA]">Safari</span>.
          </p>
          <p>
            2. Tap the <span className="text-[#C8FF2E] font-semibold">Share</span> icon at the bottom.
          </p>
          <p>
            3. Scroll down and tap{' '}
            <span className="text-[#C8FF2E] font-semibold">Add to Home Screen</span>.
          </p>
        </div>

        <div className="rounded-xl bg-[#0B0D10] border border-white/[0.06] p-3 space-y-1">
          <div className="font-semibold text-[#F5F7FA]">Android (Chrome)</div>
          <p>
            1. Open your published Soleus URL in <span className="text-[#F5F7FA]">Chrome</span>.
          </p>
          <p>
            2. Tap the menu (<span className="font-mono">⋮</span>) and choose{' '}
            <span className="text-[#C8FF2E] font-semibold">Install app</span> or{' '}
            <span className="text-[#C8FF2E] font-semibold">Add to Home screen</span>.
          </p>
        </div>

        <p className="text-[11px] text-[#656D7B]">
          Your workout history stays saved on your phone across app updates.
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-[48px] rounded-2xl bg-[#C8FF2E] text-[#0B0D10] font-display font-bold text-sm cursor-pointer"
      >
        Got It
      </button>
    </div>
  </div>
);
