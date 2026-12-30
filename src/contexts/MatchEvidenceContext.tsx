import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  MatchEvidenceData,
  MatchEvidenceEventInput,
  MatchEvidenceFinishInput,
  MatchEvidenceMetadata,
} from '../types/matchEvidence';
import {
  appendMatchEvidenceEvent,
  createMatchEvidenceId,
  finishMatchEvidence,
  MATCH_EVIDENCE_AUDIO_EVENT,
  serializeMatchEvidence,
} from '../utils/matchEvidence';
import type { MatchEvidenceAudioDetail } from '../utils/matchEvidence';

export interface MatchEvidenceControls {
  matchId: string;
  finish: (result: MatchEvidenceFinishInput) => void;
}

interface MatchEvidenceContextValue extends MatchEvidenceControls {
  recordEvent: (event: MatchEvidenceEventInput) => void;
  recordSnapshot: (snapshot: MatchEvidenceData, label?: string) => void;
}

const MatchEvidenceContext = createContext<MatchEvidenceContextValue | null>(null);

interface MatchEvidenceProviderProps {
  metadata: MatchEvidenceMetadata;
  matchId?: string;
  onReady?: (controls: MatchEvidenceControls | null) => void;
  children: React.ReactNode;
}

export const MatchEvidenceProvider: React.FC<MatchEvidenceProviderProps> = ({
  metadata,
  matchId: suppliedMatchId,
  onReady,
  children,
}) => {
  const [matchId] = useState(() => suppliedMatchId ?? createMatchEvidenceId());
  const metadataRef = useRef(metadata);
  metadataRef.current = metadata;
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const finishedRef = useRef(false);

  const enqueue = useCallback((task: () => Promise<unknown>) => {
    queueRef.current = queueRef.current
      .then(async () => {
        try {
          await task();
        } catch {
          // A transient network failure must not stop the game or later events.
        }
      })
      .catch(() => undefined);
  }, []);

  const recordEvent = useCallback(
    (event: MatchEvidenceEventInput) => {
      if (finishedRef.current) return;
      enqueue(() =>
        appendMatchEvidenceEvent(matchId, metadataRef.current, {
          ...event,
          label: event.label.slice(0, 240),
        })
      );
    },
    [enqueue, matchId]
  );

  useEffect(() => {
    const handleAudioEvidence = (event: Event) => {
      const detail = (event as CustomEvent<MatchEvidenceAudioDetail>).detail;
      if (!detail?.label || detail.data?.preview === true) return;
      recordEvent({
        type: 'action',
        label: detail.label,
        data: detail,
      });
    };
    window.addEventListener(MATCH_EVIDENCE_AUDIO_EVENT, handleAudioEvidence);
    return () => window.removeEventListener(MATCH_EVIDENCE_AUDIO_EVENT, handleAudioEvidence);
  }, [recordEvent]);

  const recordSnapshot = useCallback(
    (snapshot: MatchEvidenceData, label = 'تحديث حالة اللعبة') => {
      // Serialize once at the boundary so Sets and other game-specific values
      // become plain JSON before they are sent to the evidence server.
      const serialized = serializeMatchEvidence(snapshot);
      let data: unknown = snapshot;
      try {
        data = JSON.parse(serialized) as unknown;
      } catch {
        data = { snapshotUnavailable: true };
      }
      recordEvent({ type: 'state', label, data });
    },
    [recordEvent]
  );

  const finish = useCallback(
    (result: MatchEvidenceFinishInput) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      enqueue(() => finishMatchEvidence(matchId, metadataRef.current, result));
    },
    [enqueue, matchId]
  );

  useEffect(() => {
    onReady?.({ matchId, finish });
  }, [finish, matchId, onReady]);

  const value = useMemo<MatchEvidenceContextValue>(
    () => ({ matchId, finish, recordEvent, recordSnapshot }),
    [finish, matchId, recordEvent, recordSnapshot]
  );

  return <MatchEvidenceContext.Provider value={value}>{children}</MatchEvidenceContext.Provider>;
};

export function useMatchEvidenceContext(): MatchEvidenceContextValue | null {
  return useContext(MatchEvidenceContext);
}

export function useMatchEvidence(
  snapshot: MatchEvidenceData,
  label = 'تحديث حالة اللعبة'
): void {
  const context = useMatchEvidenceContext();
  const serialized = serializeMatchEvidence(snapshot);
  const lastSerializedRef = useRef<string | null>(null);
  const lastSnapshotRef = useRef<MatchEvidenceData | null>(null);

  useEffect(() => {
    if (!context || serialized === lastSerializedRef.current) return;
    let data: MatchEvidenceData;
    try {
      data = JSON.parse(serialized) as MatchEvidenceData;
    } catch {
      return;
    }
    // Do not create evidence noise while a game is still on its title screen.
    if (data.gameState === 'TITLE_MENU') return;
    const previous = lastSnapshotRef.current;
    let eventLabel = previous ? label : `بداية ${label}`;
    if (previous) {
      if (data.gameState === 'GAME_OVER') eventLabel = 'اكتمال المباراة';
      else if (previous.gameState !== data.gameState) eventLabel = `تغيير حالة اللعبة: ${String(data.gameState)}`;
      else if (data.phase && previous.phase !== data.phase) eventLabel = `تغيير المرحلة: ${String(data.phase)}`;
      else if (previous.turn !== data.turn) eventLabel = `تغيير الدور إلى ${String(data.turn)}`;
      else if (JSON.stringify(previous.trick) !== JSON.stringify(data.trick)) eventLabel = 'تحديث اللمة أو الرمية';
      else if (JSON.stringify(previous.hands ?? previous.playerHand) !== JSON.stringify(data.hands ?? data.playerHand)) {
        eventLabel = 'تغيير في الأيدي أو الأوراق';
      } else if (JSON.stringify(previous.scores) !== JSON.stringify(data.scores)) {
        eventLabel = 'تغيير في النقاط';
      } else if (previous.status !== data.status) eventLabel = 'تحديث حالة الطاولة';
    }
    lastSerializedRef.current = serialized;
    lastSnapshotRef.current = data;
    context.recordSnapshot(data, eventLabel);
  }, [context, label, serialized]);
}
