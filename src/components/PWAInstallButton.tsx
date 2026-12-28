import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { sound } from '../utils/sound';

export const PWAInstallButton: React.FC = () => {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => {
        sound.click();
        void promptInstall();
      }}
      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/45 text-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
    >
      <Download className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">تثبيت التطبيق</span>
    </button>
  );
};
