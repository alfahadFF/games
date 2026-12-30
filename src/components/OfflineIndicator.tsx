import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOffline, setIsOffline] = useState(
    () => (typeof navigator !== 'undefined' ? !navigator.onLine : false)
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[74px] lg:bottom-4 left-4 right-4 sm:left-6 sm:right-auto z-50 max-w-sm rounded-xl border border-amber-400/55 bg-[#2A1D08]/95 backdrop-blur-md px-4 py-3 text-xs text-amber-100 shadow-2xl flex items-center gap-2.5"
    >
      <WifiOff className="w-4 h-4 text-[#F5C542] shrink-0" />
      <span>أنت تلعب الآن بدون اتصال بالإنترنت — الألعاب المحفوظة متاحة واللعب الجماعي سيتزامن عند عودة الاتصال.</span>
    </div>
  );
};
