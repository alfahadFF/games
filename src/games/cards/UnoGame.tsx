import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { CardHand, useTouchWiggle } from './PlayingCard';
import { triggerCardTap3D } from '../../utils/visualFx';
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';

type UnoColor = 'red' | 'blue' | 'green' | 'amber' | 'wild';
interface UnoCard {
  id: string;
  color: UnoColor;
  value: string;
}

const COLORS: ('red' | 'blue' | 'green' | 'amber')[] = ['red', 'blue', 'green', 'amber'];
const COLOR_AR: Record<'red' | 'blue' | 'green' | 'amber', string> = {
  red: 'أحمر',
  blue: 'أزرق',
  green: 'أخضر',
  amber: 'أصفر',
};
const COLOR_BG: Record<UnoColor, string> = {
  red: 'bg-[#C82829] border-rose-300/60',
  blue: 'bg-[#1D4ED8] border-sky-300/60',
  green: 'bg-[#15803D] border-emerald-300/60',
  amber: 'bg-[#D97706] border-amber-200/70',
  wild: 'bg-[#1E293B] border-[#E9AE3B]',
};

const NAMES = ['أنت', 'سارة', 'يوسف', 'ندى'];

function buildUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let id = 0;
  for (const color of COLORS) {
    for (let n = 0; n <= 9; n++) {
      deck.push({ id: `u-${id++}`, color, value: String(n) });
      if (n > 0) deck.push({ id: `u-${id++}`, color, value: String(n) });
    }
    for (const sp of ['منع', 'عكس', '+٢']) {
      deck.push({ id: `u-${id++}`, color, value: sp });
      deck.push({ id: `u-${id++}`, color, value: sp });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `u-${id++}`, color: 'wild', value: 'تغيير' });
    deck.push({ id: `u-${id++}`, color: 'wild', value: '+٤' });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const UnoGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hands, setHands] = useState<UnoCard[][]>([[], [], [], []]);
  const [deck, setDeck] = useState<UnoCard[]>([]);
  const [topCard, setTopCard] = useState<UnoCard | null>(null);
  const [activeColor, setActiveColor] = useState<'red' | 'blue' | 'green' | 'amber'>('red');
  const [turn, setTurn] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [pickingColorFor, setPickingColorFor] = useState<UnoCard | null>(null);
  const [status, setStatus] = useState('');
  const [winner, setWinner] = useState<number | null>(null);

  useMatchEvidence(
    {
      gameState, hands, deck, topCard, activeColor, turn, dir, pickingColorFor,
      status, winner,
    },
    'حالة أونو'
  );

  const startGame = useCallback(() => {
    const d = buildUnoDeck();
    const h = [d.slice(0, 7), d.slice(7, 14), d.slice(14, 21), d.slice(21, 28)];
    let idx = 28;
    while (d[idx].color === 'wild') idx++;
    const first = d[idx];
    const rest = [...d.slice(28, idx), ...d.slice(idx + 1)];
    setHands(h);
    setDeck(rest);
    setTopCard(first);
    setActiveColor(first.color === 'wild' ? 'red' : first.color);
    setTurn(0);
    setDir(1);
    setPickingColorFor(null);
    setWinner(null);
    setStatus('دورك — طابق اللون أو الرقم');
    setGameState('PLAYING');
    sound.cardFlip();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const canPlay = useCallback(
    (card: UnoCard): boolean => {
      if (!topCard) return false;
      if (card.color === 'wild') return true;
      return card.color === activeColor || card.value === topCard.value;
    },
    [activeColor, topCard]
  );

  const playCard = useCallback(
    (player: number, card: UnoCard, chosenWildColor?: 'red' | 'blue' | 'green' | 'amber') => {
      const nextHands = hands.map((h, i) => (i === player ? h.filter((c) => c.id !== card.id) : [...h]));
      let curDeck = [...deck];
      let nextDir = dir;
      let step = 1;

      if (card.value === 'عكس') {
        nextDir = (dir * -1) as 1 | -1;
      } else if (card.value === 'منع') {
        step = 2;
      } else if (card.value === '+٢' || card.value === '+٤') {
        const victim = (player + nextDir + 4) % 4;
        const count = card.value === '+٤' ? 4 : 2;
        if (curDeck.length < count) curDeck = buildUnoDeck();
        nextHands[victim].push(...curDeck.slice(0, count));
        curDeck = curDeck.slice(count);
        step = 2;
      }

      const nextColor =
        card.color === 'wild'
          ? chosenWildColor ?? COLORS[Math.floor(Math.random() * COLORS.length)]
          : card.color;

      setHands(nextHands);
      setDeck(curDeck);
      setTopCard(card);
      setActiveColor(nextColor);
      setDir(nextDir);
      setPickingColorFor(null);
      sound.cardPlay();

      if (nextHands[player].length === 0) {
        const won = player === 0;
        const pts = nextHands.flat().length * 10 + (won ? 120 : 20);
        setWinner(player);
        setGameState('GAME_OVER');
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(pts, won);
        return;
      }

      const nextTurn = (player + nextDir * step + 8) % 4;
      setTurn(nextTurn);
      setStatus(`${NAMES[player]} لعب ${card.value} (${COLOR_AR[nextColor]}) — الدور: ${NAMES[nextTurn]}`);
    },
    [deck, dir, hands, onGameComplete]
  );

  const drawCard = useCallback(
    (player: number) => {
      let curDeck = deck.length > 0 ? [...deck] : buildUnoDeck();
      const drawn = curDeck[0];
      curDeck = curDeck.slice(1);
      const nextHands = hands.map((h, i) => (i === player ? [...h, drawn] : h));
      setHands(nextHands);
      setDeck(curDeck);
      sound.cardFlip();
      const nextTurn = (player + dir + 4) % 4;
      setTurn(nextTurn);
      setStatus(`${NAMES[player]} سحب ورقة — الدور: ${NAMES[nextTurn]}`);
    },
    [deck, dir, hands]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn === 0 || pickingColorFor) return;
    const t = window.setTimeout(() => {
      const h = hands[turn];
      const playable = h.find((c) => canPlay(c));
      if (playable) {
        if (playable.color === 'wild') {
          const colorCounts = [...COLORS].sort(
            (a, b) => h.filter((x) => x.color === b).length - h.filter((x) => x.color === a).length
          );
          playCard(turn, playable, colorCounts[0]);
        } else {
          playCard(turn, playable);
        }
      } else {
        drawCard(turn);
      }
    }, 650);
    return () => window.clearTimeout(t);
  }, [canPlay, drawCard, gameState, hands, pickingColorFor, playCard, turn]);

  const isHumanTurnActive = gameState === 'PLAYING' && turn === 0;

  const handleTurnTimeout = useCallback(() => {
    if (gameState !== 'PLAYING' || turn !== 0) return;
    if (pickingColorFor) {
      playCard(0, pickingColorFor, 'red');
      return;
    }
    const playable = hands[0].find((c) => canPlay(c));
    if (playable) {
      if (playable.color === 'wild') playCard(0, playable, 'red');
      else playCard(0, playable);
    } else {
      drawCard(0);
    }
  }, [canPlay, drawCard, gameState, hands, pickingColorFor, playCard, turn]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${turn}-${hands[0].length}-${topCard?.id ?? ''}-${pickingColorFor ? 'wild' : 'play'}`,
    onTimeout: handleTurnTimeout,
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[520px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#E9AE3B]">فردي · ٤ لاعبين (كل لاعب لحاله)</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">بطاقات الألوان والأرقام</h2>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
              تخلص من جميع بطاقاتك قبل الآخرين بمطابقة اللون أو الرقم، واستخدم بطاقات المنع والعكس وتغيير اللون!
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">
              أعلى رصيد: {toArabicDigits(bestScore)} نقطة
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-2.5 sm:p-6 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col justify-between gap-2 sm:gap-4 relative">
      {/* Top Opponent Seat */}
      <div className="flex flex-col items-center gap-1">
        <p className="text-[11px] font-medium text-emerald-200/75">فردي · كل لاعب لحاله</p>
        <PlayerSeatFrame
          name={NAMES[2]}
          isTurn={turn === 2}
          timerProgress={turn === 2 ? 0.78 : 0}
          avatar="boy"
          subText={`${toArabicDigits(hands[2].length)} بطاقة`}
          compact
        />
      </div>

      {/* Left/Right Seats + Center Pile */}
      <div className="flex-1 grid grid-cols-[62px_1fr_62px] sm:grid-cols-[106px_1fr_106px] items-center gap-1.5 sm:gap-2">
        <div className="flex justify-center">
          <PlayerSeatFrame
            name={NAMES[1]}
            isTurn={turn === 1}
            timerProgress={turn === 1 ? 0.78 : 0}
            avatar="girl"
            subText={`${toArabicDigits(hands[1].length)} بطاقة`}
            compact
          />
        </div>

        <div className="flex flex-col items-center justify-center gap-3 py-2">
          <div className="flex items-center gap-4 sm:gap-6">
            <button
              type="button"
              disabled={turn !== 0 || Boolean(pickingColorFor)}
              onClick={() => drawCard(0)}
              className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-[#13293D] border-2 border-[#D99B26]/60 text-[#E9AE3B] font-bold text-xs flex flex-col items-center justify-center gap-1 shadow-lg hover:border-[#E9AE3B] disabled:opacity-50"
            >
              <span className="text-xl">+</span>
              <span>اسحب</span>
            </button>

            {topCard && (
              <div
                className={`w-18 h-26 sm:w-22 sm:h-30 rounded-xl border-2 text-white flex flex-col items-center justify-center shadow-xl ${
                  topCard.color === 'wild' ? COLOR_BG[activeColor] : COLOR_BG[topCard.color]
                }`}
              >
                <span className="text-2xl font-extrabold">{topCard.value}</span>
                <span className="text-[11px] opacity-90 mt-1">{COLOR_AR[activeColor]}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-center">
          <PlayerSeatFrame
            name={NAMES[3]}
            isTurn={turn === 3}
            timerProgress={turn === 3 ? 0.78 : 0}
            avatar="right"
            subText={`${toArabicDigits(hands[3].length)} بطاقة`}
            compact
          />
        </div>
      </div>

      {/* Player Hand ABOVE / IN FRONT OF Player Chair */}
      <div className="flex flex-col items-center gap-1.5 border-t border-white/10 pt-1.5">
        <CardHand count={hands[0].length} cardSize="uno">
          {hands[0].map((card) => {
            const playable = turn === 0 && canPlay(card) && !pickingColorFor;
            return (
              <UnoHandButton
                key={card.id}
                card={card}
                playable={playable}
                onSelect={() => {
                  if (card.color === 'wild') setPickingColorFor(card);
                  else playCard(0, card);
                }}
              />
            );
          })}
        </CardHand>
        <PlayerSeatFrame
          name={NAMES[0]}
          isTurn={isHumanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={`${toArabicDigits(hands[0].length)} بطاقة`}
          badgeText={isHumanTurnActive ? 'دورك' : `دور ${NAMES[turn]}`}
          compact
        />
      </div>

      {pickingColorFor && (
        <div className="absolute inset-0 bg-[#071C12]/85 flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-xs w-full text-center space-y-4">
            <h3 className="text-lg font-bold text-white">اختر اللون الجديد</h3>
            <div className="grid grid-cols-2 gap-3">
              {COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => playCard(0, pickingColorFor, col)}
                  className={`py-3 rounded-lg font-bold text-white border ${COLOR_BG[col]}`}
                >
                  {COLOR_AR[col]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && winner !== null && (
        <div className="absolute inset-0 bg-[#071C12]/90 flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 0 ? 'مبروك! فزت بالجولة' : `فاز ${NAMES[winner]} بالجولة`}
            </h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              جولة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const UNO_FX_HEX: Record<UnoColor, string> = {
  red: '#FB7185',
  blue: '#60A5FA',
  green: '#34D399',
  amber: '#FACC15',
  wild: '#C084FC',
};

const UnoHandButton: React.FC<{
  card: UnoCard;
  playable: boolean;
  onSelect: () => void;
}> = ({ card, playable, onSelect }) => {
  const { wiggling, triggerWiggle } = useTouchWiggle(playable);
  const [tapFxId, setTapFxId] = useState<number | null>(null);
  return (
    <button
      type="button"
      disabled={!playable}
      onPointerDown={triggerWiggle}
      onClick={(e) => {
        if (playable) {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
          const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
          setTapFxId(Date.now());
          window.setTimeout(() => setTapFxId(null), 520);
          const isSpecial =
            card.color === 'wild' ||
            card.value === '+٢' ||
            card.value === '+٤' ||
            card.value === 'منع' ||
            card.value === 'عكس';
          triggerCardTap3D({
            x,
            y,
            color: UNO_FX_HEX[card.color],
            secondaryColor: '#FDE68A',
            symbol: card.value,
            intensity: isSpecial ? 'high' : 'normal',
          });
        }
        onSelect();
      }}
      className={`w-12 h-[4.4rem] sm:w-14 sm:h-20 rounded-lg border-2 text-white font-extrabold flex flex-col justify-between p-1 relative shrink-0 overflow-hidden transition-transform touch-manipulation ${
        COLOR_BG[card.color]
      } ${tapFxId !== null ? 'card-3d-tap-pop z-40' : wiggling ? 'animate-card-wiggle z-40' : ''} ${
        playable
          ? 'ring-1 ring-[#E9AE3B]/45 hover:-translate-y-2 hover:z-30 focus-visible:z-30 shadow-lg cursor-pointer'
          : 'brightness-[0.58] saturate-[0.75] cursor-not-allowed'
      }`}
    >
      <span className="self-start text-[10px] font-mono leading-none relative z-10">{card.value}</span>
      <span className="self-center text-sm sm:text-base leading-none relative z-10">{card.value}</span>
      <span className="self-end text-[10px] font-mono leading-none rotate-180 relative z-10">{card.value}</span>
      {tapFxId !== null && (
        <span
          key={tapFxId}
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none z-20"
        >
          <span className="absolute inset-y-0 w-2/3 card-3d-foil-sweep block" />
        </span>
      )}
      {!playable && (
        <span aria-hidden="true" className="absolute inset-0 bg-black/35 pointer-events-none z-20" />
      )}
    </button>
  );
};
