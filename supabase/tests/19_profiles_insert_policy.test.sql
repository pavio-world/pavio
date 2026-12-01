-- profiles insert policy: only person rows may be inserted directly (Spec 02, Req 13.12, 19.x, 18.17).
begin;
set local role postgres;
set local search_path = public, extensions;
select plan(9);

insert into auth.users (id, email) values
  ('a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 'pol.one.test@example.invalid'),
  ('b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', 'pol.two.test@example.invalid');
insert into public.profiles (id, type, owner_user_id, handle, display_name) values
  ('a9a9a9a9-0000-4000-8000-000000000001', 'person', 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 'pol_one', 'Pol One');

-- Catalog.
select ok((select with_check like '%person%' and with_check not like '%business%'
           from pg_policies where schemaname = 'public' and tablename = 'profiles'
             and policyname = 'profiles_authenticated_insert'),
  'the profiles insert policy allows person and does not mention business');

-- Login with a person profile: a direct business insert is refused.
select set_config('request.jwt.claims',
  json_build_object('sub', 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok($$ insert into public.profiles (type, handle, display_name)
                    values ('business', 'pol_direct_biz', 'Direct') $$,
  '42501', null, 'a direct business insert is refused');
set local role postgres;
select is((select count(*)::int from public.profiles where handle = 'pol_direct_biz'), 0,
  'no profile with the refused handle exists');

-- The owner cannot turn her person profile into a business: the type column has no update grant,
-- and the guard trigger rejects it for any other writer.
set local role authenticated;
select throws_ok($$ update public.profiles set type = 'business' where handle = 'pol_one' $$,
  '42501', null, 'changing the type of a profile is refused to authenticated');
set local role postgres;
select throws_ok($$ update public.profiles set type = 'business' where handle = 'pol_one' $$,
  'PT422', 'profile.immutable', 'the guard trigger rejects a type change from any other writer');
set local role postgres;
select is((select type::text from public.profiles where handle = 'pol_one'), 'person',
  'the profile is still a person');

-- A login without a person profile can still insert its person profile.
select set_config('request.jwt.claims',
  json_build_object('sub', 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok($$ insert into public.profiles (type, handle, display_name)
                   values ('person', 'pol_two', 'Pol Two') $$,
  'a login without a person profile can insert a person');
set local role postgres;
select is((select owner_user_id from public.profiles where handle = 'pol_two'),
  'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9'::uuid, 'the new person is owned by the login');

-- create_business still works through the function.
select set_config('request.jwt.claims',
  json_build_object('sub', 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok($$ select public.create_business('a9a9a9a9-0000-4000-8000-000000000001', 'pol_biz', 'Pol Biz',
                                                 null, null, null, 'terracotta') $$,
  'create_business still creates a business under the closed policy');

select * from finish();
rollback;
