import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { ALL_SUITS, CardData, CardHand, PlayingCard, Suit, SUIT_IS_RED, SUIT_NAMES_AR, SUIT_SYMBOLS } from './PlayingCard';
import {
  PlayerSeatFrame,
  useTurnDecisionTimer,
} from './CardTableHUD';
import { sound } from '../../utils/sound';
import { useMatchEvidence } from '../../contexts/MatchEvidenceContext';
import { toArabicDigits } from '../../utils/storage';

// Supports Pinochle (#9 بناكل) and Tanj (#12 طنج)
export type ExtraCardVariant = 'pinochle' | 'tanj';

const PINOCHLE_RANKS = ['9', 'J', 'Q', 'K', '10', 'A'];
const PINOCHLE_PTS: Record<string, number> = { '9': 0, J: 2, Q: 3, K: 4, '10': 10, A: 11 };

const TANJ_RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function makePinochleDeck(): CardData[] {
  const deck: CardData[] = [];
  let uid = 0;
  for (let copy = 0; copy < 2; copy++) {
    for (const suit of ALL_SUITS) {
      for (const rank of PINOCHLE_RANKS) {
        deck.push({ id: `p-${uid++}`, suit, rank });
      }
    }
  }
  return deck.sort(() => Math.random() - 0.5);
}

function makeTanjDeck(): CardData[] {
  const deck: CardData[] = [];
  let uid = 0;
  for (const suit of ALL_SUITS) {
    for (const rank of TANJ_RANKS) {
      deck.push({ id: `t-${uid++}`, suit, rank });
    }
  }
  return deck.sort(() => Math.random() - 0.5);
}

export const PinochleTanjGame: React.FC<GameComponentProps & { variant: ExtraCardVariant }> = ({
  variant,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const isTanj = variant === 'tanj';
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Shared state
  const [playerHand, setPlayerHand] = useState<CardData[]>([]);
  const [botHand, setBotHand] = useState<CardData[]>([]);
  const [deck, setDeck] = useState<CardData[]>([]);
  const [topCard, setTopCard] = useState<CardData | null>(null);
  const [trump, setTrump] = useState<Suit>('spades');
  const [trick, setTrick] = useState<{ who: 'player' | 'bot'; card: CardData }[]>([]);
  const [pScore, setPScore] = useState(0);
  const [bScore, setBScore] = useState(0);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [status, setStatus] = useState('');
  const [isResolvingTrick, setIsResolvingTrick] = useState(false);

  useMatchEvidence(
    {
      variant, gameState, playerHand, botHand, deck, topCard, trump, trick,
      pScore, bScore, turn, status, isResolvingTrick,
    },
    'حالة بينوكلي تنج'
  );

  const trickTimerRef = useRef<number | null>(null);
  const clearTrickTimer = useCallback(() => {
    if (trickTimerRef.current !== null) {
      window.clearTimeout(trickTimerRef.current);
      trickTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearTrickTimer(), [clearTrickTimer]);

  const startGame = useCallback(() => {
    clearTrickTimer();
    setIsResolvingTrick(false);
    if (isTanj) {
      const d = makeTanjDeck();
      setPlayerHand(d.slice(0, 7));
      setBotHand(d.slice(7, 14));
      setTopCard(d[14]);
      setDeck(d.slice(15));
      setTrump(d[14].suit);
      setPScore(0);
      setBScore(0);
      setTurn('player');
      setStatus('طنج! العب ورقة تطابق النوع أو الرقم، والشايب يبدّل النوع');
    } else {
      const d = makePinochleDeck();
      const chosenTrump = ALL_SUITS[Math.floor(Math.random() * 4)];
      setTrump(chosenTrump);
      const pH = d.slice(0, 12);
      const bH = d.slice(12, 24);
      // Meld bonus check (Q♠ + J♦ = Pinochle +40, Marriage K+Q same suit = +20 / +40 trump)
      let pMeld = 0;
      if (pH.some((c) => c.suit === 'spades' && c.rank === 'Q') && pH.some((c) => c.suit === 'diamonds' && c.rank === 'J')) pMeld += 40;
      for (const s of ALL_SUITS) {
        if (pH.some((c) => c.suit === s && c.rank === 'K') && pH.some((c) => c.suit === s && c.rank === 'Q')) {
          pMeld += s === chosenTrump ? 40 : 20;
        }
      }
      setPlayerHand(pH);
      setBotHand(bH);
      setTrick([]);
      setPScore(pMeld);
      setBScore(0);
      setTurn('player');
      setStatus(`الحكم ${SUIT_NAMES_AR[chosenTrump]} ${SUIT_SYMBOLS[chosenTrump]}${pMeld > 0 ? ` · مكسب تركيباتك +${toArabicDigits(pMeld)}` : ''}`);
    }
    setGameState('PLAYING');
    sound.cardFlip();
  }, [clearTrickTimer, isTanj]);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  // Tanj play
  const playTanjCard = useCallback(
    (who: 'player' | 'bot', card: CardData) => {
      if (gameState !== 'PLAYING' || turn !== who) return;
      sound.cardPlay();
      const hand = who === 'player' ? playerHand : botHand;
      const nextHand = hand.filter((c) => c.id !== card.id);
      if (who === 'player') setPlayerHand(nextHand);
      else setBotHand(nextHand);

      setTopCard(card);
      setTrump(card.suit);

      if (nextHand.length === 0) {
        const score = who === 'player' ? 150 + botHand.length * 10 : 0;
        setPScore(score);
        setGameState('GAME_OVER');
        if (who === 'player') sound.victory();
        else sound.gameOver();
        onGameComplete(score, who === 'player');
        return;
      }

      if (card.rank === '7') {
        const target = who === 'player' ? 'bot' : 'player';
        const drawn = deck.slice(0, 2);
        setDeck((d) => d.slice(2));
        if (target === 'bot') setBotHand((h) => [...h, ...drawn]);
        else setPlayerHand((h) => [...h, ...drawn]);
        setStatus(`${who === 'player' ? 'أنت' : 'الخصم'} لعب ٧ — الخصم سحب ورقتين!`);
      } else {
        setStatus(`${who === 'player' ? 'لعبت' : 'لعب الخصم'} ${card.rank} ${SUIT_SYMBOLS[card.suit]}`);
      }
      setTurn(who === 'player' ? 'bot' : 'player');
    },
    [botHand, deck, gameState, onGameComplete, playerHand, turn]
  );

  const drawTanj = useCallback(
    (who: 'player' | 'bot') => {
      if (gameState !== 'PLAYING' || turn !== who) return;
      sound.cardDraw('deck');
      if (deck.length > 0) {
        const picked = deck[0];
        setDeck((d) => d.slice(1));
        if (who === 'player') setPlayerHand((h) => [...h, picked]);
        else setBotHand((h) => [...h, picked]);
        setTurn(who === 'player' ? 'bot' : 'player');
        setStatus(who === 'player' ? 'سحبت ورقة · دور الخصم' : 'الخصم سحب ورقة · دورك');
      } else {
        // Deck empty: check if opponent can play; if neither can, settle by fewer cards
        const otherHand = who === 'player' ? botHand : playerHand;
        const otherCanPlay = topCard
          ? otherHand.some((c) => c.suit === trump || c.rank === topCard.rank || c.rank === 'K')
          : otherHand.length > 0;
        if (!otherCanPlay) {
          const won = playerHand.length <= botHand.length;
          const score = won ? 100 + Math.max(0, botHand.length - playerHand.length) * 10 : 0;
          setPScore(score);
          setGameState('GAME_OVER');
          if (won) sound.victory();
          else sound.gameOver();
          onGameComplete(score, won);
          return;
        }
        setTurn(who === 'player' ? 'bot' : 'player');
        setStatus('الكومة فارغة · انتقل الدور');
      }
    },
    [botHand, deck, gameState, onGameComplete, playerHand, topCard, trump, turn]
  );

  // Pinochle play
  const playPinochleCard = useCallback(
    (who: 'player' | 'bot', card: CardData) => {
      if (gameState !== 'PLAYING' || isResolvingTrick || turn !== who || trick.length >= 2) return;
      sound.cardPlay();
      const nextP = who === 'player' ? playerHand.filter((c) => c.id !== card.id) : playerHand;
      const nextB = who === 'bot' ? botHand.filter((c) => c.id !== card.id) : botHand;
      const nextTrick = [...trick, { who, card }];
      setPlayerHand(nextP);
      setBotHand(nextB);
      setTrick(nextTrick);

      if (nextTrick.length < 2) {
        setTurn(who === 'player' ? 'bot' : 'player');
        return;
      }

      setIsResolvingTrick(true);
      const [first, second] = nextTrick;
      const str = (c: CardData) =>
        (c.suit === trump ? 100 : c.suit === first.card.suit ? 20 : 0) + PINOCHLE_RANKS.indexOf(c.rank);
      const winner = str(second.card) > str(first.card) ? second.who : first.who;
      const pts = PINOCHLE_PTS[first.card.rank] + PINOCHLE_PTS[second.card.rank] + (nextP.length === 0 ? 10 : 0);

      const newPScore = winner === 'player' ? pScore + pts : pScore;
      const newBScore = winner === 'bot' ? bScore + pts : bScore;
      setPScore(newPScore);
      setBScore(newBScore);
      setStatus(`${winner === 'player' ? 'فزت بالأكلة!' : 'فاز الخصم بالأكلة'} (+${toArabicDigits(pts)} نقطة)`);
      if (winner === 'player') sound.trickWin();

      clearTrickTimer();
      trickTimerRef.current = window.setTimeout(() => {
        trickTimerRef.current = null;
        setTrick([]);
        setIsResolvingTrick(false);
        if (nextP.length === 0) {
          setGameState('GAME_OVER');
          if (newPScore >= newBScore) sound.victory();
          else sound.gameOver();
          onGameComplete(newPScore, newPScore >= newBScore);
        } else {
          setTurn(winner);
        }
      }, 650);
    },
    [bScore, botHand, clearTrickTimer, gameState, isResolvingTrick, onGameComplete, pScore, playerHand, trick, trump, turn]
  );

  // Bot turn
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 'bot' || isResolvingTrick) return;
    const t = window.setTimeout(() => {
      if (isTanj) {
        const playable = topCard
          ? botHand.filter((c) => c.suit === trump || c.rank === topCard.rank || c.rank === 'K')
          : botHand;
        if (playable.length > 0) playTanjCard('bot', playable[0]);
        else drawTanj('bot');
      } else if (botHand.length > 0) {
        const lead = trick[0]?.card.suit;
        const follow = lead ? botHand.filter((c) => c.suit === lead) : botHand;
        const legal = follow.length > 0 ? follow : botHand;
        playPinochleCard('bot', legal[0]);
      }
    }, 580);
    return () => window.clearTimeout(t);
  }, [botHand, drawTanj, gameState, isResolvingTrick, isTanj, playPinochleCard, playTanjCard, topCard, trick, trump, turn]);

  const isHumanTurnActive =
    gameState === 'PLAYING' && !isResolvingTrick && turn === 'player';

  const handleTurnTimeout = useCallback(() => {
    if (!isHumanTurnActive) return;
    if (isTanj) {
      const playable = playerHand.find(
        (card) => !topCard || card.suit === trump || card.rank === topCard.rank || card.rank === 'K'
      );
      if (playable) playTanjCard('player', playable);
      else drawTanj('player');
    } else if (playerHand.length > 0) {
      const leadSuit = trick[0]?.card.suit;
      const follow = leadSuit ? playerHand.filter((c) => c.suit === leadSuit) : playerHand;
      const legal = follow.length > 0 ? follow : playerHand;
      playPinochleCard('player', legal[0]);
    }
  }, [drawTanj, isHumanTurnActive, isTanj, playPinochleCard, playTanjCard, playerHand, topCard, trick, trump]);

  const { progress } = useTurnDecisionTimer({
    active: isHumanTurnActive,
    turnKey: `${turn}-${playerHand.length}-${topCard?.id ?? ''}-${trick.length}`,
    onTimeout: handleTurnTimeout,
  });

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-none md:rounded-xl p-5 sm:p-10 min-h-[calc(100dvh-3rem)] md:min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">
            {isTanj ? 'لعبة طنج' : 'لعبة بناكل (Pinochle)'}
          </h2>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            {isTanj
              ? 'لعبة الورق السريعة! طابق النوع أو الرقم، واستخدم ورقة ٧ لإجبار الخصم على السحب، وتخلص من أوراقك أولاً.'
              : 'لعبة الورق الاستراتيجية بمجموعة ٤٨ ورقة مزدوجة: اجمع نقاط التركيبات وحقق أكبر عدد من نقاط الأكلات.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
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

  return (
    <div className="felt-surface wood-rim rounded-none md:rounded-xl p-3 sm:p-6 min-h-[calc(100dvh-3rem)] md:min-h-[540px] flex flex-col justify-between relative">
      <div className="flex items-center justify-between bg-[#072919]/80 border border-white/10 rounded-lg px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm tabular-nums">
        <span>أنت: <strong className="text-[#E9AE3B]">{toArabicDigits(pScore)}</strong></span>
        <span className={SUIT_IS_RED[trump] ? 'text-rose-300 font-bold' : 'text-emerald-100 font-bold'}>
          {isTanj ? 'النوع الفعّال' : 'الحكم'}: {SUIT_SYMBOLS[trump]} {SUIT_NAMES_AR[trump]}
        </span>
        <span>الخصم: <strong className="text-white">{toArabicDigits(isTanj ? botHand.length : bScore)}</strong></span>
      </div>

      <div className="flex flex-col items-center gap-1 py-1">
        <div className="flex items-center gap-3">
          <PlayerSeatFrame
            name="الخصم"
            isTurn={turn === 'bot' && !isResolvingTrick}
            timerProgress={turn === 'bot' ? 0.78 : 0}
            avatar="wise"
            subText={`${toArabicDigits(botHand.length)} ورق`}
            compact
          />
          <div className="flex flex-nowrap justify-center -space-x-4 space-x-reverse">
            {botHand.slice(0, 8).map((c) => <PlayingCard key={c.id} faceDown size="sm" />)}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-3 sm:gap-4">
        {isTanj ? (
          <div className="flex items-center gap-6">
            <button
              type="button"
              disabled={turn !== 'player' || deck.length === 0}
              onClick={() => drawTanj('player')}
              className="w-16 h-24 rounded-lg bg-[#1B2B3A] border-2 border-[#D99B26] text-xs font-bold text-[#E9AE3B] flex flex-col items-center justify-center"
            >
              <span>اسحب</span>
              <span className="font-mono mt-1">{toArabicDigits(deck.length)}</span>
            </button>
            {topCard && <PlayingCard card={topCard} size="lg" />}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-6 min-h-[112px]">
            {trick.map((t) => (
              <div key={t.card.id} className="text-center space-y-1 animate-card-pop">
                <PlayingCard card={t.card} size="md" />
                <p className="text-[11px] text-emerald-100">{t.who === 'player' ? 'ورقتك' : 'الخصم'}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-1.5 pt-1 border-t border-white/10">
        <CardHand count={playerHand.length}>
          {playerHand.map((card) => {
            const isTurn = turn === 'player' && !isResolvingTrick;
            const isLegal = isTanj
              ? !topCard || card.suit === trump || card.rank === topCard.rank || card.rank === 'K'
              : trick.length === 0 || !playerHand.some((c) => c.suit === trick[0].card.suit) || card.suit === trick[0].card.suit;
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                playable={isTurn && isLegal}
                disabled={isTurn && !isLegal}
                onClick={isTurn && isLegal ? () => (isTanj ? playTanjCard('player', card) : playPinochleCard('player', card)) : undefined}
              />
            );
          })}
        </CardHand>
        <PlayerSeatFrame
          name="أنت"
          isTurn={isHumanTurnActive}
          timerProgress={progress}
          isSelf
          avatar="player"
          subText={isHumanTurnActive ? 'دورك للعب' : 'دور الخصم'}
          compact
        />
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#071C12]/90 backdrop-blur-xs flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {isTanj ? (playerHand.length === 0 ? 'فزت بالطنج!' : 'سبقك الخصم') : pScore >= bScore ? 'فزت بالبناكل!' : 'فاز الخصم'}
            </h3>
            <p className="text-3xl font-mono font-bold text-[#E9AE3B] tabular-nums">{toArabicDigits(pScore)} نقطة</p>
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
