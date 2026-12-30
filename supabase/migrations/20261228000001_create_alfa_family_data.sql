-- Per-user family/account data. The browser receives only the publishable key;
-- RLS restricts each row to the authenticated owner. The service role stays on the server.
create table if not exists public.alfa_family_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.alfa_family_data enable row level security;

drop policy if exists "alfa_family_data_select_own" on public.alfa_family_data;
create policy "alfa_family_data_select_own"
  on public.alfa_family_data for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "alfa_family_data_insert_own" on public.alfa_family_data;
create policy "alfa_family_data_insert_own"
  on public.alfa_family_data for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "alfa_family_data_update_own" on public.alfa_family_data;
create policy "alfa_family_data_update_own"
  on public.alfa_family_data for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.alfa_family_data from anon;
grant select, insert, update on public.alfa_family_data to authenticated;
grant all on public.alfa_family_data to service_role;
