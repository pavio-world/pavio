create table public.terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  document_name text not null,
  document_version text not null,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint terms_acceptances_name_valid
    check (document_name = any (array['terms','privacy']::text[])),
  constraint terms_acceptances_uq
    unique (user_id, document_name, document_version)
);

create index terms_acceptances_user_id_idx on public.terms_acceptances (user_id);

alter table public.terms_acceptances enable row level security;
revoke all on table public.terms_acceptances from anon, authenticated;
grant select, insert on table public.terms_acceptances to authenticated;

create policy terms_acceptances_select_own on public.terms_acceptances
  for select to authenticated using ((select auth.uid()) = user_id);
create policy terms_acceptances_insert_own on public.terms_acceptances
  for insert to authenticated with check ((select auth.uid()) = user_id);
;
