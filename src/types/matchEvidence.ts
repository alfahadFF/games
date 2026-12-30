export type MatchEvidenceEventType =
  | 'match_started'
  | 'state'
  | 'action'
  | 'fair_play'
  | 'match_finished';

export interface MatchEvidenceMetadata {
  gameId: string;
  gameTitle: string;
  roomCode?: string | null;
  playerId: string;
  playerName: string;
}

export type MatchEvidenceData = Record<string, unknown>;

export interface MatchEvidenceEventInput {
  type: MatchEvidenceEventType;
  label: string;
  data?: unknown;
}

export interface MatchEvidenceEvent extends MatchEvidenceEventInput {
  id: string;
  sequence: number;
  at: number;
  prevHash: string | null;
  hash: string;
}

export interface MatchEvidenceRecord extends MatchEvidenceMetadata {
  id: string;
  status: 'recording' | 'finished' | 'abandoned';
  startedAt: number;
  finishedAt: number | null;
  finalScore: number | null;
  won: boolean | null;
  events: MatchEvidenceEvent[];
  revealed: boolean;
  integrityValid: boolean;
}

export interface MatchEvidenceFinishInput {
  finalScore: number;
  won: boolean;
  reason?: string;
}
