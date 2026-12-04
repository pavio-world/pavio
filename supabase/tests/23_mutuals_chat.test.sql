-- mutual_connections and start_conversation: who may call them and what they reveal.
-- Everything rolls back.
begin;
set local role postgres;
set local search_path = public, extensions;
select plan(11);

insert into auth.users (id, email) values
  ('23232323-0000-4000-8000-000000000001', 'ann.mc@example.invalid'),
  ('23232323-0000-4000-8000-000000000002', 'ben.mc@example.invalid'),
  ('23232323-0000-4000-8000-000000000003', 'cat.mc@example.invalid'),
  ('23232323-0000-4000-8000-000000000004', 'dan.mc@example.invalid');
insert into public.profiles (id, type, owner_user_id, handle, display_name) values
  ('23b00000-0000-4000-8000-000000000001', 'person', '23232323-0000-4000-8000-000000000001', 'ann_mc', 'Ann'),
  ('23b00000-0000-4000-8000-000000000002', 'person', '23232323-0000-4000-8000-000000000002', 'ben_mc', 'Ben'),
  ('23b00000-0000-4000-8000-000000000003', 'person', '23232323-0000-4000-8000-000000000003', 'cat_mc', 'Cat'),
  ('23b00000-0000-4000-8000-000000000004', 'person', '23232323-0000-4000-8000-000000000004', 'dan_mc', 'Dan');

-- Ann and Ben are both connected to Cat, and to each other. Dan is connected to nobody.
do $$
declare
  pair record;
  r uuid;
begin
  for pair in select * from (values (1, 3), (2, 3), (1, 2)) as v(f, t) loop
    perform set_config('request.jwt.claims', json_build_object(
      'sub', '23232323-0000-4000-8000-00000000000' || pair.f, 'role', 'authenticated')::text, true);
    r := public.request_relationship(('23b00000-0000-4000-8000-00000000000' || pair.f)::uuid,
      ('23b00000-0000-4000-8000-00000000000' || pair.t)::uuid, 'connection');
    perform set_config('request.jwt.claims', json_build_object(
      'sub', '23232323-0000-4000-8000-00000000000' || pair.t, 'role', 'authenticated')::text, true);
    perform public.respond_to_connection(r, true);
  end loop;
end $$;

select ok(not has_function_privilege('anon', 'public.mutual_connections(uuid,uuid)', 'execute'),
  'anon cannot execute mutual_connections');
select ok(not has_function_privilege('anon', 'public.start_conversation(uuid,uuid)', 'execute'),
  'anon cannot execute start_conversation');
select ok(exists (select 1 from pg_catalog.pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'),
  'messages is published to Realtime');

select set_config('request.jwt.claims',
  '{"sub":"23232323-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ select * from public.mutual_connections('23b00000-0000-4000-8000-000000000001', '23b00000-0000-4000-8000-000000000002') $$,
  $$ values ('23b00000-0000-4000-8000-000000000003'::uuid) $$,
  'Ann and Ben share Cat');
select is_empty(
  $$ select * from public.mutual_connections('23b00000-0000-4000-8000-000000000001', '23b00000-0000-4000-8000-000000000004') $$,
  'nothing is shared with a stranger');
select throws_ok(
  $$ select * from public.mutual_connections('23b00000-0000-4000-8000-000000000002', '23b00000-0000-4000-8000-000000000003') $$,
  'PT403', 'acting.not_allowed', 'Ann cannot ask as Ben');
select is(
  public.start_conversation('23b00000-0000-4000-8000-000000000001', '23b00000-0000-4000-8000-000000000002'),
  public.start_conversation('23b00000-0000-4000-8000-000000000001', '23b00000-0000-4000-8000-000000000002'),
  'starting twice gives one conversation');
select throws_ok(
  $$ select public.start_conversation('23b00000-0000-4000-8000-000000000001', '23b00000-0000-4000-8000-000000000004') $$,
  'PT403', 'chat.not_connected', 'no conversation without a connection');
select lives_ok(
  $$ insert into public.messages (conversation_id, sender_profile_id, body, language_code)
     select public.start_conversation('23b00000-0000-4000-8000-000000000001', '23b00000-0000-4000-8000-000000000002'),
            '23b00000-0000-4000-8000-000000000001', 'hi', 'en' $$,
  'a member can send');

select set_config('request.jwt.claims',
  '{"sub":"23232323-0000-4000-8000-000000000002","role":"authenticated"}', true);
select results_eq($$ select body from public.messages $$, $$ values ('hi'::text) $$, 'the other member reads it');
select set_config('request.jwt.claims',
  '{"sub":"23232323-0000-4000-8000-000000000004","role":"authenticated"}', true);
select is_empty($$ select 1 from public.messages $$, 'an outsider reads nothing');

set local role postgres;
select * from finish();
rollback;
