import React, { useEffect, useRef, useState } from 'react';
import { Award, Crown, Flame, ShieldCheck, Sparkles, Swords, Trophy, Zap } from 'lucide-react';
import {
  CardDealShowEvent,
  CardTapFxEvent,
  MajorMoveFxEvent,
  MajorMoveKind,
  subscribeVisualFx,
} from '../utils/visualFx';

interface ShardSpec {
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  size: number;
  shape: 'diamond' | 'bar';
  useAccent: boolean;
}

const TAP_SHARDS: ShardSpec[] = Array.from({ length: 8 }, (_, idx) => {
  const angle = (idx / 8) * Math.PI * 2 + 0.2;
  const dist = idx % 2 === 0 ? 56 : 74;
  return {
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist - 12),
    tz: idx % 2 === 0 ? 78 : 54,
    rx: (idx % 2 === 0 ? 1 : -1) * (180 + idx * 24),
    ry: (idx % 3 === 0 ? -1 : 1) * (220 + idx * 18),
    rz: idx * 45,
    size: idx % 2 === 0 ? 8 : 6,
    shape: idx % 2 === 0 ? 'diamond' : 'bar',
    useAccent: idx % 2 === 1,
  };
});

const MAJOR_SHARDS: ShardSpec[] = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const dist = idx % 2 === 0 ? 142 : 196;
  return {
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    tz: idx % 2 === 0 ? 130 : 85,
    rx: (idx % 2 === 0 ? 1 : -1) * (240 + idx * 20),
    ry: (idx % 2 === 0 ? -1 : 1) * (290 + idx * 16),
    rz: idx * 26,
    size: idx % 3 === 0 ? 11 : 8,
    shape: idx % 2 === 0 ? 'diamond' : 'bar',
    useAccent: idx % 2 === 1,
  };
});

function renderMajorIcon(kind: MajorMoveKind, color: string) {
  const style = { color };
  switch (kind) {
    case 'jackpot':
      return <Crown className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'round_win':
      return <Trophy className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'ko_strike':
      return <Zap className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'basra':
      return <Flame className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'power_move':
      return <Swords className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'trump':
      return <ShieldCheck className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'combo':
      return <Sparkles className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
    case 'meld':
    case 'trick_win':
    default:
      return <Award className="w-8 h-8 sm:w-9 sm:h-9" style={style} />;
  }
}

interface DealSeatTarget {
  ex: number;
  ey: number;
  arcX: number;
  arcY: number;
  endRot: number;
  midRot: number;
  spinY: number;
  rippleX: number;
  rippleY: number;
}

function buildSeatTargets(seats: number, isNarrow: boolean): DealSeatTarget[] {
  const rx = isNarrow ? 132 : 265;
  const ryTop = isNarrow ? 175 : 225;
  const ryBottom = isNarrow ? 205 : 245;

  if (seats === 2) {
    return [
      { ex: 0, ey: ryBottom, arcX: -32, arcY: -28, endRot: 0, midRot: 12, spinY: 180, rippleX: 0, rippleY: ryBottom },
      { ex: 0, ey: -ryTop, arcX: 32, arcY: 18, endRot: 180, midRot: -12, spinY: -160, rippleX: 0, rippleY: -ryTop },
    ];
  }

  return [
    // South (Player)
    { ex: 0, ey: ryBottom, arcX: -34, arcY: -26, endRot: 0, midRot: 14, spinY: 180, rippleX: 0, rippleY: ryBottom },
    // West (Left Seat)
    { ex: -rx, ey: -10, arcX: -14, arcY: -54, endRot: 86, midRot: -24, spinY: -155, rippleX: -rx, rippleY: -10 },
    // North (Partner / Top Seat)
    { ex: 0, ey: -ryTop, arcX: 34, arcY: 14, endRot: 180, midRot: 18, spinY: 170, rippleX: 0, rippleY: -ryTop },
    // East (Right Seat)
    { ex: rx, ey: -10, arcX: 14, arcY: -54, endRot: -86, midRot: 24, spinY: 155, rippleX: rx, rippleY: -10 },
  ];
}

export const Action3DFxOverlay: React.FC = () => {
  const [tapBursts, setTapBursts] = useState<CardTapFxEvent[]>([]);
  const [majorBurst, setMajorBurst] = useState<MajorMoveFxEvent | null>(null);
  const [dealShow, setDealShow] = useState<CardDealShowEvent | null>(null);
  const timersRef = useRef<Set<number>>(new Set());
  const majorTimerRef = useRef<number | null>(null);
  const dealTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeVisualFx((msg) => {
      if (msg.type === 'card_tap') {
        const evt = msg.payload;
        setTapBursts((prev) => {
          const next = [...prev, evt];
          return next.length > 6 ? next.slice(next.length - 6) : next;
        });
        const t = window.setTimeout(() => {
          timersRef.current.delete(t);
          setTapBursts((prev) => prev.filter((item) => item.id !== evt.id));
        }, 780);
        timersRef.current.add(t);
      } else if (msg.type === 'major_move') {
        if (majorTimerRef.current !== null) {
          window.clearTimeout(majorTimerRef.current);
        }
        setMajorBurst(msg.payload);
        majorTimerRef.current = window.setTimeout(() => {
          setMajorBurst(null);
          majorTimerRef.current = null;
        }, 1080);
      } else if (msg.type === 'card_deal') {
        if (dealTimerRef.current !== null) {
          window.clearTimeout(dealTimerRef.current);
        }
        setDealShow(msg.payload);
        const totalFlights = Math.min(20, Math.max(12, msg.payload.cardCount * 2));
        const durationMs = Math.min(1850, 960 + totalFlights * 44);
        dealTimerRef.current = window.setTimeout(() => {
          setDealShow(null);
          dealTimerRef.current = null;
        }, durationMs);
      }
    });

    const timers = timersRef.current;
    return () => {
      unsubscribe();
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
      if (majorTimerRef.current !== null) {
        window.clearTimeout(majorTimerRef.current);
      }
      if (dealTimerRef.current !== null) {
        window.clearTimeout(dealTimerRef.current);
      }
    };
  }, []);

  if (tapBursts.length === 0 && !majorBurst && !dealShow) return null;

  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const dealFlights = dealShow
    ? (() => {
        const targets = buildSeatTargets(dealShow.seats, isNarrow);
        const total = Math.min(20, Math.max(12, dealShow.cardCount >= 10 ? 16 : 12));
        return Array.from({ length: total }, (_, idx) => {
          const seatIdx = idx % targets.length;
          const wave = Math.floor(idx / targets.length);
          const target = targets[seatIdx];
          const jitterX = (wave - 1.5) * (seatIdx === 0 || seatIdx === 2 ? (isNarrow ? 16 : 26) : 6);
          const jitterY = (wave - 1.5) * (seatIdx === 1 || seatIdx === 3 ? 12 : 4);
          return {
            idx,
            seatIdx,
            delay: 110 + idx * 42,
            flightMs: 540 + (wave % 2) * 35,
            endX: Math.round(target.ex + jitterX),
            endY: Math.round(target.ey + jitterY),
            arcX: target.arcX + (wave % 2 === 0 ? -10 : 10),
            arcY: target.arcY,
            startRot: (idx % 2 === 0 ? -1 : 1) * (5 + wave * 2),
            midRot: target.midRot + (wave - 1) * 4,
            endRot: target.endRot + (wave - 1.5) * 4,
            spinY: target.spinY,
            landY: seatIdx === 0 ? 180 : 0,
            rippleX: target.rippleX,
            rippleY: target.rippleY,
            isFirstForSeat: wave === 0,
            isLastForSeat: wave === Math.floor((total - 1) / targets.length),
          };
        });
      })()
    : [];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[65] pointer-events-none overflow-hidden fx-3d-stage"
    >
      {/* Center-Table 3D Card-Dealing Spectacle (Purely Visual / Silent) */}
      {dealShow && (
        <div
          key={dealShow.id}
          className="fixed inset-0 flex items-center justify-center fx-3d-stage"
        >
          {/* Pulsing 3D Table Halo Rings Under Dealer Deck */}
          <div
            className="fixed left-1/2 top-[48%] w-40 h-40 sm:w-56 sm:h-56 rounded-full border-2 fx-dealer-halo"
            style={
              {
                borderColor: `${dealShow.accentColor}cc`,
                boxShadow: `0 0 38px ${dealShow.accentColor}66, inset 0 0 22px ${dealShow.deckHighlight}33`,
                '--halo-delay': '0ms',
              } as React.CSSProperties
            }
          />
          <div
            className="fixed left-1/2 top-[48%] w-32 h-32 sm:w-44 sm:h-44 rounded-full border fx-dealer-halo"
            style={
              {
                borderColor: `${dealShow.deckHighlight}aa`,
                boxShadow: `0 0 24px ${dealShow.deckHighlight}55`,
                '--halo-delay': '180ms',
              } as React.CSSProperties
            }
          />

          {/* Layered 3D Ornate Dealer Deck */}
          <div
            className="fixed left-1/2 top-[48%] w-12 h-[4.4rem] sm:w-16 sm:h-[5.7rem] fx-dealer-deck"
            style={
              {
                '--deal-show-ms': `${Math.min(1700, 920 + dealFlights.length * 42)}ms`,
              } as React.CSSProperties
            }
          >
            {[0, 1, 2, 3].map((layer) => (
              <div
                key={layer}
                className={`absolute inset-0 rounded-[8px] border shadow-[0_8px_20px_rgba(0,0,0,0.55)] ${
                  layer === 3 ? 'fx-dealer-riffle' : ''
                }`}
                style={{
                  transform: `translate3d(${layer * 1.2}px, ${-layer * 2.2}px, ${layer * 3}px)`,
                  background: `linear-gradient(145deg, ${dealShow.deckColor} 0%, #09121d 100%)`,
                  borderColor: `${dealShow.accentColor}${layer === 3 ? 'e6' : '88'}`,
                }}
              >
                {layer === 3 && (
                  <div className="w-full h-full relative rounded-[7px] overflow-hidden flex items-center justify-center">
                    <div
                      className="w-[72%] h-[78%] rounded-[4px] border flex items-center justify-center"
                      style={{ borderColor: `${dealShow.accentColor}88` }}
                    >
                      <div
                        className="w-4 h-4 sm:w-5 sm:h-5 rotate-45 border"
                        style={{
                          borderColor: dealShow.deckHighlight,
                          backgroundColor: `${dealShow.accentColor}30`,
                          boxShadow: `0 0 12px ${dealShow.accentColor}88`,
                        }}
                      />
                    </div>
                    <div className="absolute inset-y-0 w-2/3 card-3d-foil-sweep" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Curved Parabolic 3D Flying Cards + Gold Spark Trails + Seat Ripples */}
          {dealFlights.map((f) => (
            <React.Fragment key={f.idx}>
              {/* Luminous Spark Trail Following Card Vector */}
              <span
                className="fixed left-1/2 top-[48%] w-2 h-2 rounded-full fx-deal-spark-trail"
                style={
                  {
                    backgroundColor: dealShow.deckHighlight,
                    boxShadow: `0 0 12px ${dealShow.accentColor}, 0 0 22px ${dealShow.deckHighlight}`,
                    '--flight-delay': `${f.delay + 45}ms`,
                    '--trail-x': `${Math.round(f.endX * 0.72)}px`,
                    '--trail-y': `${Math.round(f.endY * 0.72)}px`,
                  } as React.CSSProperties
                }
              />

              {/* Flying 3D Card */}
              <div
                className="fixed left-1/2 top-[48%] w-10 h-[3.6rem] sm:w-12 sm:h-[4.35rem] rounded-[7px] border fx-deal-flight-card overflow-hidden"
                style={
                  {
                    background: `linear-gradient(150deg, ${dealShow.deckColor} 0%, #09131e 100%)`,
                    borderColor: `${dealShow.accentColor}d8`,
                    boxShadow: `0 12px 24px rgba(0,0,0,0.52), 0 0 14px ${dealShow.accentColor}44`,
                    '--flight-delay': `${f.delay}ms`,
                    '--flight-ms': `${f.flightMs}ms`,
                    '--flight-end-x': `${f.endX}px`,
                    '--flight-end-y': `${f.endY}px`,
                    '--flight-arc-x': `${f.arcX}px`,
                    '--flight-arc-y': `${f.arcY}px`,
                    '--flight-start-rot': `${f.startRot}deg`,
                    '--flight-mid-rot': `${f.midRot}deg`,
                    '--flight-end-rot': `${f.endRot}deg`,
                    '--flight-spin-y': `${f.spinY}deg`,
                    '--flight-land-y': `${f.landY}deg`,
                  } as React.CSSProperties
                }
              >
                <div
                  className="absolute inset-[3px] rounded-[4px] border flex items-center justify-center"
                  style={{ borderColor: `${dealShow.accentColor}66` }}
                >
                  <span
                    className="block w-2.5 h-2.5 rotate-45"
                    style={{
                      backgroundColor: `${dealShow.deckHighlight}cc`,
                      boxShadow: `0 0 8px ${dealShow.accentColor}`,
                    }}
                  />
                </div>
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(125deg, rgba(255,255,255,0.28) 0%, transparent 45%, rgba(253,230,138,0.18) 100%)',
                  }}
                />
              </div>

              {/* Seat Arrival Elliptic Gold Ripple */}
              {f.isFirstForSeat && (
                <div
                  className="fixed w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 fx-deal-seat-ripple"
                  style={
                    {
                      left: `calc(50% + ${f.rippleX}px)`,
                      top: `calc(48% + ${f.rippleY}px)`,
                      borderColor: `${dealShow.accentColor}cc`,
                      boxShadow: `0 0 20px ${dealShow.accentColor}77`,
                      '--ripple-delay': `${f.delay + 340}ms`,
                    } as React.CSSProperties
                  }
                />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
      {/* Coordinate-Anchored 3D Card Tap Bursts */}
      {tapBursts.map((burst) => {
        const isHigh = burst.intensity === 'high';
        const isFeatured = Boolean(burst.featured);
        return (
          <div
            key={burst.id}
            style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
            className="fixed w-0 h-0 fx-3d-stage"
          >
            {/* Specular Core Flash */}
            <div
              className="absolute rounded-full fx-3d-core-flash"
              style={{
                width: isFeatured ? '132px' : isHigh ? '92px' : '68px',
                height: isFeatured ? '132px' : isHigh ? '92px' : '68px',
                background: isFeatured
                  ? 'radial-gradient(circle, rgba(255,251,235,0.96) 0%, rgba(250,204,21,0.78) 32%, rgba(245,158,11,0.34) 58%, transparent 78%)'
                  : `radial-gradient(circle, ${burst.secondaryColor}cc 0%, ${burst.color}66 38%, transparent 74%)`,
                boxShadow: isFeatured
                  ? '0 0 44px rgba(250,204,21,0.92), 0 0 80px rgba(245,158,11,0.45)'
                  : `0 0 28px ${burst.color}88`,
              }}
            />

            {/* Extra Double-Layered Golden 3D Shockwave Rings for Featured Cards */}
            {isFeatured && (
              <>
                <div
                  className="absolute rounded-full border-[3px] fx-3d-featured-ring"
                  style={{
                    width: '108px',
                    height: '108px',
                    borderColor: '#FEF08A',
                    boxShadow:
                      '0 0 32px rgba(250,204,21,0.95), inset 0 0 18px rgba(255,251,235,0.68)',
                  }}
                />
                <div
                  className="absolute rounded-full border-2 fx-3d-featured-ring-delayed"
                  style={{
                    width: '84px',
                    height: '84px',
                    borderColor: '#F59E0B',
                    boxShadow: '0 0 24px rgba(245,158,11,0.85)',
                  }}
                />
              </>
            )}

            {/* Primary & Secondary 3D Tilted Elliptic Shockwave Rings */}
            <div
              className="absolute rounded-full border-2 fx-3d-ring"
              style={{
                width: isHigh ? '96px' : '74px',
                height: isHigh ? '96px' : '74px',
                borderColor: isFeatured ? '#FACC15' : burst.color,
                boxShadow: isFeatured
                  ? '0 0 26px rgba(250,204,21,0.9), inset 0 0 14px rgba(254,249,195,0.6)'
                  : `0 0 22px ${burst.color}88, inset 0 0 12px ${burst.secondaryColor}55`,
              }}
            />
            <div
              className="absolute rounded-full border fx-3d-ring-delayed"
              style={{
                width: isHigh ? '74px' : '56px',
                height: isHigh ? '74px' : '56px',
                borderColor: isFeatured ? '#FEF9C3' : burst.secondaryColor,
                boxShadow: isFeatured
                  ? '0 0 18px rgba(254,240,138,0.8)'
                  : `0 0 16px ${burst.secondaryColor}66`,
              }}
            />

            {/* 8 Tumbling 3D Metallic Shards */}
            {TAP_SHARDS.map((shard, idx) => {
              const color = isFeatured
                ? idx % 2 === 0
                  ? '#FEF08A'
                  : '#F59E0B'
                : shard.useAccent
                  ? burst.secondaryColor
                  : burst.color;
              const mult = isFeatured ? 1.42 : isHigh ? 1.24 : 1;
              return (
                <span
                  key={idx}
                  className="absolute fx-3d-shard"
                  style={
                    {
                      '--shard-tx': `${Math.round(shard.tx * mult)}px`,
                      '--shard-ty': `${Math.round(shard.ty * mult)}px`,
                      '--shard-tz': `${Math.round(shard.tz * mult)}px`,
                      '--shard-rx': `${shard.rx}deg`,
                      '--shard-ry': `${shard.ry}deg`,
                      '--shard-rz': `${shard.rz}deg`,
                      width: shard.shape === 'diamond' ? `${shard.size}px` : `${shard.size + 6}px`,
                      height: shard.shape === 'diamond' ? `${shard.size}px` : '3px',
                      borderRadius: shard.shape === 'diamond' ? '2px' : '9999px',
                      backgroundColor: color,
                      boxShadow: isFeatured ? `0 0 14px ${color}, 0 0 22px #F59E0B` : `0 0 10px ${color}`,
                    } as React.CSSProperties
                  }
                />
              );
            })}

            {/* 4 Extra Golden Star Shards for Featured Cards */}
            {isFeatured &&
              [
                { tx: -76, ty: -68, tz: 56, rx: 140, ry: -90, rz: 45 },
                { tx: 78, ty: -64, tz: 52, rx: -120, ry: 110, rz: -45 },
                { tx: -68, ty: 66, tz: 44, rx: 95, ry: 135, rz: 60 },
                { tx: 72, ty: 62, tz: 48, rx: -135, ry: -80, rz: -60 },
              ].map((st, idx) => (
                <span
                  key={`gold-star-${idx}`}
                  className="absolute fx-3d-shard"
                  style={
                    {
                      '--shard-tx': `${st.tx}px`,
                      '--shard-ty': `${st.ty}px`,
                      '--shard-tz': `${st.tz}px`,
                      '--shard-rx': `${st.rx}deg`,
                      '--shard-ry': `${st.ry}deg`,
                      '--shard-rz': `${st.rz}deg`,
                      width: '8px',
                      height: '8px',
                      borderRadius: '1px',
                      backgroundColor: '#FEF9C3',
                      boxShadow: '0 0 14px #FACC15, 0 0 24px #F59E0B',
                    } as React.CSSProperties
                  }
                />
              ))}

            {/* Soaring 3D Suit / Rank Glyph */}
            {(burst.symbol || burst.label) && (
              <div
                className="absolute whitespace-nowrap font-display font-black fx-3d-glyph flex items-center gap-1"
                style={{
                  color: burst.secondaryColor,
                  textShadow: `0 4px 16px rgba(0,0,0,0.85), 0 0 16px ${burst.color}`,
                  fontSize: isHigh ? '24px' : '19px',
                }}
              >
                {burst.symbol && <span>{burst.symbol}</span>}
                {burst.label && (
                  <span className="text-xs sm:text-sm font-extrabold">{burst.label}</span>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Major Move 3D Kinetic Spectacle */}
      {majorBurst && (
        <div
          key={majorBurst.id}
          className="fixed inset-0 flex items-center justify-center fx-3d-stage"
        >
          {/* Volumetric Atmospheric Flash */}
          <div
            className="absolute inset-0 animate-power-flash"
            style={{
              background: `radial-gradient(circle at center, ${majorBurst.color}44 0%, ${majorBurst.accentColor}22 36%, transparent 72%)`,
            }}
          />

          <div
            className="relative w-0 h-0 flex items-center justify-center fx-3d-stage"
            style={
              majorBurst.x !== undefined && majorBurst.y !== undefined
                ? {
                    position: 'fixed',
                    left: `${majorBurst.x}px`,
                    top: `${majorBurst.y}px`,
                  }
                : undefined
            }
          >
            {/* Twin Counter-Rotating 3D Orbital Shockwave Rings */}
            <div
              className="absolute w-52 h-52 sm:w-72 sm:h-72 rounded-full border-[3px] fx-3d-orbit-ring"
              style={{
                borderColor: majorBurst.color,
                boxShadow: `0 0 42px ${majorBurst.color}88, inset 0 0 22px ${majorBurst.accentColor}44`,
              }}
            />
            <div
              className="absolute w-44 h-44 sm:w-64 sm:h-64 rounded-full border-2 fx-3d-orbit-ring-reverse"
              style={{
                borderColor: majorBurst.accentColor,
                boxShadow: `0 0 32px ${majorBurst.accentColor}77`,
              }}
            />

            {/* Diagonal Light Slashes for High & Legendary Moves */}
            {(majorBurst.intensity === 'high' || majorBurst.intensity === 'legendary') && (
              <>
                <div
                  className="absolute w-[135vw] h-2.5 sm:h-3.5 blur-[1px] animate-power-slash"
                  style={{
                    background: `linear-gradient(90deg, transparent 0%, ${majorBurst.accentColor}dd 50%, transparent 100%)`,
                  }}
                />
                {majorBurst.intensity === 'legendary' && (
                  <div
                    className="absolute w-[135vw] h-2 sm:h-3 blur-[1px] animate-power-slash-cross"
                    style={{
                      background: `linear-gradient(90deg, transparent 0%, ${majorBurst.color}dd 50%, transparent 100%)`,
                    }}
                  />
                )}
              </>
            )}

            {/* 14 Tumbling 3D Metallic Shards */}
            {MAJOR_SHARDS.map((shard, idx) => {
              const color = shard.useAccent ? majorBurst.accentColor : majorBurst.color;
              const mult = majorBurst.intensity === 'legendary' ? 1.28 : majorBurst.intensity === 'high' ? 1.12 : 0.9;
              return (
                <span
                  key={idx}
                  className="absolute fx-3d-shard"
                  style={
                    {
                      '--shard-tx': `${Math.round(shard.tx * mult)}px`,
                      '--shard-ty': `${Math.round(shard.ty * mult)}px`,
                      '--shard-tz': `${Math.round(shard.tz * mult)}px`,
                      '--shard-rx': `${shard.rx}deg`,
                      '--shard-ry': `${shard.ry}deg`,
                      '--shard-rz': `${shard.rz}deg`,
                      width: shard.shape === 'diamond' ? `${shard.size}px` : `${shard.size + 10}px`,
                      height: shard.shape === 'diamond' ? `${shard.size}px` : '3.5px',
                      borderRadius: shard.shape === 'diamond' ? '2px' : '9999px',
                      backgroundColor: color,
                      boxShadow: `0 0 14px ${color}`,
                    } as React.CSSProperties
                  }
                />
              );
            })}

            {/* 3D Perspective-Flipping Metallic Emblem Crest */}
            <div
              className="relative px-6 py-4 rounded-2xl border-2 backdrop-blur-md flex flex-col items-center gap-1 fx-3d-flip-banner min-w-[190px] sm:min-w-[230px]"
              style={{
                background: 'linear-gradient(155deg, rgba(24,26,33,0.95) 0%, rgba(14,15,20,0.94) 100%)',
                borderColor: `${majorBurst.color}cc`,
                boxShadow: `0 22px 54px rgba(0,0,0,0.68), 0 0 38px ${majorBurst.color}55, inset 0 1px 0 rgba(255,255,255,0.22)`,
              }}
            >
              {/* Glossy Foil Sweep Across Crest */}
              <div className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none">
                <div className="absolute inset-y-0 w-1/2 card-3d-foil-sweep" />
              </div>

              <div className="relative z-10 flex items-center justify-center mb-0.5">
                {renderMajorIcon(majorBurst.kind, majorBurst.color)}
              </div>
              <span
                className="relative z-10 font-display text-base sm:text-xl font-extrabold whitespace-nowrap text-center"
                style={{
                  color: majorBurst.accentColor,
                  textShadow: `0 2px 12px ${majorBurst.color}66`,
                }}
              >
                {majorBurst.title}
              </span>
              {majorBurst.subtitle && (
                <span className="relative z-10 text-[11px] sm:text-xs font-bold text-zinc-200/90 whitespace-nowrap text-center">
                  {majorBurst.subtitle}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
