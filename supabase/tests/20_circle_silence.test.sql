-- Circle silence: creating, renaming, labelling, filling, emptying and deleting a circle writes no
-- notification to anyone, owner or member (Spec 02 Req 10.1, 10.2, 10.5, 20.6; design section 6).
-- Actions run as the signed in owner (direct table writes, as the server actions do); the counts
-- are read as postgres because notifications is protected by RLS.
begin;
set local role postgres;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id, email) values
  ('20202020-0000-4000-8000-000000000001', 'amy.sil@example.invalid'),
  ('20202020-0000-4000-8000-000000000002', 'ben.sil@example.invalid');
insert into public.profiles (id, type, owner_user_id, handle, display_name) values
  ('20b00000-0000-4000-8000-000000000001', 'person', '20202020-0000-4000-8000-000000000001', 'amy_sil', 'Amy'),
  ('20b00000-0000-4000-8000-000000000002', 'person', '20202020-0000-4000-8000-000000000002', 'ben_sil', 'Ben');
insert into public.relationships (requester_profile_id, target_profile_id, type) values
  ('20b00000-0000-4000-8000-000000000001', '20b00000-0000-4000-8000-000000000002', 'connection');
update public.relationships set status = 'accepted'
where requester_profile_id = '20b00000-0000-4000-8000-000000000001';

-- Counts for [Amy, Ben]. The accepted connection already notified them, so zero would prove nothing.
create function pg_temp.counts() returns int[] language sql as $$
  select array[
    (select count(*)::int from public.notifications where recipient_profile_id = '20b00000-0000-4000-8000-000000000001'),
    (select count(*)::int from public.notifications where recipient_profile_id = '20b00000-0000-4000-8000-000000000002')];
$$;
create temporary table sil_base as select pg_temp.counts() as c;
grant all on sil_base to authenticated;
select ok((select c[1] + c[2] from sil_base) > 0, 'the connection fixtures wrote notifications, so the counts are not vacuous');

select set_config('request.jwt.claims',
  json_build_object('sub', '20202020-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);

set local role authenticated;
insert into public.circles (owner_profile_id, private_name)
values ('20b00000-0000-4000-8000-000000000001', 'the cabal');
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'create writes no notification');

set local role authenticated;
update public.circles set private_name = 'family' where owner_profile_id = '20b00000-0000-4000-8000-000000000001';
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'rename writes no notification');

set local role authenticated;
update public.circles set show_member_label = true, member_label = 'Close friends'
where owner_profile_id = '20b00000-0000-4000-8000-000000000001';
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'label on writes no notification');

set local role authenticated;
update public.circles set show_member_label = false where owner_profile_id = '20b00000-0000-4000-8000-000000000001';
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'label off writes no notification');

set local role authenticated;
insert into public.circle_members (circle_id, member_profile_id)
select id, '20b00000-0000-4000-8000-000000000002' from public.circles where owner_profile_id = '20b00000-0000-4000-8000-000000000001';
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'adding a member writes no notification');

set local role authenticated;
delete from public.circle_members
where member_profile_id = '20b00000-0000-4000-8000-000000000002';
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'removing a member writes no notification');

set local role authenticated;
delete from public.circles where owner_profile_id = '20b00000-0000-4000-8000-000000000001';
set local role postgres;
select is(pg_temp.counts(), (select c from sil_base), 'delete writes no notification');

select * from finish();
rollback;
