const TABLE = 'alfa_match_evidence';

const supabaseUrl = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

/** Server-only configuration. These values are never sent to the browser bundle. */
export const isSupabaseEvidenceSyncConfigured = Boolean(
  supabaseUrl && publishableKey && serviceRoleKey
);

export interface SupabaseEvidenceRow {
  id: string;
  record: unknown;
  updated_at: string;
}

interface EvidenceRecordIdentity {
  id: string;
  updatedAt?: number;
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

async function supabaseRequest(
  pathname: string,
  init: RequestInit = {}
): Promise<unknown> {
  if (!isSupabaseEvidenceSyncConfigured) {
    throw new Error('Supabase evidence sync is not configured.');
  }
  const response = await fetch(`${supabaseUrl}/rest/v1/${TABLE}${pathname}`, {
    ...init,
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const body = await parseResponse(response);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body && 'message' in body
        ? String(body.message)
        : `Supabase request failed (${response.status}).`;
    throw new Error(message);
  }
  return body;
}

/** Read central records so another device/server can restore them. */
export async function fetchSupabaseEvidenceRecords(): Promise<SupabaseEvidenceRow[]> {
  const body = await supabaseRequest('?select=id,record,updated_at&order=updated_at.asc&limit=1000');
  if (!Array.isArray(body)) return [];
  return body.filter((row): row is SupabaseEvidenceRow => {
    if (!row || typeof row !== 'object') return false;
    const value = row as Partial<SupabaseEvidenceRow>;
    return typeof value.id === 'string' && typeof value.updated_at === 'string';
  });
}

/** Upsert records in small batches; service-role access stays on the server. */
export async function syncSupabaseEvidenceRecords(
  records: EvidenceRecordIdentity[]
): Promise<void> {
  if (!isSupabaseEvidenceSyncConfigured || records.length === 0) return;
  for (let start = 0; start < records.length; start += 20) {
    const rows = records.slice(start, start + 20).map((record) => ({
      id: record.id,
      record,
      updated_at: new Date(record.updatedAt ?? Date.now()).toISOString(),
    }));
    await supabaseRequest('', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(rows),
    });
  }
}
