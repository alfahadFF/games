import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { ALL_SUITS, CardData, CardHand, PlayingCard } from './PlayingCard';
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';
import { triggerMajorMoveFx } from '../../utils/visualFx';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
const RANK_NUM: Record<string, number> = {
  A: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
};

function makeBasraDeck(): CardData[] {
  const deck: CardData[] = [];
  const full = [...RANKS, 'J', 'Q', 'K'];
  for (const suit of ALL_SUITS) {
    for (const rank of full) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Finds subset of numeric floor cards summing to target (<=10)
function findSumCaptures(floor: CardData[], target: number): CardData[] {
  const nums = floor.filter((c) => RANK_NUM[c.rank] !== undefined && RANK_NUM[c.rank] < target);
  const captured: CardData[] = [];
  const used = new Set<string>();

  // Greedy pair then triple search
  for (let i = 0; i < nums.length; i++) {
    if (used.has(nums[i].id)) continue;
    for (let j = i + 1; j < nums.length; j++) {
      if (used.has(nums[j].id)) continue;
      if (RANK_NUM[nums[i].rank] + RANK_NUM[nums[j].rank] === target) {
        used.add(nums[i].id);
        used.add(nums[j].id);
        captured.push(nums[i], nums[j]);
        break;
      }
    }
  }
  return captured;
}

function resolveBasraPlay(card: CardData, floor: CardData[]): { captured: CardData[]; remaining: CardData[]; isBasra: boolean } {
  const isJack = card.rank === 'J';
  const isKomi = card.suit === 'diamonds' && card.rank === '7';

  if (isJack || isKomi) {
    if (floor.length === 0) return { captured: [], remaining: [card], isBasra: false };
    return { captured: [card, ...floor], remaining: [], isBasra: isKomi && floor.length > 0 };
  }

  const exactMatches = floor.filter((c) => c.rank === card.rank);
  const sumMatches = RANK_NUM[card.rank] ? findSumCaptures(floor, RANK_NUM[card.rank]) : [];
  const capIds = new Set([...exactMatches, ...sumMatches].map((c) => c.id));

  if (capIds.size === 0) {
    return { captured: [], remaining: [...floor, card], isBasra: false };
  }

  const captured = [card, ...floor.filter((c) => capIds.has(c.id))];
  const remaining = floor.filter((c) => !capIds.has(c.id));
  const isBasra = remaining.length === 0;
  return { captured, remaining, isBasra };
}

export const BasraGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [deck, setDeck] = useState<CardData[]>([]);
  const [playerHand, setPlayerHand] = useState<CardData[]>([]);
  const [botHand, setBotHand] = useState<CardData[]>([]);
  const [floor, setFloor] = useState<CardData[]>([]);
  const [playerCap, setPlayerCap] = useState(0);
  const [botCap, setBotCap] = useState(0);
  const [playerBasras, setPlayerBasras] = useState(0);
  const [botBasras, setBotBasras] = useState(0);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [lastCapturer, setLastCapturer] = useState<'player' | 'bot'>('player');
  const [status, setStatus] = useState('');
  const [isDealing, setIsDealing] = useState(false);

  useMatchEvidence(
    {
      gameState, deck, playerHand, botHand, floor, playerCap, botCap,
      playerBasras, botBasras, turn, lastCapturer, status, isDealing,
    },
    'حالة البصرة'
  );

  const dealTimerRef = useRef<number | null>(null);
  const clearDealTimer = useCallback(() => {
    if (dealTimerRef.current !== null) {
      window.clearTimeout(dealTimerRef.current);
      dealTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearDealTimer(), [clearDealTimer]);

  const startGame = useCallback(() => {
    clearDealTimer();
    setIsDealing(false);
    let d = makeBasraDeck();
    // Ensure initial 4 floor cards do not contain a Jack
    const floorCards: CardData[] = [];
    const rest: CardData[] = [];
    for (const c of d) {
      if (floorCards.length < 4 && c.rank !== 'J') floorCards.push(c);
      else rest.push(c);
    }
    setPlayerHand(rest.slice(0, 4));
    setBotHand(rest.slice(4, 8));
    setDeck(rest.slice(8));
    setFloor(floorCards);
    setPlayerCap(0);
    setBotCap(0);
    setPlayerBasras(0);
    setBotBasras(0);
    setTurn('player');
    setStatus('دورك — التقط ورقة مطابقة أو مجموعاً يساوي رقم ورقتك');
    setGameState('PLAYING');
    sound.cardFlip();
  }, [clearDealTimer]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const dealNextFour = useCallback(
    (curDeck: CardData[], pCap: number, bCap: number, pBas: number, bBas: number, curFloor: CardData[], lastCap: 'player' | 'bot') => {
      if (curDeck.length === 0) {
        const finalPCap = lastCap === 'player' ? pCap + curFloor.length : pCap;
        const finalBCap = lastCap === 'bot' ? bCap + curFloor.length : bCap;
        const pTotal = (finalPCap > finalBCap ? 30 : 0) + pBas * 10 + finalPCap;
        const bTotal = (finalBCap > finalPCap ? 30 : 0) + bBas * 10 + finalBCap;
        const won = pTotal >= bTotal;
        setPlayerCap(finalPCap);
        setBotCap(finalBCap);
        setFloor([]);
        setGameState('GAME_OVER');
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(pTotal, won);
        return;
      }

      setPlayerHand(curDeck.slice(0, 4));
      setBotHand(curDeck.slice(4, 8));
      setDeck(curDeck.slice(8));
      setTurn('player');
      setStatus('تم توزيع ٤ أوراق جديدة · دورك');
      sound.cardShuffleDeal(4);
    },
    [onGameComplete]
  );

  const playCard = useCallback(
    (who: 'player' | 'bot', card: CardData) => {
      if (gameState !== 'PLAYING' || isDealing || turn !== who) return;
      sound.cardPlay();
      const res = resolveBasraPlay(card, floor);
      const nextFloor = res.remaining;
      const nextPHand = who === 'player' ? playerHand.filter((c) => c.id !== card.id) : playerHand;
      const nextBHand = who === 'bot' ? botHand.filter((c) => c.id !== card.id) : botHand;

      let nextPCap = playerCap;
      let nextBCap = botCap;
      let nextPBas = playerBasras;
      let nextBBas = botBasras;
      let nextLast = lastCapturer;

      if (res.captured.length > 0) {
        nextLast = who;
        if (who === 'player') {
          nextPCap += res.captured.length;
          if (res.isBasra) nextPBas += 1;
        } else {
          nextBCap += res.captured.length;
          if (res.isBasra) nextBBas += 1;
        }
        if (res.isBasra) {
          sound.trickWin();
          if (who === 'player') {
            triggerMajorMoveFx({
              kind: 'basra',
              title: 'بصرة أسطورية!',
              subtitle: '+١٠ نقاط ومسح كامل للطاولة',
              color: '#FB923C',
              accentColor: '#FDE68A',
            });
          }
        } else sound.success();
      }

      setFloor(nextFloor);
      setPlayerHand(nextPHand);
      setBotHand(nextBHand);
      setPlayerCap(nextPCap);
      setBotCap(nextBCap);
      setPlayerBasras(nextPBas);
      setBotBasras(nextBBas);
      setLastCapturer(nextLast);

      const actor = who === 'player' ? 'أنت' : 'الخصم';
      setStatus(
        res.isBasra
          ? `${actor} حقق بصرة! (+١٠ نقاط)`
          : res.captured.length > 0
            ? `${actor} التقط ${toArabicDigits(res.captured.length)} أوراق`
            : `${actor} ألقى ورقة على الأرض`
      );

      if (nextPHand.length === 0 && nextBHand.length === 0) {
        setIsDealing(true);
        clearDealTimer();
        dealTimerRef.current = window.setTimeout(() => {
          dealTimerRef.current = null;
          setIsDealing(false);
          dealNextFour(deck, nextPCap, nextBCap, nextPBas, nextBBas, nextFloor, nextLast);
        }, 650);
        return;
      }

      setTurn(who === 'player' ? 'bot' : 'player');
    },
    [botBasras, botCap, botHand, clearDealTimer, dealNextFour, deck, floor, gameState, isDealing, lastCapturer, playerBasras, playerCap, playerHand, turn]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || isDealing || turn !== 'bot' || botHand.length === 0) return;
    const t = window.setTimeout(() => {
      // Pick card capturing the most
      let bestCard = botHand[0];
      let bestScore = -1;
      for (const c of botHand) {
        const res = resolveBasraPlay(c, floor);
        const sc = res.captured.length + (res.isBasra ? 10 : 0);
        if (sc > bestScore) {
          bestScore = sc;
          bestCard = c;
        }
      }
      playCard('bot', bestCard);
    }, 600);
    return () => window.clearTimeout(t);
  }, [botHand, floor, gameState, isDealing, playCard, turn]);

  const isHumanTurnActive =
    gameState === 'PLAYING' && !isDealing && turn === 'player' && playerHand.length > 0;

  const handleTurnTimeout = useCallback(() => {
    if (!isHumanTurnActive) return;
    playCard('player', playerHand[0]);
  }, [isHumanTurnActive, playCard, playerHand]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${turn}-${playerHand.length}-${deck.length}`,
    onTimeout: handleTurnTimeout,
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[520px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">باصرة الشعبية</h2>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            التقط أوراق الأرض بورقة مطابقة أو بمجموع رقمي مساوٍ، وامسح الطاولة بالولد (J)
            أو السبعة ديناري لتحقيق البصرة!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">
              أعلى نتيجة: {toArabicDigits(bestScore)} نقطة
            </p>
          )}
        </div>
      </div>
    );
  }

  const pTotal = (playerCap > botCap ? 30 : 0) + playerBasras * 10 + playerCap;
  const bTotal = (botCap > playerCap ? 30 : 0) + botBasras * 10 + botCap;

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-3 sm:p-6 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col justify-between relative">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-[#072919]/80 border border-white/10 rounded-lg px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm tabular-nums">
        <span>
          أنت: <strong className="text-[#E9AE3B]">{toArabicDigits(playerCap)}</strong> ورقة ·{' '}
          <strong className="text-emerald-300">{toArabicDigits(playerBasras)}</strong> بصرة
        </span>
        <span className="text-emerald-200/80 hidden sm:inline">المتبقي بالكومة: {toArabicDigits(deck.length)}</span>
        <span>
          الخصم: <strong className="text-white">{toArabicDigits(botCap)}</strong> ورقة ·{' '}
          <strong className="text-rose-300">{toArabicDigits(botBasras)}</strong> بصرة
        </span>
      </div>

      {/* Bot Seat & Hand */}
      <div className="flex flex-col items-center gap-1 py-1">
        <div className="flex items-center gap-3">
          <PlayerSeatFrame
            name="الخصم"
            isTurn={turn === 'bot' && !isDealing}
            timerProgress={turn === 'bot' ? 0.78 : 0}
            avatar="bot"
            subText={`${toArabicDigits(botHand.length)} ورق`}
            compact
          />
          <div className="flex flex-nowrap justify-center -space-x-3 space-x-reverse">
            {botHand.map((c) => (
              <PlayingCard key={c.id} faceDown size="sm" />
            ))}
          </div>
        </div>
      </div>

      {/* Floor Cards */}
      <div className="flex-1 flex flex-col items-center justify-center gap-2.5 sm:gap-3 py-2 sm:py-3">
        <div className="min-h-[104px] sm:min-h-[112px] flex flex-wrap items-center justify-center gap-2 px-3 py-2.5 rounded-2xl border border-[#D99B26]/20 bg-[#0A3A23]/55">
          {floor.length > 0 ? (
            floor.map((c) => <PlayingCard key={c.id} card={c} size="md" />)
          ) : (
            <p className="text-xs text-emerald-200/65">الأرض خالية!</p>
          )}
        </div>
      </div>

      {/* Player Hand ABOVE / IN FRONT OF Player Chair */}
      <div className="flex flex-col items-center gap-1.5 pt-1 border-t border-white/10">
        <CardHand count={playerHand.length} cardSize="lg">
          {playerHand.map((c) => (
            <PlayingCard
              key={c.id}
              card={c}
              size="lg"
              playable={turn === 'player' && !isDealing}
              disabled={turn !== 'player' || isDealing}
              onClick={turn === 'player' && !isDealing ? () => playCard('player', c) : undefined}
            />
          ))}
        </CardHand>
        <PlayerSeatFrame
          name="أنت"
          isTurn={isHumanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={isHumanTurnActive ? 'دورك للالتقاط' : 'دور الخصم'}
          compact
        />
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {pTotal >= bTotal ? 'مبروك! فزت بالباصرة' : 'فاز الخصم هذه المرة'}
            </h3>
            <div className="flex justify-center gap-8 tabular-nums">
              <div>
                <p className="text-xs text-slate-400">نقاطك</p>
                <p className="text-3xl font-mono font-bold text-[#E9AE3B]">{toArabicDigits(pTotal)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">الخصم</p>
                <p className="text-3xl font-mono font-bold text-white">{toArabicDigits(bTotal)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
