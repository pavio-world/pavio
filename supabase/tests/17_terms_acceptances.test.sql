-- terms_acceptances: own-row RLS, no update or delete, anon locked out, constraints and cascade.
-- Spec 01 Req 7.1 to 7.15, 14.7, 14.8.
begin;
set local role postgres;
set local search_path = public, extensions;
select plan(33);

insert into auth.users (id, email) values
  ('00a00000-0000-4000-8000-0000000000a1', 'a.terms@example.invalid'),
  ('00a00000-0000-4000-8000-0000000000b2', 'b.terms@example.invalid');
-- B's row exists first, so the "A cannot read B" check cannot pass vacuously.
insert into public.terms_acceptances (user_id, document_name, document_version) values
  ('00a00000-0000-4000-8000-0000000000b2', 'terms', 'v1');

select has_table('public', 'terms_acceptances', 'the table exists');
select ok((select relrowsecurity from pg_class where oid = 'public.terms_acceptances'::regclass), 'rls is enabled');
select set_eq($$ select policyname::text from pg_policies where schemaname = 'public' and tablename = 'terms_acceptances' $$,
  array['terms_acceptances_authenticated_select', 'terms_acceptances_authenticated_insert'], 'exactly the two own-row policies exist');
select has_index('public', 'terms_acceptances', 'terms_acceptances_user_id_idx', 'user_id', 'the user_id index exists');
select is((select column_default from information_schema.columns
  where table_schema = 'public' and table_name = 'terms_acceptances' and column_name = 'accepted_at'),
  'now()', 'accepted_at defaults to now()');

-- Reserved app route handles (Spec 01 Req 8.5, 8.6): one check per word.
select throws_ok(
  format($$ insert into public.profiles (type, handle, display_name) values ('business', %L, 'T') $$, w),
  'PT422', 'profile.handle_reserved', 'reserved handle ' || w || ' is rejected')
from unnest(array['onboarding', 'offline', 'home', 'manifest', 'robots', 'sitemap', 'icons', 'favicon', 'brand', 'serwist', 'connections', 'business', 'vouches', 'write', 'gallery']) as w;

-- Signed in as A.
select set_config('request.jwt.claims',
  json_build_object('sub', '00a00000-0000-4000-8000-0000000000a1', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(current_user::text, 'authenticated', 'running as authenticated');
select lives_ok($$ insert into public.terms_acceptances (user_id, document_name, document_version)
  values ('00a00000-0000-4000-8000-0000000000a1', 'terms', 'v1') $$, 'A inserts own row');
select is((select count(*)::int from public.terms_acceptances), 1, 'A sees only own row');
select is_empty($$ select 1 from public.terms_acceptances where user_id = '00a00000-0000-4000-8000-0000000000b2' $$,
  'A cannot read B''s rows');
select throws_ok($$ insert into public.terms_acceptances (user_id, document_name, document_version)
  values ('00a00000-0000-4000-8000-0000000000b2', 'privacy', 'v1') $$, '42501', null, 'A cannot insert a row for B');
select throws_ok($$ insert into public.terms_acceptances (user_id, document_name, document_version)
  values ('00a00000-0000-4000-8000-0000000000a1', 'terms', 'v1') $$, '23505', null, 'a duplicate row is rejected');
select throws_ok($$ insert into public.terms_acceptances (user_id, document_name, document_version)
  values ('00a00000-0000-4000-8000-0000000000a1', 'Terms', 'v2') $$, '23514', null, 'Terms is rejected');
select throws_ok($$ insert into public.terms_acceptances (user_id, document_name, document_version)
  values ('00a00000-0000-4000-8000-0000000000a1', 'TERMS', 'v2') $$, '23514', null, 'TERMS is rejected');
select throws_ok($$ update public.terms_acceptances set document_version = 'v9' $$, '42501', null, 'update is denied');
select throws_ok($$ delete from public.terms_acceptances $$, '42501', null, 'delete is denied');

-- Signed out.
set local role postgres;
select set_config('request.jwt.claims', json_build_object('sub', null, 'role', 'anon')::text, true);
set local role anon;
select throws_ok($$ select 1 from public.terms_acceptances $$, '42501', null, 'anon cannot read');
select throws_ok($$ insert into public.terms_acceptances (user_id, document_name, document_version)
  values ('00a00000-0000-4000-8000-0000000000a1', 'privacy', 'v1') $$, '42501', null, 'anon cannot write');

-- Cascade.
set local role postgres;
delete from auth.users where id = '00a00000-0000-4000-8000-0000000000a1';
select is_empty($$ select 1 from public.terms_acceptances where user_id = '00a00000-0000-4000-8000-0000000000a1' $$,
  'deleting the login removes its rows');
select * from finish();
rollback;
