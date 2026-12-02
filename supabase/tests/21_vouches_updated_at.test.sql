-- vouches.updated_at is not readable by anon or authenticated, so a hide by the subject cannot be
-- detected by the author, and every write path still works (Spec 05 Req 18; design section 9.2).
begin;
set local role postgres;
set local search_path = public, extensions;
select plan(18);

insert into auth.users (id, email) values
  ('21212121-0000-4000-8000-000000000001', 'amy.vua@example.invalid'),
  ('21212121-0000-4000-8000-000000000002', 'ben.vua@example.invalid');
insert into public.profiles (id, type, owner_user_id, handle, display_name) values
  ('21b00000-0000-4000-8000-000000000001', 'person', '21212121-0000-4000-8000-000000000001', 'amy_vua', 'Amy'),
  ('21b00000-0000-4000-8000-000000000002', 'person', '21212121-0000-4000-8000-000000000002', 'ben_vua', 'Ben');
insert into public.relationships (requester_profile_id, target_profile_id, type) values
  ('21b00000-0000-4000-8000-000000000001', '21b00000-0000-4000-8000-000000000002', 'connection');
update public.relationships set status = 'accepted'
where requester_profile_id = '21b00000-0000-4000-8000-000000000001';
-- Amy (author) vouches for Ben (subject).
insert into public.vouches (id, author_profile_id, subject_profile_id, body, audience) values
  ('21c00000-0000-4000-8000-000000000001', '21b00000-0000-4000-8000-000000000001',
   '21b00000-0000-4000-8000-000000000002', 'Reliable and kind.', 'public');

-- Column privileges.
select ok(not has_column_privilege('anon', 'public.vouches', 'updated_at', 'select'), 'anon cannot select updated_at');
select ok(not has_column_privilege('authenticated', 'public.vouches', 'updated_at', 'select'), 'authenticated cannot select updated_at');
select ok(has_column_privilege('authenticated', 'public.vouches', c, 'select'), 'authenticated can still select ' || c)
from unnest(array['id', 'author_profile_id', 'subject_profile_id', 'body', 'top8_position', 'created_at']) as c;
select ok(not has_column_privilege('authenticated', 'public.vouches', c, 'select'), 'authenticated still cannot select ' || c)
from unnest(array['audience', 'hidden_by_subject']) as c;

-- Author.
select set_config('request.jwt.claims',
  json_build_object('sub', '21212121-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$select updated_at from public.vouches where id = '21c00000-0000-4000-8000-000000000001'$$,
  '42501', null, 'the author cannot read updated_at');
select is(
  (select count(*)::int from (select id, body, top8_position, created_at from public.vouches
    where id = '21c00000-0000-4000-8000-000000000001') x),
  1, 'the author still reads the granted columns');

-- Subject.
set local role postgres;
select set_config('request.jwt.claims',
  json_build_object('sub', '21212121-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$select updated_at from public.vouches where id = '21c00000-0000-4000-8000-000000000001'$$,
  '42501', null, 'the subject cannot read updated_at');
select lives_ok(
  $$update public.vouches set hidden_by_subject = true where id = '21c00000-0000-4000-8000-000000000001'$$,
  'the subject can still hide a vouch');

-- Author writes.
set local role postgres;
select set_config('request.jwt.claims',
  json_build_object('sub', '21212121-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok(
  $$update public.vouches set body = 'Reliable, kind and fast.' where id = '21c00000-0000-4000-8000-000000000001'$$,
  'the author can still update the body');
select lives_ok(
  $$select public.set_item_audience('21c00000-0000-4000-8000-000000000001', 'connections', '{}'::uuid[])$$,
  'the author can still call set_item_audience');
select lives_ok(
  $$select public.set_top8('21b00000-0000-4000-8000-000000000001', array['21c00000-0000-4000-8000-000000000001']::uuid[])$$,
  'the author can still call set_top8');

-- The trigger still maintains the column. It overwrites updated_at on every update, so it is
-- disabled only to plant a past value, then re-enabled before the real update.
set local role postgres;
set constraints all immediate; -- fire deferred triggers so ALTER TABLE is allowed
alter table public.vouches disable trigger vouches_set_updated_at;
update public.vouches set updated_at = timestamptz '2020-01-01 00:00:00+00'
where id = '21c00000-0000-4000-8000-000000000001';
alter table public.vouches enable trigger vouches_set_updated_at;
update public.vouches set body = 'Reliable, kind and very fast.' where id = '21c00000-0000-4000-8000-000000000001';
select ok(
  (select updated_at from public.vouches where id = '21c00000-0000-4000-8000-000000000001')
    > timestamptz '2020-01-01 00:00:00+00',
  'the trigger still moves updated_at on update');

select * from finish();
rollback;
