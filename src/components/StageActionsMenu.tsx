import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface StageActionItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  tone?: 'default' | 'gold' | 'success' | 'danger';
  active?: boolean;
}

interface StageActionsMenuProps {
  items: StageActionItem[];
  label?: string;
  className?: string;
}

const toneClasses: Record<NonNullable<StageActionItem['tone']>, string> = {
  default: 'text-slate-200 hover:bg-white/[0.07]',
  gold: 'text-[#FDE68A] hover:bg-[#D99B26]/12',
  success: 'text-emerald-300 hover:bg-emerald-500/12',
  danger: 'text-rose-300 hover:bg-rose-500/12',
};

/**
 * One quiet entry point for secondary game actions. The actions stay available
 * without filling the mobile and desktop game bars with duplicate buttons.
 */
export const StageActionsMenu: React.FC<StageActionsMenuProps> = ({
  items,
  label = 'خيارات اللعبة',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [menuAlignment, setMenuAlignment] = useState<'start' | 'end'>('start');
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const updateMenuAlignment = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const menuWidth = Math.min(256, window.innerWidth - 16);
    setMenuAlignment(rect.left + menuWidth + 8 <= window.innerWidth ? 'start' : 'end');
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    updateMenuAlignment();
    window.addEventListener('resize', updateMenuAlignment);
    return () => window.removeEventListener('resize', updateMenuAlignment);
  }, [open, updateMenuAlignment]);

  return (
    <div ref={rootRef} className={`relative shrink-0 ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!open) updateMenuAlignment();
          setOpen((value) => !value);
        }}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`min-w-[38px] min-h-[38px] px-2 inline-flex items-center justify-center rounded-lg border transition-colors ${
          open
            ? 'bg-[#2A251B] border-[#D99B26]/55 text-[#FDE68A]'
            : 'bg-[#131B24] border-white/10 text-slate-300 hover:border-[#D99B26]/40 hover:text-[#FDE68A]'
        }`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          className={`absolute top-full mt-2 z-[70] w-64 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain rounded-xl border border-white/12 bg-[#11171E]/98 backdrop-blur-md p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.65)] ${
            menuAlignment === 'start' ? 'left-0' : 'right-0'
          }`}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-right text-xs font-bold inline-flex items-center gap-2.5 transition-colors ${toneClasses[item.tone ?? 'default']} ${
                item.active ? 'bg-[#D99B26]/12' : ''
              }`}
            >
              <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
                {item.icon}
              </span>
              <span className="min-w-0 truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
