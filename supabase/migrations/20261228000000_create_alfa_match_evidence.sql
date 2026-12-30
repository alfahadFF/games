-- Central, server-only storage for Alfa Games match evidence.
-- The browser never receives the service-role key. Public roles have no access;
-- the Express server uses the service role after its existing evidence checks.
create table if not exists public.alfa_match_evidence (
  id text primary key check (char_length(id) between 8 and 100),
  record jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists alfa_match_evidence_updated_at_idx
  on public.alfa_match_evidence (updated_at desc);

alter table public.alfa_match_evidence enable row level security;

revoke all on public.alfa_match_evidence from anon, authenticated;
grant select, insert, update, delete on public.alfa_match_evidence to service_role;
