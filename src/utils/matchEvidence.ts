import type {
  MatchEvidenceEventInput,
  MatchEvidenceFinishInput,
  MatchEvidenceMetadata,
  MatchEvidenceRecord,
} from '../types/matchEvidence';

export const MATCH_EVIDENCE_AUDIO_EVENT = 'alfa:match-evidence-audio';

export interface MatchEvidenceAudioDetail {
  kind: 'sound' | 'commentary';
  label: string;
  data?: Record<string, unknown>;
}

export function emitMatchEvidenceAudioEvent(detail: MatchEvidenceAudioDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(MATCH_EVIDENCE_AUDIO_EVENT, { detail }));
}

function randomPart(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replaceAll('-', '').slice(0, 16);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function createMatchEvidenceId(): string {
  return `match_${randomPart()}`;
}

async function parseResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function requestMatchEvidence(
  path: string,
  init?: RequestInit
): Promise<unknown> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await parseResponse(response);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body && 'error' in body
        ? String(body.error)
        : `تعذر حفظ سجل المباراة (${response.status}).`;
    throw new Error(message);
  }
  return body;
}

export function appendMatchEvidenceEvent(
  matchId: string,
  metadata: MatchEvidenceMetadata,
  event: MatchEvidenceEventInput
): Promise<unknown> {
  return requestMatchEvidence(
    `/api/matches/${encodeURIComponent(matchId)}/evidence`,
    {
      method: 'POST',
      body: JSON.stringify({ metadata, event }),
    }
  );
}

export function finishMatchEvidence(
  matchId: string,
  metadata: MatchEvidenceMetadata,
  result: MatchEvidenceFinishInput
): Promise<unknown> {
  return requestMatchEvidence(`/api/matches/${encodeURIComponent(matchId)}/finish`, {
    method: 'POST',
    body: JSON.stringify({ metadata, ...result }),
  });
}

export async function getMatchEvidence(matchId: string): Promise<MatchEvidenceRecord> {
  const body = await requestMatchEvidence(
    `/api/matches/${encodeURIComponent(matchId)}/evidence`
  );
  return body as MatchEvidenceRecord;
}

function normalizeEvidenceValue(value: unknown, ancestors: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (ancestors.has(value)) return '[circular]';
  ancestors.add(value);
  let normalized: unknown;
  if (value instanceof Set) {
    normalized = Array.from(value).map((item) => normalizeEvidenceValue(item, ancestors));
  } else if (value instanceof Map) {
    normalized = Object.fromEntries(
      Array.from(value.entries()).map(([key, item]) => [
        String(key),
        normalizeEvidenceValue(item, ancestors),
      ])
    );
  } else if (Array.isArray(value)) {
    normalized = value.map((item) => normalizeEvidenceValue(item, ancestors));
  } else {
    normalized = Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        normalizeEvidenceValue(item, ancestors),
      ])
    );
  }
  ancestors.delete(value);
  return normalized;
}

export function serializeMatchEvidence(value: unknown): string {
  try {
    return JSON.stringify(normalizeEvidenceValue(value, new WeakSet())) ?? '{}';
  } catch {
    return JSON.stringify({ snapshotUnavailable: true });
  }
}
