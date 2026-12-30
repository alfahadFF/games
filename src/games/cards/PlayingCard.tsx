import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CardCornerStyleId,
  CardDepthFinishId,
  CardFaceStyleId,
  CardPatternId,
  CardThemeId,
  useTablePrefs,
} from '../../contexts/TablePrefsContext';
import { sound } from '../../utils/sound';
import { triggerCardDealShow, triggerCardTap3D } from '../../utils/visualFx';
import { playChannelCue, speakCommentary } from '../../utils/audioStudioPro';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export interface CardData {
  id: string;
  suit: Suit;
  rank: string;
}

export const ALL_SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];

export const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_NAMES_AR: Record<Suit, string> = {
  spades: 'سبيت',
  hearts: 'هاص',
  diamonds: 'ديناري',
  clubs: 'شيريا',
};

export const SUIT_IS_RED: Record<Suit, boolean> = {
  spades: false,
  clubs: false,
  hearts: true,
  diamonds: true,
};

export function useTouchWiggle(enabled = true) {
  const [wiggling, setWiggling] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerWiggle = useCallback(() => {
    if (!enabled) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setWiggling(false);
    window.requestAnimationFrame(() => {
      setWiggling(true);
    });
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(6);
      } catch {
        // Ignore on unsupported browsers
      }
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setWiggling(false);
    }, 220);
  }, [enabled]);

  return { wiggling, triggerWiggle };
}

const SuitVector: React.FC<{ suit: Suit; className?: string }> = ({ suit, className = 'w-4 h-4' }) => {
  switch (suit) {
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 21.35l-1.35-1.24C5.4 15.36 2 12.28 2 8.45 2 5.38 4.42 3 7.5 3c1.74 0 3.41.84 4.5 2.15C13.09 3.84 14.76 3 16.5 3 19.58 3 22 5.38 22 8.45c0 3.83-3.4 6.91-8.65 11.66L12 21.35z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 1.8L20.4 12L12 22.2L3.6 12L12 1.8Z" />
        </svg>
      );
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 1.9C9.1 6.1 3.7 9.9 3.7 14.2c0 2.65 2.1 4.6 4.55 4.6 1.25 0 2.38-.52 3.05-1.42-.16 1.62-.85 3.1-2.1 4.22h5.6c-1.25-1.12-1.94-2.6-2.1-4.22.67.9 1.8 1.42 3.05 1.42 2.45 0 4.55-1.95 4.55-4.6C20.3 9.9 14.9 6.1 12 1.9z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.3a4.15 4.15 0 0 0-4.15 4.15c0 1.02.36 1.95.96 2.67a4.15 4.15 0 0 0-5.15 4.03 4.15 4.15 0 0 0 4.15 4.15c1.38 0 2.6-.68 3.35-1.72-.18 1.86-.86 3.55-2.06 5.02h5.8c-1.2-1.47-1.88-3.16-2.06-5.02.75 1.04 1.97 1.72 3.35 1.72a4.15 4.15 0 0 0 4.15-4.15 4.15 4.15 0 0 0-5.15-4.03c.6-.72.96-1.65.96-2.67A4.15 4.15 0 0 0 12 2.3z" />
        </svg>
      );
  }
};

/** Authentic classic playing-card pip coordinates (x, y in 0..100, flip if inverted) */
const PIP_LAYOUTS: Record<string, Array<[number, number, boolean?]>> = {
  '2': [
    [50, 20],
    [50, 80, true],
  ],
  '3': [
    [50, 18],
    [50, 50],
    [50, 82, true],
  ],
  '4': [
    [28, 22],
    [72, 22],
    [28, 78, true],
    [72, 78, true],
  ],
  '5': [
    [28, 22],
    [72, 22],
    [50, 50],
    [28, 78, true],
    [72, 78, true],
  ],
  '6': [
    [28, 20],
    [72, 20],
    [28, 50],
    [72, 50],
    [28, 80, true],
    [72, 80, true],
  ],
  '7': [
    [28, 19],
    [72, 19],
    [50, 35],
    [28, 50],
    [72, 50],
    [28, 81, true],
    [72, 81, true],
  ],
  '8': [
    [28, 19],
    [72, 19],
    [50, 35],
    [28, 50],
    [72, 50],
    [50, 65, true],
    [28, 81, true],
    [72, 81, true],
  ],
  '9': [
    [28, 16],
    [72, 16],
    [28, 39],
    [72, 39],
    [50, 50],
    [28, 61, true],
    [72, 61, true],
    [28, 84, true],
    [72, 84, true],
  ],
  '10': [
    [28, 16],
    [72, 16],
    [50, 30],
    [28, 39],
    [72, 39],
    [28, 61, true],
    [72, 61, true],
    [50, 70, true],
    [28, 84, true],
    [72, 84, true],
  ],
};

/** Ornate Court Emblem SVG (King Crown, Queen Tiara, Jack Plumed Crest, Royal Ace Medallion) */
const CourtCrownIcon: React.FC<{ rank: string; className?: string }> = ({ rank, className = '' }) => {
  if (rank === 'K') {
    return (
      <svg viewBox="0 0 36 22" className={className} aria-hidden="true">
        <path
          d="M4 18L2 6l8.5 5.5L18 3l7.5 8.5L34 6l-2 12H4z"
          fill="#D99B26"
          stroke="#7C5208"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="4" y="18" width="28" height="2.8" rx="1.2" fill="#B47811" />
        <circle cx="18" cy="3" r="1.8" fill="#FEF08A" />
        <circle cx="2" cy="6" r="1.5" fill="#FEF08A" />
        <circle cx="34" cy="6" r="1.5" fill="#FEF08A" />
        <circle cx="12" cy="14.5" r="1.4" fill="#DC2626" />
        <circle cx="18" cy="14" r="1.6" fill="#0F766E" />
        <circle cx="24" cy="14.5" r="1.4" fill="#DC2626" />
      </svg>
    );
  }
  if (rank === 'Q') {
    return (
      <svg viewBox="0 0 36 22" className={className} aria-hidden="true">
        <path
          d="M5 17C5 12 9 8.5 13 11L18 4l5 7c4-2.5 8 1 8 6H5z"
          fill="#E9AE3B"
          stroke="#7C5208"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="5" y="17" width="26" height="2.6" rx="1.2" fill="#B47811" />
        <circle cx="18" cy="4" r="1.8" fill="#FFF7D1" />
        <circle cx="18" cy="13.5" r="1.9" fill="#E11D48" />
        <circle cx="11.5" cy="14.2" r="1.2" fill="#FFF7D1" />
        <circle cx="24.5" cy="14.2" r="1.2" fill="#FFF7D1" />
      </svg>
    );
  }
  if (rank === 'J') {
    return (
      <svg viewBox="0 0 32 22" className={className} aria-hidden="true">
        <path
          d="M16 2L27 6v6.5c0 4.8-4.7 7.6-11 9-6.3-1.4-11-4.2-11-9V6l11-4z"
          fill="#1E293B"
          stroke="#D99B26"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M16 5l6.8 2.6v4.6c0 3-2.9 4.9-6.8 6-3.9-1.1-6.8-3-6.8-6V7.6L16 5z"
          fill="#D99B26"
          fillOpacity="0.28"
        />
        <path d="M16 7.5l2.5 3.8-2.5 3.7-2.5-3.7L16 7.5z" fill="#FDE68A" />
      </svg>
    );
  }
  return null;
};

/** Original jester artwork for Joker and Mekkar cards, inspired by the platform's festive identity. */
const JokerJesterArt: React.FC<{ variant: 'red' | 'black'; className?: string }> = ({
  variant,
  className = '',
}) => {
  const accent = variant === 'red' ? '#C81E2B' : '#111827';
  const dark = variant === 'red' ? '#7F1D1D' : '#030712';
  return (
    <svg viewBox="0 0 64 80" className={className} aria-hidden="true">
      <path d="M12 27L7 9l15 9L32 4l10 14 15-9-5 18" fill={accent} stroke="#D99B26" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 27L7 9l15 9M50 27l5-18-15 9" fill="none" stroke="#FDE68A" strokeWidth="1.2" />
      <circle cx="7" cy="9" r="2.5" fill="#F5C542" />
      <circle cx="57" cy="9" r="2.5" fill="#F5C542" />
      <circle cx="32" cy="4" r="2.5" fill="#F5C542" />
      <path d="M17 25c0-8 6-13 15-13s15 5 15 13v14c0 9-6 15-15 15S17 48 17 39V25z" fill="#F8E7C2" stroke={dark} strokeWidth="1.5" />
      <path d="M18 25c4-5 9-7 14-7s10 2 14 7" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      <circle cx="25" cy="34" r="1.8" fill={dark} />
      <circle cx="39" cy="34" r="1.8" fill={dark} />
      <path d="M25 42c4 4 10 4 14 0" fill="none" stroke={dark} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M18 47l-7 7 8 2M46 47l7 7-8 2" fill={accent} stroke="#D99B26" strokeWidth="1.2" />
      <path d="M20 52l-5 20h34l-5-20-12 7-12-7z" fill={accent} stroke="#D99B26" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 59v13M20 52l12 7 12-7" fill="none" stroke="#FDE68A" strokeWidth="1.4" />
      <path d="M49 30l8-19" stroke="#D99B26" strokeWidth="2" strokeLinecap="round" />
      <path d="M57 11l3-5 2 6-5 1z" fill="#F5C542" />
      <path d="M25 72l-3 5M39 72l3 5" stroke={dark} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};

/** Symmetric geometric card back SVG with 5 selectable luxury patterns */
const ArabesqueBackArt: React.FC<{
  accent: string;
  secondary: string;
  centerFill: string;
  pattern?: CardPatternId;
}> = ({ accent, secondary, centerFill, pattern = 'arabesque' }) => {
  const uid = useId();
  const patternId = `alfa-card-pat-${uid.replace(/:/g, '')}`;

  const renderPatternFill = () => {
    switch (pattern) {
      case 'diamond_royal':
        return (
          <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M6 0L12 6L6 12L0 6Z" fill={accent} fillOpacity="0.08" stroke={accent} strokeOpacity="0.28" strokeWidth="0.65" />
            <path d="M6 2.6L9.4 6L6 9.4L2.6 6Z" fill="none" stroke={secondary} strokeOpacity="0.24" strokeWidth="0.5" />
          </pattern>
        );
      case 'geometric_mosaic':
        return (
          <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="6" height="6" fill={accent} fillOpacity="0.09" />
            <rect x="6" y="6" width="6" height="6" fill={secondary} fillOpacity="0.07" />
            <path d="M0 6H12M6 0V12" stroke={accent} strokeOpacity="0.2" strokeWidth="0.45" />
          </pattern>
        );
      case 'compass_rose':
        return (
          <pattern id={patternId} width="15" height="15" patternUnits="userSpaceOnUse">
            <circle cx="7.5" cy="7.5" r="5" fill="none" stroke={accent} strokeOpacity="0.14" strokeWidth="0.5" />
            <path d="M7.5 1L8.8 6.2L14 7.5L8.8 8.8L7.5 14L6.2 8.8L1 7.5L6.2 6.2Z" fill={accent} fillOpacity="0.1" />
          </pattern>
        );
      case 'ottoman_lattice':
        return (
          <pattern id={patternId} width="12" height="16" patternUnits="userSpaceOnUse">
            <path d="M6 0C10 2.5 12 6 12 8C12 10 10 13.5 6 16C2 13.5 0 10 0 8C0 6 2 2.5 6 0Z" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="0.6" />
            <circle cx="6" cy="8" r="1.4" fill={secondary} fillOpacity="0.28" />
          </pattern>
        );
      case 'royal_falcon':
        return (
          <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M7 1L12 7L7 13L2 7Z" fill={accent} fillOpacity="0.06" stroke={accent} strokeOpacity="0.22" strokeWidth="0.5" />
            <path d="M0 0L4 4M14 0L10 4M0 14L4 10M14 14L10 10" stroke={secondary} strokeOpacity="0.2" strokeWidth="0.45" />
          </pattern>
        );
      case 'starburst_sun':
        return (
          <pattern id={patternId} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M8 0V16M0 8H16M2.3 2.3L13.7 13.7M13.7 2.3L2.3 13.7" stroke={accent} strokeOpacity="0.16" strokeWidth="0.5" />
            <circle cx="8" cy="8" r="2.2" fill={secondary} fillOpacity="0.22" />
          </pattern>
        );
      case 'ocean_waves':
        return (
          <pattern id={patternId} width="14" height="10" patternUnits="userSpaceOnUse">
            <path d="M0 8Q3.5 2 7 8T14 8" fill="none" stroke={accent} strokeOpacity="0.26" strokeWidth="0.65" />
            <path d="M-7 13Q-3.5 7 0 13T7 13T14 13" fill="none" stroke={secondary} strokeOpacity="0.22" strokeWidth="0.55" />
          </pattern>
        );
      case 'carbon_hex':
        return (
          <pattern id={patternId} width="12" height="10.4" patternUnits="userSpaceOnUse">
            <polygon points="3,0 9,0 12,5.2 9,10.4 3,10.4 0,5.2" fill={accent} fillOpacity="0.06" stroke={accent} strokeOpacity="0.24" strokeWidth="0.5" />
            <polygon points="6,2.2 8.2,3.7 8.2,6.7 6,8.2 3.8,6.7 3.8,3.7" fill="none" stroke={secondary} strokeOpacity="0.18" strokeWidth="0.4" />
          </pattern>
        );
      case 'minimal_crest':
        return (
          <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="7" cy="7" r="0.65" fill={accent} fillOpacity="0.18" />
          </pattern>
        );
      case 'arabesque':
      default:
        return (
          <pattern id={patternId} width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M5 0L10 5L5 10L0 5Z" fill="none" stroke={accent} strokeOpacity="0.16" strokeWidth="0.65" />
            <circle cx="5" cy="5" r="0.8" fill={accent} fillOpacity="0.25" />
          </pattern>
        );
    }
  };

  const renderCenterMedallion = () => {
    switch (pattern) {
      case 'diamond_royal':
        return (
          <g transform="translate(30, 44)">
            <polygon points="0,-20 15,0 0,20 -15,0" fill={centerFill} stroke={accent} strokeOpacity="0.78" strokeWidth="0.95" />
            <polygon points="0,-13 9,0 0,13 -9,0" fill="none" stroke={secondary} strokeOpacity="0.52" strokeWidth="0.75" />
            <polygon points="0,-6 4.5,0 0,6 -4.5,0" fill={accent} fillOpacity="0.9" />
          </g>
        );
      case 'compass_rose':
        return (
          <g transform="translate(30, 44)">
            <circle cx="0" cy="0" r="15.5" fill={centerFill} stroke={accent} strokeOpacity="0.75" strokeWidth="0.95" />
            <circle cx="0" cy="0" r="11.5" fill="none" stroke={secondary} strokeOpacity="0.45" strokeWidth="0.6" strokeDasharray="1.8 1.8" />
            <path d="M0 -13L3.4 -3.4L13 0L3.4 3.4L0 13L-3.4 3.4L-13 0L-3.4 -3.4Z" fill={accent} fillOpacity="0.88" />
            <circle cx="0" cy="0" r="2.2" fill={centerFill} />
          </g>
        );
      case 'geometric_mosaic':
        return (
          <g transform="translate(30, 44)">
            <rect x="-12" y="-12" width="24" height="24" rx="2" fill={centerFill} stroke={accent} strokeOpacity="0.75" strokeWidth="0.9" transform="rotate(45)" />
            <rect x="-9" y="-9" width="18" height="18" rx="1.5" fill="none" stroke={secondary} strokeOpacity="0.62" strokeWidth="0.75" />
            <circle cx="0" cy="0" r="4" fill={accent} fillOpacity="0.88" />
          </g>
        );
      case 'ottoman_lattice':
        return (
          <g transform="translate(30, 44)">
            <path d="M0 -18C9 -12 14 -5 14 0C14 5 9 12 0 18C-9 12 -14 5 -14 0C-14 -5 -9 -12 0 -18Z" fill={centerFill} stroke={accent} strokeOpacity="0.82" strokeWidth="1" />
            <path d="M0 -11C5 -7 8 -3 8 0C8 3 5 7 0 11C-5 7 -8 3 -8 0C-8 -3 -5 -7 0 -11Z" fill="none" stroke={secondary} strokeOpacity="0.58" strokeWidth="0.7" />
            <circle cx="0" cy="0" r="2.6" fill={accent} />
          </g>
        );
      case 'royal_falcon':
        return (
          <g transform="translate(30, 44)">
            <circle cx="0" cy="0" r="15.5" fill={centerFill} stroke={accent} strokeOpacity="0.84" strokeWidth="1" />
            <path d="M0 -10L3.5 -3.5L12 -6L6.5 1.5L9 7.5L0 4L-9 7.5L-6.5 1.5L-12 -6L-3.5 -3.5Z" fill={accent} fillOpacity="0.92" />
            <path d="M0 -5L2.2 0L0 5.5L-2.2 0Z" fill={centerFill} />
          </g>
        );
      case 'starburst_sun':
        return (
          <g transform="translate(30, 44)">
            <circle cx="0" cy="0" r="15" fill={centerFill} stroke={accent} strokeOpacity="0.78" strokeWidth="0.9" />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <line key={deg} x1="0" y1="-13.5" x2="0" y2="13.5" stroke={accent} strokeOpacity="0.6" strokeWidth="0.75" transform={`rotate(${deg})`} />
            ))}
            <circle cx="0" cy="0" r="5.2" fill={centerFill} stroke={accent} strokeWidth="0.95" />
            <circle cx="0" cy="0" r="2.2" fill={secondary} />
          </g>
        );
      case 'ocean_waves':
        return (
          <g transform="translate(30, 44)">
            <ellipse cx="0" cy="0" rx="14" ry="17" fill={centerFill} stroke={accent} strokeOpacity="0.78" strokeWidth="0.95" />
            <path d="M-9 -4Q-4.5 -9 0 -4T9 -4" fill="none" stroke={secondary} strokeWidth="0.9" />
            <path d="M-10 1Q-5 -4 0 1T10 1" fill="none" stroke={accent} strokeWidth="0.95" />
            <path d="M-8 6Q-4 1 0 6T8 6" fill="none" stroke={secondary} strokeWidth="0.9" />
            <circle cx="0" cy="-9.5" r="2" fill={accent} />
          </g>
        );
      case 'carbon_hex':
        return (
          <g transform="translate(30, 44)">
            <polygon points="0,-16 14,-8 14,8 0,16 -14,8 -14,-8" fill={centerFill} stroke={accent} strokeOpacity="0.86" strokeWidth="1.05" />
            <polygon points="0,-10 8.5,-5 8.5,5 0,10 -8.5,5 -8.5,-5" fill="none" stroke={secondary} strokeOpacity="0.62" strokeWidth="0.75" />
            <polygon points="0,-4.5 4,0 0,4.5 -4,0" fill={accent} />
          </g>
        );
      case 'minimal_crest':
        return (
          <g transform="translate(30, 44)">
            <ellipse cx="0" cy="0" rx="12" ry="15" fill={centerFill} stroke={accent} strokeOpacity="0.8" strokeWidth="1.05" />
            <path d="M0 -7.5L5.5 0L0 7.5L-5.5 0Z" fill="none" stroke={accent} strokeWidth="1" />
            <circle cx="0" cy="0" r="1.8" fill={accent} />
          </g>
        );
      case 'arabesque':
      default:
        return (
          <g transform="translate(30, 44)">
            <ellipse cx="0" cy="0" rx="14" ry="18" fill={centerFill} stroke={accent} strokeOpacity="0.7" strokeWidth="0.9" />
            <rect x="-7" y="-7" width="14" height="14" fill="none" stroke={accent} strokeWidth="0.85" strokeOpacity="0.75" />
            <rect x="-7" y="-7" width="14" height="14" fill="none" stroke={accent} strokeWidth="0.85" strokeOpacity="0.75" transform="rotate(45)" />
            <circle cx="0" cy="0" r="2.6" fill={accent} fillOpacity="0.9" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 60 88"
      preserveAspectRatio="none"
      className="absolute inset-[3px] w-[calc(100%-6px)] h-[calc(100%-6px)] pointer-events-none"
      aria-hidden="true"
    >
      <defs>{renderPatternFill()}</defs>
      <rect x="0.7" y="0.7" width="58.6" height="86.6" rx="4" fill={`url(#${patternId})`} stroke={accent} strokeOpacity="0.55" strokeWidth="1" />
      <rect x="3.5" y="3.5" width="53" height="81" rx="2.5" fill="none" stroke={secondary} strokeOpacity="0.32" strokeWidth="0.65" />
      {/* Corner rosettes */}
      <circle cx="8" cy="8" r="1.6" fill={accent} fillOpacity="0.68" />
      <circle cx="52" cy="8" r="1.6" fill={accent} fillOpacity="0.68" />
      <circle cx="8" cy="80" r="1.6" fill={accent} fillOpacity="0.68" />
      <circle cx="52" cy="80" r="1.6" fill={accent} fillOpacity="0.68" />
      {renderCenterMedallion()}
    </svg>
  );
};

interface CardThemeTokens {
  backOuter: string;
  backAccentHex: string;
  backSecondaryHex: string;
  backCenterHex: string;
  faceBg: string;
  faceInnerTrim: string;
  faceIdleBorder: string;
  courtBg: string;
  courtBorder: string;
}

const CARD_THEME_STYLES: Record<CardThemeId, CardThemeTokens> = {
  royal_navy: {
    backOuter: 'from-[#1B3757] via-[#10243B] to-[#0A1625] border-[#D99B26]/65',
    backAccentHex: '#E9AE3B',
    backSecondaryHex: '#93C5FD',
    backCenterHex: '#0C1C2E',
    faceBg: 'from-[#FFFFFF] via-[#FCF9F3] to-[#EFE8D8]',
    faceInnerTrim: 'border-[#1E293B]/[0.07]',
    faceIdleBorder: 'border-[#D5CCB9]',
    courtBg: 'from-[#1E293B]/[0.05] to-[#D99B26]/[0.08]',
    courtBorder: 'border-[#D99B26]/35',
  },
  crimson_arabesque: {
    backOuter: 'from-[#7A162F] via-[#4F0C1E] to-[#320611] border-[#F5C542]/65',
    backAccentHex: '#F5C542',
    backSecondaryHex: '#FDA4AF',
    backCenterHex: '#430918',
    faceBg: 'from-[#FFFDFB] via-[#FCF4F5] to-[#F4E3E6]',
    faceInnerTrim: 'border-[#9F1239]/15',
    faceIdleBorder: 'border-[#DFC0C6]',
    courtBg: 'from-[#9F1239]/[0.06] to-[#F5C542]/[0.08]',
    courtBorder: 'border-[#9F1239]/30',
  },
  emerald_palace: {
    backOuter: 'from-[#12623D] via-[#0A3E26] to-[#052214] border-[#FDE68A]/60',
    backAccentHex: '#FDE68A',
    backSecondaryHex: '#6EE7B7',
    backCenterHex: '#072E1C',
    faceBg: 'from-[#FFFFFF] via-[#F4FBF7] to-[#E3F1E8]',
    faceInnerTrim: 'border-[#047857]/15',
    faceIdleBorder: 'border-[#B9D5C4]',
    courtBg: 'from-[#047857]/[0.06] to-[#D99B26]/[0.07]',
    courtBorder: 'border-[#047857]/28',
  },
  obsidian_gold: {
    backOuter: 'from-[#222834] via-[#131720] to-[#080A0F] border-[#F5C542]/80',
    backAccentHex: '#F5C542',
    backSecondaryHex: '#FDE68A',
    backCenterHex: '#0F131A',
    faceBg: 'from-[#FFFDF7] via-[#FAF3E2] to-[#EDE0BE]',
    faceInnerTrim: 'border-[#B45309]/25',
    faceIdleBorder: 'border-[#D99B26]/60',
    courtBg: 'from-[#B45309]/[0.07] to-[#F5C542]/[0.14]',
    courtBorder: 'border-[#D99B26]/55',
  },
  ivory_vintage: {
    backOuter: 'from-[#6B482B] via-[#4A301B] to-[#2B1B0D] border-[#E9AE3B]/65',
    backAccentHex: '#FDE68A',
    backSecondaryHex: '#FBBF24',
    backCenterHex: '#352212',
    faceBg: 'from-[#FCF8EC] via-[#F5EBD0] to-[#E8D7AE]',
    faceInnerTrim: 'border-[#78350F]/20',
    faceIdleBorder: 'border-[#C6AF80]',
    courtBg: 'from-[#78350F]/[0.06] to-[#D99B26]/[0.1]',
    courtBorder: 'border-[#B45309]/35',
  },
  sapphire_prism: {
    backOuter: 'from-[#1D5E9E] via-[#0F3C6E] to-[#071D38] border-[#7DD3FC]/70',
    backAccentHex: '#BAE6FD',
    backSecondaryHex: '#38BDF8',
    backCenterHex: '#0A284B',
    faceBg: 'from-[#FFFFFF] via-[#F3F9FF] to-[#DFECF8]',
    faceInnerTrim: 'border-[#0284C7]/15',
    faceIdleBorder: 'border-[#A8CBE6]',
    courtBg: 'from-[#0284C7]/[0.06] to-[#38BDF8]/[0.12]',
    courtBorder: 'border-[#38BDF8]/40',
  },
  amethyst_crown: {
    backOuter: 'from-[#5B2E9E] via-[#361963] to-[#1D0C38] border-[#E9D5FF]/65',
    backAccentHex: '#F5C542',
    backSecondaryHex: '#D8B4FE',
    backCenterHex: '#251047',
    faceBg: 'from-[#FFFFFF] via-[#F8F4FF] to-[#ECE2FA]',
    faceInnerTrim: 'border-[#6D28D9]/15',
    faceIdleBorder: 'border-[#CAB4EB]',
    courtBg: 'from-[#6D28D9]/[0.06] to-[#F5C542]/[0.1]',
    courtBorder: 'border-[#A78BFA]/45',
  },
  copper_bronze: {
    backOuter: 'from-[#8E4B23] via-[#5E2E14] to-[#2F1508] border-[#FDBA74]/68',
    backAccentHex: '#FCD34D',
    backSecondaryHex: '#FDBA74',
    backCenterHex: '#3F1D0C',
    faceBg: 'from-[#FFFDF8] via-[#FAF0E4] to-[#ECD7BE]',
    faceInnerTrim: 'border-[#9A3412]/18',
    faceIdleBorder: 'border-[#D1A882]',
    courtBg: 'from-[#9A3412]/[0.06] to-[#F59E0B]/[0.1]',
    courtBorder: 'border-[#EA580C]/35',
  },
};

const FACE_STYLE_OVERRIDES: Record<
  CardFaceStyleId,
  {
    faceBg: string;
    border: string;
    inner: string;
    surfaceClass?: string;
    isDark?: boolean;
  }
> = {
  classic_ivory: {
    faceBg: '',
    border: '',
    inner: '',
  },
  warm_parchment: {
    faceBg: 'from-[#FCF8EC] via-[#F5EBD0] to-[#E6D3A5]',
    border: 'border-[#C9AC74]',
    inner: 'border-[#78350F]/22',
  },
  slate_luxury: {
    faceBg: 'from-[#FFFFFF] via-[#F1F5F9] to-[#DCE4EE]',
    border: 'border-[#94A3B8]',
    inner: 'border-[#334155]/18',
  },
  obsidian_edge: {
    faceBg: 'from-[#FFFDF7] via-[#F8F2E2] to-[#ECE0C2]',
    border: 'border-[#D9A441]',
    inner: 'border-[#B45309]/35',
  },
  midnight_obsidian: {
    faceBg: 'from-[#23293A] via-[#141822] to-[#0B0E14]',
    border: 'border-[#D9A441]/75',
    inner: 'border-[#F3CB6E]/35',
    isDark: true,
  },
  emerald_velvet: {
    faceBg: 'from-[#F7FDF9] via-[#EBF7F0] to-[#D9EFE2]',
    border: 'border-[#0F766E]/75',
    inner: 'border-[#047857]/32',
  },
  pearl_hologram: {
    faceBg: 'from-[#FFFFFF] via-[#F6F4FF] to-[#E9F3FF]',
    border: 'border-[#A78BFA]/70',
    inner: 'border-[#7C3AED]/22',
    surfaceClass: 'card-face-pearl-holo',
  },
  marble_imperial: {
    faceBg: 'from-[#FDFBF6] via-[#F4EEE1] to-[#E8DEC8]',
    border: 'border-[#C9A66B]',
    inner: 'border-[#92703B]/28',
    surfaceClass: 'card-face-marble',
  },
};

const DEPTH_FINISH_CLASSES: Record<CardDepthFinishId, string> = {
  matte_linen: '',
  gold_foil: 'card-finish-gold-foil',
  holo_prism: 'card-finish-holo-prism',
  embossed_3d: 'card-finish-embossed-3d',
};

function darkenHex(hex: string, factor = 0.55): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0A101A';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function lightenHex(hex: string, factor = 1.28): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#273449';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

interface PlayingCardProps {
  card?: CardData;
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
  playable?: boolean;
  disabled?: boolean;
  highlight?: boolean;
  selected?: boolean;
  badge?: string;
  animateLand?: boolean;
  flipIn?: boolean;
  dealDelayMs?: number;
  patternOverride?: CardPatternId;
  faceStyleOverride?: CardFaceStyleId;
  cornerStyleOverride?: CardCornerStyleId;
  depthFinishOverride?: CardDepthFinishId;
  onClick?: () => void;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-8 h-12 sm:w-9 sm:h-[3.25rem] text-[10px] rounded-md',
  md: 'w-12 h-[4.45rem] sm:w-16 sm:h-[5.85rem] text-[11px] sm:text-xs rounded-[9px]',
  lg: 'w-16 h-24 sm:w-20 sm:h-28 text-xs sm:text-sm rounded-xl',
};

function applyCard3DTilt(el: HTMLElement | null, clientX: number, clientY: number, liftZ = 14) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  const rx = (0.5 - py) * 18;
  const ry = (px - 0.5) * 20;
  el.style.setProperty('--tilt-rx', `${rx.toFixed(2)}deg`);
  el.style.setProperty('--tilt-ry', `${ry.toFixed(2)}deg`);
  el.style.setProperty('--tilt-z', `${liftZ}px`);
  el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--glare-o', '0.85');
}

function resetCard3DTilt(el: HTMLElement | null) {
  if (!el) return;
  el.style.setProperty('--tilt-rx', '0deg');
  el.style.setProperty('--tilt-ry', '0deg');
  el.style.setProperty('--tilt-z', '0px');
  el.style.setProperty('--glare-o', '0');
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  disabled = false,
  highlight = false,
  selected = false,
  badge,
  animateLand = false,
  flipIn = false,
  dealDelayMs,
  patternOverride,
  faceStyleOverride,
  cornerStyleOverride,
  depthFinishOverride,
  onClick,
}) => {
  const { prefs } = useTablePrefs();
  const baseTheme = CARD_THEME_STYLES[prefs.cardTheme] ?? CARD_THEME_STYLES.royal_navy;
  const resolvedPattern = patternOverride ?? prefs.cardPattern;
  const resolvedFaceStyle = faceStyleOverride ?? prefs.cardFaceStyle;
  const resolvedCornerStyle = cornerStyleOverride ?? prefs.cardCornerStyle ?? 'classic';
  const resolvedDepthFinish = depthFinishOverride ?? prefs.cardDepthFinish ?? 'matte_linen';
  const depthFinishCls = DEPTH_FINISH_CLASSES[resolvedDepthFinish] ?? '';
  const faceOverride = FACE_STYLE_OVERRIDES[resolvedFaceStyle] ?? FACE_STYLE_OVERRIDES.classic_ivory;
  const isDarkFace = Boolean(faceOverride.isDark);
  const resolvedBackAccent = prefs.useCustomCardColors ? prefs.customCardAccent : baseTheme.backAccentHex;
  const resolvedBackSecondary = prefs.useCustomCardColors ? lightenHex(prefs.customCardAccent, 1.08) : baseTheme.backSecondaryHex;
  const resolvedBackCenter = prefs.useCustomCardColors ? darkenHex(prefs.customCardPrimary, 0.72) : baseTheme.backCenterHex;
  const theme = {
    ...baseTheme,
    faceBg: faceOverride.faceBg || baseTheme.faceBg,
    faceIdleBorder: faceOverride.border || baseTheme.faceIdleBorder,
    faceInnerTrim: faceOverride.inner || baseTheme.faceInnerTrim,
  };
  const customBackStyle: React.CSSProperties | undefined = prefs.useCustomCardColors
    ? {
        backgroundImage: `linear-gradient(145deg, ${lightenHex(prefs.customCardPrimary, 1.32)} 0%, ${prefs.customCardPrimary} 52%, ${darkenHex(prefs.customCardPrimary, 0.48)} 100%)`,
        borderColor: `${prefs.customCardAccent}B8`,
      }
    : undefined;
  const interactive = Boolean(onClick) && !disabled;
  const isJoker = Boolean(
    card &&
      (card.rank === '★' ||
        card.rank === '☆' ||
        (card as CardData & { isJoker?: boolean; jokerType?: string }).isJoker ||
        (card as CardData & { jokerType?: string }).jokerType)
  );
  const jokerVariant: 'red' | 'black' =
    (card as CardData & { jokerType?: string })?.jokerType === 'black' || card?.rank === '☆'
      ? 'black'
      : 'red';
  const { wiggling, triggerWiggle } = useTouchWiggle(interactive);
  const cardRef = useRef<HTMLElement | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const [tapFx, setTapFx] = useState<{ id: number; rx: number; ry: number; featured: boolean } | null>(null);
  const sizeCls = SIZE_CLASSES[size];

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  const handlePointerMove3D = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (disabled || e.pointerType === 'touch') return;
      applyCard3DTilt(e.currentTarget, e.clientX, e.clientY, playable || selected ? 18 : 12);
    },
    [disabled, playable, selected]
  );

  const handlePointerLeave3D = useCallback((e: React.PointerEvent<HTMLElement>) => {
    resetCard3DTilt(e.currentTarget);
  }, []);

  const fireCardTapVisuals = useCallback(
    (clientX: number, clientY: number, el: HTMLElement | null) => {
      if (!card || disabled) return;
      const rect = el?.getBoundingClientRect();
      const x = clientX > 0 ? clientX : rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const y = clientY > 0 ? clientY : rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const rx = rect && rect.width > 0 ? ((x - rect.left) / rect.width) * 100 : 50;
      const ry = rect && rect.height > 0 ? ((y - rect.top) / rect.height) * 100 : 50;

      const isFeaturedCard = Boolean(
        ['A', 'K', 'Q', 'J'].includes(card.rank) || isJoker || selected || highlight || badge || size === 'lg'
      );

      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
      setTapFx({ id: Date.now() + Math.random(), rx, ry, featured: isFeaturedCard });
      tapTimerRef.current = window.setTimeout(() => {
        tapTimerRef.current = null;
        setTapFx(null);
      }, isFeaturedCard ? 660 : 540);

      playChannelCue('cardPlay');
      triggerCardTap3D({
        x,
        y,
        suit: card.suit,
        rank: card.rank,
        label: isFeaturedCard ? card.rank : undefined,
        intensity: isFeaturedCard ? 'high' : 'normal',
        featured: isFeaturedCard,
      });
    },
    [badge, card, disabled, highlight, isJoker, selected, size]
  );

  if (faceDown || !card) {
    return (
      <div
        onPointerMove={size !== 'sm' ? handlePointerMove3D : undefined}
        onPointerLeave={size !== 'sm' ? handlePointerLeave3D : undefined}
        style={customBackStyle}
        className={`${sizeCls} ${size !== 'sm' ? 'card-3d-tilt-surface' : ''} ${depthFinishCls} ${
          prefs.useCustomCardColors ? '' : `bg-gradient-to-br ${theme.backOuter}`
        } border shadow-[0_5px_14px_rgba(0,0,0,0.5),0_2px_0_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.24)] flex items-center justify-center select-none shrink-0 relative overflow-hidden`}
      >
        <ArabesqueBackArt
          accent={resolvedBackAccent}
          secondary={resolvedBackSecondary}
          centerFill={resolvedBackCenter}
          pattern={resolvedPattern}
        />
        <div className="absolute inset-0 card-specular-gloss opacity-45 pointer-events-none" aria-hidden="true" />
        <div className="absolute inset-0 card-3d-glare pointer-events-none z-20" aria-hidden="true" />
      </div>
    );
  }

  const isRed = SUIT_IS_RED[card.suit];
  const isCourt = ['K', 'Q', 'J'].includes(card.rank);
  const isAce = card.rank === 'A';
  const isAceOfSpades = isAce && card.suit === 'spades';
  const pipLayout = PIP_LAYOUTS[card.rank];

  const cornerSuitSize =
    size === 'sm' ? 'w-2 h-2' : size === 'md' ? 'w-2.5 h-2.5 sm:w-3 sm:h-3' : 'w-3.5 h-3.5';
  const pipSizeClass =
    size === 'lg' ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-2.5 h-2.5';

  const entryAnim = tapFx
    ? tapFx.featured
      ? 'card-3d-featured-pop z-40'
      : 'card-3d-tap-pop z-40'
    : wiggling
      ? 'animate-card-wiggle z-40'
      : flipIn
        ? 'animate-card-3d-flip'
        : animateLand
          ? 'animate-card-land'
          : 'animate-card-pop';

  const baseClasses = `${sizeCls} card-3d-tilt-surface ${depthFinishCls} ${faceOverride.surfaceClass ?? ''} bg-gradient-to-br ${theme.faceBg} border select-none shrink-0 flex flex-col justify-between p-[3px] sm:p-1.5 relative touch-manipulation overflow-hidden ${entryAnim} ${
    isDarkFace
      ? isRed
        ? 'text-[#FB7185]'
        : 'text-[#F8FAFC]'
      : isRed
        ? 'text-[#C81E2B]'
        : 'text-[#0F172A]'
  } ${
    selected
      ? 'border-[#D99B26] ring-2 ring-[#F5C542] -translate-y-3 scale-[1.05] z-30 shadow-[0_18px_30px_rgba(0,0,0,0.56),0_3px_0_#A67B27,0_0_18px_rgba(245,197,66,0.4)]'
      : highlight
        ? 'border-[#F5C542] ring-2 ring-[#E9AE3B]/85 z-10 shadow-[0_12px_24px_rgba(217,155,38,0.36),0_2px_0_rgba(166,123,39,0.7),0_4px_10px_rgba(0,0,0,0.35)]'
        : playable
          ? 'border-[#D99B26]/85 ring-1 ring-[#FDE68A]/45 brightness-[1.03] hover:border-[#F5C542] hover:-translate-y-3 hover:scale-[1.05] hover:z-30 focus-visible:z-30 hover:shadow-[0_18px_28px_rgba(0,0,0,0.5),0_3px_0_rgba(180,120,17,0.85),0_0_16px_rgba(245,197,66,0.3)] shadow-[0_6px_14px_rgba(0,0,0,0.38),0_2px_0_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.88)]'
          : `${theme.faceIdleBorder} shadow-[0_4px_10px_rgba(0,0,0,0.28),0_2px_0_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.82)]`
  } ${disabled ? 'brightness-[0.58] saturate-[0.68] cursor-not-allowed' : interactive ? 'cursor-pointer' : ''}`;

  const inlineStyle: React.CSSProperties | undefined =
    dealDelayMs !== undefined ? { animationDelay: `${dealDelayMs}ms` } : undefined;

  const renderCenterArtwork = () => {
    if (isJoker) {
      return (
        <div className="self-center flex items-center justify-center relative z-10 w-full px-1">
          <JokerJesterArt
            variant={jokerVariant}
            className={size === 'sm' ? 'w-5 h-7' : size === 'lg' ? 'w-12 h-16 sm:w-14 sm:h-[4.5rem]' : 'w-9 h-12 sm:w-10 sm:h-14'}
          />
        </div>
      );
    }

    // Small micro cards keep a crisp oversized center suit for maximum readability
    if (size === 'sm') {
      return (
        <div className="self-center flex items-center justify-center relative z-10">
          {isCourt ? (
            <div className="flex flex-col items-center leading-none gap-0.5">
              <CourtCrownIcon rank={card.rank} className="w-3.5 h-2" />
              <SuitVector suit={card.suit} className="w-3 h-3" />
            </div>
          ) : (
            <SuitVector suit={card.suit} className="w-3.5 h-3.5" />
          )}
        </div>
      );
    }

    // Royal Ace Medallion
    if (isAce) {
      return (
        <div className="self-center flex items-center justify-center relative z-10">
          <div
            className={`relative rounded-full flex items-center justify-center ${
              isAceOfSpades
                ? 'w-8 h-8 sm:w-11 sm:h-11 border-2 border-[#D99B26]/80 bg-gradient-to-br from-[#1E293B]/[0.08] via-transparent to-[#D99B26]/[0.16] shadow-inner'
                : `w-7 h-7 sm:w-10 sm:h-10 border ${theme.courtBorder} bg-gradient-to-br ${theme.courtBg}`
            }`}
          >
            <SuitVector
              suit={card.suit}
              className={
                size === 'lg' ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-4 h-4 sm:w-6 sm:h-6'
              }
            />
            {isAceOfSpades && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#D99B26] absolute -top-1 left-1/2 -translate-x-1/2 shadow-sm"
              />
            )}
          </div>
        </div>
      );
    }

    // Ornate Court Cards (K / Q / J)
    if (isCourt) {
      return (
        <div className="self-center flex items-center justify-center relative z-10 w-[72%] sm:w-[70%]">
          <div
            className={`w-full rounded-md border ${theme.courtBorder} bg-gradient-to-b ${theme.courtBg} px-1 py-1 sm:py-1.5 flex flex-col items-center justify-center gap-0.5 shadow-inner`}
          >
            <CourtCrownIcon
              rank={card.rank}
              className={size === 'lg' ? 'w-7 h-4 sm:w-8 sm:h-5' : 'w-5 h-3 sm:w-6 sm:h-4'}
            />
            <SuitVector
              suit={card.suit}
              className={size === 'lg' ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-3.5 h-3.5 sm:w-5 sm:h-5'}
            />
          </div>
        </div>
      );
    }

    // Classic Authentic Pip Layouts (2–10)
    if (pipLayout) {
      return (
        <div
          aria-hidden="true"
          className="absolute inset-x-[18%] sm:inset-x-[20%] inset-y-[14%] sm:inset-y-[16%] pointer-events-none z-10"
        >
          {pipLayout.map(([x, y, flip], idx) => (
            <div
              key={idx}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: `translate(-50%, -50%)${flip ? ' rotate(180deg)' : ''}`,
              }}
              className="absolute flex items-center justify-center"
            >
              <SuitVector
                suit={card.suit}
                className={
                  pipLayout.length >= 9
                    ? size === 'lg'
                      ? 'w-2.5 h-2.5 sm:w-3 sm:h-3'
                      : 'w-2 h-2'
                    : pipSizeClass
                }
              />
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="self-center flex items-center justify-center relative z-10">
        <SuitVector suit={card.suit} className={size === 'lg' ? 'w-7 h-7' : 'w-5 h-5'} />
      </div>
    );
  };

  const content = (
    <>
      {/* Subtle air-cushion linen paper weave & bevel specular sheen */}
      <div aria-hidden="true" className="absolute inset-0 card-linen-texture pointer-events-none" />
      <div aria-hidden="true" className="absolute inset-0 card-specular-gloss opacity-50 pointer-events-none" />

      {/* Delicate inner frame trim */}
      <div className={`inset-[3px] absolute rounded-[5px] border ${theme.faceInnerTrim} pointer-events-none`} />

      {/* Top-corner subtle gold halo rim for selected / highlighted cards */}
      {(selected || highlight) && (
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-[inherit] border border-[#F5C542]/75 animate-card-glow pointer-events-none z-20"
        />
      )}

      {/* Top-right corner index in RTL hand (LTR locked so 10 renders cleanly) */}
      <div
        dir="ltr"
        className={`flex flex-col items-center leading-none self-start font-mono font-extrabold z-10 ${
          resolvedCornerStyle === 'jumbo_pro'
            ? size === 'sm'
              ? 'text-[11px]'
              : size === 'md'
                ? 'text-[13px] sm:text-[15px]'
                : 'text-base sm:text-lg'
            : resolvedCornerStyle === 'royal_gold'
              ? `px-1 py-0.5 rounded-[4px] border ${
                  isDarkFace
                    ? 'border-[#F3CB6E]/55 bg-[#D9A441]/15'
                    : 'border-[#D9A441]/60 bg-[#FEF3C7]/55'
                }`
              : ''
        }`}
      >
        <span className="tracking-tighter">{card.rank}</span>
        <SuitVector
          suit={card.suit}
          className={
            resolvedCornerStyle === 'jumbo_pro' && size !== 'sm'
              ? 'w-3.5 h-3.5 sm:w-4 sm:h-4'
              : cornerSuitSize
          }
        />
      </div>

      {/* Center pip grid / court emblem / royal Ace medallion */}
      {renderCenterArtwork()}

      {/* Bottom corner index */}
      <div
        dir="ltr"
        className={`flex flex-col items-center leading-none self-end rotate-180 font-mono font-extrabold z-10 ${
          resolvedCornerStyle === 'jumbo_pro'
            ? size === 'sm'
              ? 'text-[11px]'
              : size === 'md'
                ? 'text-[13px] sm:text-[15px]'
                : 'text-base sm:text-lg'
            : resolvedCornerStyle === 'royal_gold'
              ? `px-1 py-0.5 rounded-[4px] border ${
                  isDarkFace
                    ? 'border-[#F3CB6E]/55 bg-[#D9A441]/15'
                    : 'border-[#D9A441]/60 bg-[#FEF3C7]/55'
                }`
              : ''
        }`}
      >
        <span className="tracking-tighter">{card.rank}</span>
        <SuitVector
          suit={card.suit}
          className={
            resolvedCornerStyle === 'jumbo_pro' && size !== 'sm'
              ? 'w-3.5 h-3.5 sm:w-4 sm:h-4'
              : cornerSuitSize
          }
        />
      </div>

      {badge && (
        <span className="absolute top-0.5 left-0.5 z-30 px-1 py-[1px] rounded bg-gradient-to-b from-rose-500 to-rose-700 text-white text-[8px] sm:text-[9px] font-extrabold leading-tight shadow-sm pointer-events-none">
          {badge}
        </span>
      )}

      {/* Dynamic 3D pointer-tracked specular light glare */}
      <div aria-hidden="true" className="absolute inset-0 card-3d-glare pointer-events-none z-20" />

      {/* One-shot holographic foil sweep & surface ripple on card click/tap */}
      {tapFx && (
        <div
          key={tapFx.id}
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none z-30"
        >
          {tapFx.featured ? (
            <>
              {/* Radiant golden flash bloom across featured card */}
              <div className="absolute inset-0 featured-card-gold-bloom" />
              {/* High-energy gold-white metallic sweep */}
              <div className="absolute inset-y-0 w-3/4 featured-card-gold-sweep" />
              {/* Crisp golden rim pulse */}
              <div
                className="absolute inset-0 rounded-[inherit] border-2 border-[#FEF08A]"
                style={{
                  boxShadow:
                    'inset 0 0 18px rgba(250,204,21,0.85), 0 0 22px rgba(245,197,66,0.9)',
                }}
              />
              {/* 6 bursting golden diamond sparkles */}
              {[
                { x: -34, y: -38 },
                { x: 34, y: -36 },
                { x: -42, y: 2 },
                { x: 42, y: 0 },
                { x: -28, y: 38 },
                { x: 28, y: 36 },
              ].map((sp, i) => (
                <span
                  key={i}
                  className="absolute left-1/2 top-1/2 w-2 h-2 rounded-[1px] bg-[#FEF9C3] featured-card-spark"
                  style={
                    {
                      '--spark-x': `${sp.x}px`,
                      '--spark-y': `${sp.y}px`,
                      boxShadow: '0 0 10px #FACC15, 0 0 18px #F59E0B',
                    } as React.CSSProperties
                  }
                />
              ))}
            </>
          ) : (
            <div className="absolute inset-y-0 w-2/3 card-3d-foil-sweep" />
          )}
          <span
            className="absolute w-10 h-10 rounded-full border-2 fx-3d-card-ripple"
            style={{
              left: `${tapFx.rx}%`,
              top: `${tapFx.ry}%`,
              borderColor: tapFx.featured
                ? 'rgba(254,240,138,0.98)'
                : isRed
                  ? 'rgba(251,113,133,0.9)'
                  : 'rgba(245,197,66,0.92)',
              boxShadow: tapFx.featured
                ? '0 0 18px rgba(250,204,21,0.95)'
                : isRed
                  ? '0 0 12px rgba(251,113,133,0.75)'
                  : '0 0 12px rgba(245,197,66,0.75)',
            }}
          />
        </div>
      )}

      {disabled && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#06110B]/30 pointer-events-none z-20"
        />
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        ref={(node) => {
          cardRef.current = node;
        }}
        type="button"
        disabled={disabled}
        onPointerDown={triggerWiggle}
        onPointerMove={handlePointerMove3D}
        onPointerLeave={handlePointerLeave3D}
        onClick={(e) => {
          fireCardTapVisuals(e.clientX, e.clientY, e.currentTarget);
          onClick();
        }}
        style={inlineStyle}
        aria-label={isJoker ? (jokerVariant === 'black' ? 'ميكر' : 'جوكر') : `${card.rank} ${SUIT_NAMES_AR[card.suit]}`}
        className={baseClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      ref={(node) => {
        cardRef.current = node;
      }}
      onPointerMove={size !== 'sm' ? handlePointerMove3D : undefined}
      onPointerLeave={size !== 'sm' ? handlePointerLeave3D : undefined}
      style={inlineStyle}
      className={baseClasses}
    >
      {content}
    </div>
  );
};

export type HandCardSize = 'sm' | 'md' | 'lg' | 'uno' | 'okey';

const CARD_WIDTH_MAP: Record<HandCardSize, { mobile: number; desktop: number }> = {
  sm: { mobile: 32, desktop: 36 },
  md: { mobile: 48, desktop: 64 },
  lg: { mobile: 64, desktop: 80 },
  uno: { mobile: 48, desktop: 56 },
  okey: { mobile: 40, desktop: 48 },
};

interface CardHandProps {
  children: React.ReactNode;
  count: number;
  cardSize?: HandCardSize;
  className?: string;
  enableDragSort?: boolean;
  enableDealAnimation?: boolean;
  onReorder?: (fromIndex: number, toIndex: number) => void;
}

export const CardHand: React.FC<CardHandProps> = ({
  children,
  count,
  cardSize = 'md',
  className = '',
  enableDragSort = true,
  enableDealAnimation = true,
  onReorder,
}) => {
  const { prefs } = useTablePrefs();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 24, 920) : 360
  );

  // Key-based local visual order so every card game gets smooth drag-to-sort instantly
  const [orderKeys, setOrderKeys] = useState<string[]>([]);
  const [dealEpoch, setDealEpoch] = useState(0);
  const [isDealing, setIsDealing] = useState(enableDealAnimation);
  const prevLenRef = useRef(0);
  const prevKeysRef = useRef<string[]>([]);
  const dealTimerRef = useRef<number | null>(null);

  // Active drag state
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragDeltaX, setDragDeltaX] = useState(0);
  const [droppedKey, setDroppedKey] = useState<string | null>(null);
  const dragSessionRef = useRef<{
    key: string;
    startX: number;
    startIndex: number;
    currentIndex: number;
    stepPx: number;
    isRtl: boolean;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const rawEntries = useMemo(() => {
    const arr = React.Children.toArray(children);
    return arr.map((child, idx) => ({
      key: React.isValidElement(child) && child.key != null ? String(child.key) : `__idx_${idx}`,
      node: child,
    }));
  }, [children]);

  // Reconcile custom order keys safely when cards are added/removed/dealt
  useEffect(() => {
    const currentKeys = rawEntries.map((e) => e.key);
    const keySet = new Set(currentKeys);
    const prevLen = prevLenRef.current;
    const prevKeys = prevKeysRef.current;

    // Trigger deal show on initial deal, big batch add, OR full hand replacement (same size new round)
    const overlapCount =
      prevKeys.length >= 4 ? currentKeys.filter((k) => prevKeys.includes(k)).length : -1;
    const isFreshDeal =
      currentKeys.length >= 4 &&
      (prevLen === 0 || currentKeys.length - prevLen >= 4 || overlapCount === 0);

    if (isFreshDeal) {
      setDealEpoch((e) => e + 1);
      // Reset visual order on a full fresh deal.
      setOrderKeys(currentKeys);
      if (enableDealAnimation) {
        setIsDealing(true);
        if (dealTimerRef.current !== null) window.clearTimeout(dealTimerRef.current);
        const stepMs = currentKeys.length > 10 ? 34 : 44;
        const lastDelayMs = Math.min((currentKeys.length - 1) * stepMs, 520);
        dealTimerRef.current = window.setTimeout(() => {
          dealTimerRef.current = null;
          setIsDealing(false);
        }, lastDelayMs + 820);
        sound.cardShuffleDeal(currentKeys.length);

        const theme = CARD_THEME_STYLES[prefs.cardTheme];
        playChannelCue('cardDeal');
        speakCommentary('deal');
        triggerCardDealShow({
          cardCount: currentKeys.length,
          seats: cardSize === 'sm' ? 2 : 4,
          accentColor: theme.backAccentHex,
          deckColor: theme.backCenterHex,
          deckHighlight: '#FDE68A',
        });
      } else {
        // Studio previews must not launch the screen-wide gameplay deal FX.
        setIsDealing(false);
      }
    } else {
      setOrderKeys((prev) => {
        const kept = prev.filter((k) => keySet.has(k));
        const keptSet = new Set(kept);
        const added = currentKeys.filter((k) => !keptSet.has(k));
        return [...kept, ...added];
      });
    }
    prevLenRef.current = currentKeys.length;
    prevKeysRef.current = currentKeys;
  }, [cardSize, enableDealAnimation, prefs.cardTheme, rawEntries]);

  useEffect(() => {
    return () => {
      if (dealTimerRef.current !== null) window.clearTimeout(dealTimerRef.current);
    };
  }, []);

  const orderedEntries = useMemo(() => {
    if (orderKeys.length === 0) return rawEntries;
    const map = new Map(rawEntries.map((e) => [e.key, e]));
    const result: typeof rawEntries = [];
    const seen = new Set<string>();
    for (const k of orderKeys) {
      const item = map.get(k);
      if (item && !seen.has(k)) {
        result.push(item);
        seen.add(k);
      }
    }
    for (const e of rawEntries) {
      if (!seen.has(e.key)) {
        result.push(e);
      }
    }
    return result;
  }, [orderKeys, rawEntries]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(() => {
      // clientWidth includes the hand's horizontal padding. The layout
      // calculation below subtracts that padding explicitly, so using
      // contentRect here would make the card size switch one breakpoint early.
      const width = el.clientWidth;
      if (width > 0) setContainerWidth(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const n = Math.max(count, orderedEntries.length);
  const isWide = containerWidth >= 640;
  const dims = CARD_WIDTH_MAP[cardSize];
  const cardW = isWide ? dims.desktop : dims.mobile;
  // The outer hand has 8px horizontal padding on each side. Reserve that
  // padding plus a little room for the rotated edge cards before calculating
  // the overlap; otherwise a dense hand looks fitted but still overflows.
  const available = Math.max(180, containerWidth - 24);

  // Compute adaptive horizontal gap (positive spread when space permits, safe overlap when narrow)
  let gapPx = 8;
  if (n > 1) {
    const rawTotal = n * cardW;
    if (rawTotal < available) {
      const sparePerGap = Math.floor((available - rawTotal) / (n - 1));
      gapPx = Math.max(3, Math.min(isWide ? 11 : 8, sparePerGap));
    } else {
      const neededOverlap = Math.ceil((rawTotal - available) / (n - 1));
      // Banakil deals 18 cards. On a phone, keeping the usual 22px visible
      // strip makes the hand wider than the table, so let dense hands overlap
      // a little further while retaining a readable corner index.
      const minVisible = !isWide && n > 12 ? 12 : cardW >= 60 ? 30 : 22;
      const maxOverlap = Math.max(8, cardW - minVisible);
      gapPx = -Math.min(neededOverlap, maxOverlap);
    }
  }
  const slotStepPx = Math.max(8, cardW + gapPx);

  // Ergonomic curved handheld fan arc with bottom-center pivot
  const maxTotalSpanDeg = gapPx >= 0 ? 15 : 8;
  const stepDeg = n > 1 ? Math.min(gapPx >= 0 ? 2.1 : 1.05, maxTotalSpanDeg / n) : 0;
  const maxArcDrop = gapPx >= 0 ? 10 : 5;
  const halfSpan = (n - 1) / 2;

  const startCardDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, key: string, idx: number) => {
      if (!enableDragSort || orderedEntries.length < 2) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const isRtl =
        containerRef.current !== null &&
        window.getComputedStyle(containerRef.current).direction === 'rtl';

      dragSessionRef.current = {
        key,
        startX: e.clientX,
        startIndex: idx,
        currentIndex: idx,
        stepPx: slotStepPx,
        isRtl,
        moved: false,
      };
      suppressClickRef.current = false;

      const onMove = (ev: PointerEvent) => {
        const session = dragSessionRef.current;
        if (!session) return;
        const rawDelta = ev.clientX - session.startX;
        if (!session.moved && Math.abs(rawDelta) < 9) return;

        if (!session.moved) {
          session.moved = true;
          suppressClickRef.current = true;
          setDraggingKey(session.key);
          sound.cardDraw('discard');
        }

        setDragDeltaX(rawDelta);

        const dirDelta = session.isRtl ? -rawDelta : rawDelta;
        const shiftSlots = Math.round(dirDelta / session.stepPx);
        const targetIndex = Math.max(
          0,
          Math.min(orderedEntries.length - 1, session.startIndex + shiftSlots)
        );

        if (targetIndex !== session.currentIndex) {
          const prevIdx = session.currentIndex;
          session.currentIndex = targetIndex;
          session.startIndex = targetIndex;
          session.startX += session.isRtl
            ? -(targetIndex - prevIdx) * session.stepPx
            : (targetIndex - prevIdx) * session.stepPx;
          setDragDeltaX(ev.clientX - session.startX);

          setOrderKeys((prev) => {
            const base = prev.length > 0 ? [...prev] : orderedEntries.map((item) => item.key);
            const curPos = base.indexOf(session.key);
            if (curPos === -1 || curPos === targetIndex) return base;
            const [removed] = base.splice(curPos, 1);
            base.splice(targetIndex, 0, removed);
            return base;
          });
          sound.cardSort();
          onReorder?.(prevIdx, targetIndex);
        }
      };

      const onEnd = () => {
        const session = dragSessionRef.current;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);

        if (session?.moved) {
          setDroppedKey(session.key);
          sound.cardDrop();
          window.setTimeout(() => {
            setDroppedKey((cur) => (cur === session.key ? null : cur));
          }, 260);
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 120);
        }
        dragSessionRef.current = null;
        setDraggingKey(null);
        setDragDeltaX(0);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    },
    [enableDragSort, onReorder, orderedEntries, slotStepPx]
  );

  const handleClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return (
    <div
      ref={containerRef}
      onClickCapture={handleClickCapture}
      className={`card-3d-stage w-full overflow-x-auto no-scrollbar pt-7 pb-4 px-2 ${className}`}
    >
      <div className="w-max min-w-full flex flex-nowrap items-end justify-center">
        {orderedEntries.map((entry, idx) => {
          const offsetFromCenter = idx - halfSpan;
          const rotateDeg = n > 1 ? Number((-offsetFromCenter * stepDeg).toFixed(2)) : 0;
          const normEdge = halfSpan > 0 ? Math.abs(offsetFromCenter) / halfSpan : 0;
          const arcY = n > 2 ? Math.round(normEdge * normEdge * maxArcDrop) : 0;
          const stepMs = n > 10 ? 34 : 44;
          const dealDelay = Math.min(idx * stepMs, 520);
          // Smooth parabolic curve launching from the center dealer deck toward each fanned slot
          const dealOffsetX = Math.round(-offsetFromCenter * (isWide ? 34 : 20));
          const dealOffsetY = Math.round(-(isWide ? 210 : 175) + normEdge * 22);
          const dealRot = Math.round(-offsetFromCenter * 4.5);
          const isDragging = draggingKey === entry.key;
          const isJustDropped = droppedKey === entry.key;
          const dragTiltY = Math.max(-22, Math.min(22, dragDeltaX * 0.22));
          const dragRotZ = Math.max(-10, Math.min(10, dragDeltaX * 0.08));

          return (
            <div
              key={`${entry.key}-${dealEpoch}`}
              onPointerDown={(e) => startCardDrag(e, entry.key, idx)}
              style={
                {
                  marginInlineStart: idx === 0 ? 0 : `${gapPx}px`,
                  transform: `translateY(${arcY}px) rotate(${rotateDeg}deg)`,
                  transformOrigin: 'bottom center',
                  zIndex: isDragging ? 60 : idx + 1,
                } as React.CSSProperties
              }
              className={`shrink-0 transition-transform duration-150 ${
                isDragging
                  ? '!z-[60]'
                  : 'hover:!z-40 hover:!-translate-y-4 focus-within:!z-40'
              }`}
            >
              <div
                className={`relative ${
                  isDragging
                    ? 'card-3d-dragging cursor-grabbing'
                    : isJustDropped
                      ? 'animate-card-3d-drop'
                      : isDealing
                        ? 'animate-card-deal-3d'
                        : ''
                }`}
                style={
                  {
                    '--deal-delay': `${dealDelay}ms`,
                    '--deal-x': `${dealOffsetX}px`,
                    '--deal-y': `${dealOffsetY}px`,
                    '--deal-rot': `${dealRot}deg`,
                    '--drag-x': `${isDragging ? dragDeltaX : 0}px`,
                    '--drag-ry': `${isDragging ? dragTiltY : 0}deg`,
                    '--drag-rot': `${isDragging ? dragRotZ : 0}deg`,
                  } as React.CSSProperties
                }
              >
                {entry.node}
                {isDealing && !isDragging && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[9px] overflow-hidden pointer-events-none z-40"
                  >
                    <div
                      className="absolute inset-y-0 w-2/3 deal-sheen-wave"
                      style={
                        {
                          '--sheen-delay': `${dealDelay + 340}ms`,
                        } as React.CSSProperties
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
