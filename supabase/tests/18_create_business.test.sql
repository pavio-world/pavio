-- public.create_business (Spec 02, Req 13.1 to 13.10, 13.13 to 13.23, 18.7, 19.14).
-- Fixtures are inserted as postgres with no claims, as in 04_business_managers.test.sql.
begin;
set local role postgres;
set local search_path = public, extensions;
select plan(46);

-- Row counts of the four tables a business touches, read as postgres (authenticated cannot read every row).
create temp table snap (k int primary key, v text);
create function pg_temp.counts() returns text language sql as $$
  select (select count(*) from public.profiles) || ',' || (select count(*) from public.business_details)
    || ',' || (select count(*) from public.profile_managers) || ',' || (select count(*) from public.circles)
$$;

insert into auth.users (id, email) values
  ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', 'ann.cb@example.invalid'),
  ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'bob.cb@example.invalid'),
  ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'lim.cb@example.invalid');
insert into public.profiles (id, type, owner_user_id, handle, display_name) values
  ('a1a1a1a1-0000-4000-8000-000000000001', 'person', 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', 'ann_cb', 'Ann'),
  ('b2b2b2b2-0000-4000-8000-000000000001', 'person', 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'bob_cb', 'Bob'),
  ('c3c3c3c3-0000-4000-8000-000000000001', 'person', 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'lim_cb', 'Lim');
-- bob_shop belongs to Bob; Ann only manages it.
insert into public.profiles (id, type, handle, display_name) values
  ('b2b2b2b2-0000-4000-8000-0000000000b0', 'business', 'bob_shop_cb', 'Bob Shop');
insert into public.profile_managers (profile_id, user_id, role) values
  ('b2b2b2b2-0000-4000-8000-0000000000b0', 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'owner'),
  ('b2b2b2b2-0000-4000-8000-0000000000b0', 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', 'manager');
-- Lim controls 9 businesses: 8 as owner and one (owned by Bob) as manager.
insert into public.profiles (id, type, handle, display_name)
select ('c3c3c3c3-0000-4000-8000-00000000b0' || lpad(g::text, 2, '0'))::uuid, 'business', 'lim_b' || g, 'Lim ' || g
from generate_series(1, 9) g;
insert into public.profile_managers (profile_id, user_id, role)
select ('c3c3c3c3-0000-4000-8000-00000000b0' || lpad(g::text, 2, '0'))::uuid,
       'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', case when g = 9 then 'manager' else 'owner' end::public.manager_role
from generate_series(1, 9) g;
insert into public.profile_managers (profile_id, user_id, role) values
  ('c3c3c3c3-0000-4000-8000-00000000b009', 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'owner');

-- ---------------------------------------------------------------------------------------------
-- Structure.
-- ---------------------------------------------------------------------------------------------
select ok((select prosecdef from pg_catalog.pg_proc
           where oid = 'public.create_business(uuid,text,text,text,text,text,public.dot_colour)'::regprocedure),
  'create_business is security definer');
select ok(exists (select 1 from pg_catalog.unnest((select proconfig from pg_catalog.pg_proc
           where oid = 'public.create_business(uuid,text,text,text,text,text,public.dot_colour)'::regprocedure)) c
           where c in ('search_path=""', 'search_path=')),
  'create_business has an empty search_path');
select is((select prorettype::regtype::text from pg_catalog.pg_proc
           where oid = 'public.create_business(uuid,text,text,text,text,text,public.dot_colour)'::regprocedure),
  'uuid', 'create_business returns uuid');
select ok(not has_function_privilege('public',
  'public.create_business(uuid,text,text,text,text,text,public.dot_colour)', 'execute'),
  'public cannot execute create_business');
select ok(not has_function_privilege('anon',
  'public.create_business(uuid,text,text,text,text,text,public.dot_colour)', 'execute'),
  'anon cannot execute create_business');
select ok(has_function_privilege('authenticated',
  'public.create_business(uuid,text,text,text,text,text,public.dot_colour)', 'execute'),
  'authenticated can execute create_business');

-- ---------------------------------------------------------------------------------------------
-- Success, signed in as Ann.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok($$ select set_config('t.biz', public.create_business('a1a1a1a1-0000-4000-8000-000000000001',
    'ann_cafe_cb', 'Ann Cafe', 'cafe', 'Nairobi', 'Coffee', 'terracotta')::text, true) $$,
  'Ann can create a business acting as her person profile');
select is((select m.role from public.my_profiles() m where m.handle = 'ann_cafe_cb'), 'owner',
  'my_profiles lists the new business with role owner');
select ok(public.is_profile_owner(current_setting('t.biz')::uuid), 'is_profile_owner is true for Ann');
set local role postgres;
select is((select type::text from public.profiles where handle = 'ann_cafe_cb'), 'business',
  'the profile is of type business');
select ok((select owner_user_id is null from public.profiles where handle = 'ann_cafe_cb'),
  'the business has no owner_user_id');
select is((select id::text from public.profiles where handle = 'ann_cafe_cb'), current_setting('t.biz'),
  'the function returns the new profile id');
select is((select count(*)::int from public.profile_managers
           where profile_id = current_setting('t.biz')::uuid
             and user_id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' and role = 'owner'), 1,
  'exactly one owner row for Ann');
select is((select count(*)::int from public.profile_managers where profile_id = current_setting('t.biz')::uuid), 1,
  'no other manager row exists');
select is((select category from public.business_details where profile_id = current_setting('t.biz')::uuid), 'cafe',
  'the business_details row holds the category');
select is((select count(*)::int from public.business_details where profile_id = current_setting('t.biz')::uuid), 1,
  'exactly one business_details row');
select is((select count(*)::int from public.circles
           where owner_profile_id = current_setting('t.biz')::uuid and is_all_followers), 1,
  'exactly one all followers circle');

-- ---------------------------------------------------------------------------------------------
-- A business can never create a business.
-- ---------------------------------------------------------------------------------------------
insert into snap select 1, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business(current_setting('t.biz')::uuid, 'x_self_cb', 'X', null, null, null, 'terracotta') $$,
  'PT403', 'business.must_act_as_person', 'a business acting as itself is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 1), 'counts unchanged after acting as itself');
insert into snap select 2, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('b2b2b2b2-0000-4000-8000-0000000000b0', 'x_mgd_cb', 'X', null, null, null, 'terracotta') $$,
  'PT403', 'business.must_act_as_person', 'a managed business as acting profile is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 2), 'counts unchanged after acting as a managed business');

-- ---------------------------------------------------------------------------------------------
-- Acting profile not controlled by the caller.
-- ---------------------------------------------------------------------------------------------
insert into snap select 3, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('b2b2b2b2-0000-4000-8000-000000000001', 'x_oth_cb', 'X', null, null, null, 'terracotta') $$,
  'PT403', 'acting.not_allowed', 'another login''s person profile is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 3), 'counts unchanged after another login''s profile');
insert into snap select 4, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business(gen_random_uuid(), 'x_rnd_cb', 'X', null, null, null, 'terracotta') $$,
  'PT403', 'acting.not_allowed', 'a random acting id is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 4), 'counts unchanged after a random acting id');
insert into snap select 5, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business(null, 'x_nul_cb', 'X', null, null, null, 'terracotta') $$,
  'PT403', 'acting.not_allowed', 'a null acting id is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 5), 'counts unchanged after a null acting id');

-- ---------------------------------------------------------------------------------------------
-- Atomic failure: each failing call leaves every count unchanged.
-- ---------------------------------------------------------------------------------------------
insert into snap select 11, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'f_cat_cb', 'F', repeat('c', 81), null, null, 'terracotta') $$,
  '23514', null, 'a category of 81 characters is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 11), 'counts unchanged after a long category');

insert into snap select 12, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'f_name_cb', repeat('n', 81), null, null, null, 'terracotta') $$,
  '23514', null, 'a display name of 81 characters is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 12), 'counts unchanged after a long display name');

insert into snap select 13, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'f_bio_cb', 'F', null, null, repeat('b', 1001), 'terracotta') $$,
  '23514', null, 'a bio of 1001 characters is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 13), 'counts unchanged after a long bio');

insert into snap select 14, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'f_city_cb', 'F', null, repeat('c', 81), null, 'terracotta') $$,
  '23514', null, 'a city of 81 characters is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 14), 'counts unchanged after a long city');

insert into snap select 15, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'connections', 'F', null, null, null, 'terracotta') $$,
  'PT422', 'profile.handle_reserved', 'a reserved handle is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 15), 'counts unchanged after a reserved handle');

insert into snap select 16, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'ann_cb', 'F', null, null, null, 'terracotta') $$,
  '23505', null, 'a duplicate handle is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 16), 'counts unchanged after a duplicate handle');

insert into snap select 17, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'bad handle', 'F', null, null, null, 'terracotta') $$,
  '23514', null, 'a handle with a bad format is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 17), 'counts unchanged after a bad handle format');

-- ---------------------------------------------------------------------------------------------
-- Anon cannot call it.
-- ---------------------------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.create_business('a1a1a1a1-0000-4000-8000-000000000001', 'anon_cb', 'F', null, null, null, 'terracotta') $$,
  '42501', null, 'anon cannot call create_business');
set local role postgres;

-- ---------------------------------------------------------------------------------------------
-- Business_Limit: Lim controls 9 (one as manager), so the 10th works and the 11th is refused.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok($$ select public.create_business('c3c3c3c3-0000-4000-8000-000000000001', 'lim_b10', 'Lim 10', null, null, null, 'terracotta') $$,
  'the 10th business can be created');
set local role postgres;
select is((select count(*)::int from public.profile_managers m join public.profiles b on b.id = m.profile_id
           where m.user_id = 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3' and b.type = 'business'), 10,
  'Lim now controls 10 businesses');
insert into snap select 21, pg_temp.counts();
set local role authenticated;
select throws_ok($$ select public.create_business('c3c3c3c3-0000-4000-8000-000000000001', 'lim_b11', 'Lim 11', null, null, null, 'terracotta') $$,
  'PT422', 'business.limit_reached', 'the 11th business is refused');
set local role postgres;
select is(pg_temp.counts(), (select v from snap where k = 21), 'counts unchanged after the refused 11th business');

select * from finish();
rollback;
