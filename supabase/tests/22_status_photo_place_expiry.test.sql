-- Spec 06 Expiry_Migration (Requirement 7, 18.2): a status (the Update) may carry a photo, a place
-- and an expiry. Covers the constraint swap, private.status_expires_at, the trigger, the details
-- check, the status storage kind and visibility of an expired Update. Everything rolls back.
begin;
set local role postgres; select set_config('request.jwt.claims', '', true);
set local search_path = public, extensions;
select plan(43);
-- Una (p1) owns the page; Vic (p2) is her accepted connection; Wes (p3) is a stranger.
insert into auth.users (id, email) values
  ('22222222-0000-4000-8000-000000000001', 'una.sx@example.invalid'),
  ('22222222-0000-4000-8000-000000000002', 'vic.sx@example.invalid'),
  ('22222222-0000-4000-8000-000000000003', 'wes.sx@example.invalid');
insert into public.profiles (id, type, owner_user_id, handle, display_name) values
  ('22b00000-0000-4000-8000-000000000001', 'person', '22222222-0000-4000-8000-000000000001', 'una_sx', 'Una'),
  ('22b00000-0000-4000-8000-000000000002', 'person', '22222222-0000-4000-8000-000000000002', 'vic_sx', 'Vic'),
  ('22b00000-0000-4000-8000-000000000003', 'person', '22222222-0000-4000-8000-000000000003', 'wes_sx', 'Wes');
insert into public.relationships (requester_profile_id, target_profile_id, type) values
  ('22b00000-0000-4000-8000-000000000001', '22b00000-0000-4000-8000-000000000002', 'connection');
update public.relationships set status = 'accepted' where type = 'connection';
create temp table n0 as select count(*) as c from public.notifications;
grant select on n0 to public;

-- ---------------------------------------------------------------------------------------------
-- Each preset gets its exact interval (trusted caller, fixed created_at).
-- ---------------------------------------------------------------------------------------------
insert into public.content_items (owner_profile_id, content_type, audience, details, created_at) values
  ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
   '{"text": "a", "expires_in": "24h"}', '2026-01-01 12:00:00+00');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '2026-01-02 12:00:00+00'::timestamptz, 'expires_in 24h expires after 24 hours');
insert into public.content_items (owner_profile_id, content_type, audience, details, created_at) values
  ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
   '{"text": "a", "expires_in": "3d"}', '2026-01-01 12:00:00+00');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '2026-01-04 12:00:00+00'::timestamptz, 'expires_in 3d expires after 3 days');
insert into public.content_items (owner_profile_id, content_type, audience, details, created_at) values
  ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
   '{"text": "a", "expires_in": "1w"}', '2026-01-01 12:00:00+00');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '2026-01-08 12:00:00+00'::timestamptz, 'expires_in 1w expires after 7 days');
insert into public.content_items (owner_profile_id, content_type, audience, details, created_at) values
  ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
   '{"text": "a", "expires_in": "2w"}', '2026-01-01 12:00:00+00');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '2026-01-15 12:00:00+00'::timestamptz, 'expires_in 2w expires after 14 days');
insert into public.content_items (owner_profile_id, content_type, audience, details, created_at) values
  ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a"}', '2026-01-01 12:00:00+00');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  null::timestamptz, 'a status without expires_in has no expiry');

-- Values outside the preset set are refused by the details check (23514).
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "expires_in": "30d"}') $$,
  '23514', null, 'expires_in 30d is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "expires_in": "0h"}') $$,
  '23514', null, 'expires_in 0h is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "expires_in": 24}') $$,
  '23514', null, 'a numeric expires_in is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "expires_in": "null"}') $$,
  '23514', null, 'the string "null" as expires_in is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "expires_in": null}') $$,
  '23514', null, 'a JSON null expires_in is refused');

-- A story is still exactly 24 hours.
insert into public.content_items (owner_profile_id, content_type, audience, details, created_at) values
  ('22b00000-0000-4000-8000-000000000001', 'story', 'public', '{"text": "s"}', '2026-01-01 12:00:00+00');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'story'),
  '2026-01-02 12:00:00+00'::timestamptz, 'a story still expires after exactly 24 hours');

-- ---------------------------------------------------------------------------------------------
-- API caller (Una): expiry comes from expires_in only, and cannot be written or extended.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.content_items (owner_profile_id, content_type, audience, details) values
  ('22b00000-0000-4000-8000-000000000001', 'status', 'connections', '{"text": "api", "expires_in": "3d"}');
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  now() + interval '3 days', 'an API insert gets created_at plus the preset');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details, expires_at)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'connections', '{"text": "x"}', now() + interval '30 days') $$,
  '42501', null, 'an API insert cannot write expires_at');
update public.content_items set details = '{"text": "api", "expires_in": "2w"}'
  where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status';
select is((select expires_at from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  now() + interval '3 days', 'an API update keeps the old expiry');
select throws_ok($$ update public.content_items set expires_at = now() + interval '30 days'
  where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status' $$,
  '42501', null, 'an API update cannot write expires_at');
set local role postgres; select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------------------------------
-- image_path on a status: own status folder only.
-- ---------------------------------------------------------------------------------------------
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
          '{"text": "a", "image_path": "22b00000-0000-4000-8000-000000000001/gallery/a.webp"}') $$,
  '23514', null, 'a status image_path in the gallery folder is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
          '{"text": "a", "image_path": "22b00000-0000-4000-8000-000000000002/status/a.webp"}') $$,
  '23514', null, 'a status image_path in another profile folder is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
          '{"text": "a", "image_path": "22b00000-0000-4000-8000-000000000001/status/"}') $$,
  '23514', null, 'a status image_path with an empty file part is refused');
select lives_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
          '{"text": "a", "image_path": "22b00000-0000-4000-8000-000000000001/status/a.webp"}') $$,
  'a status image_path in its own status folder is accepted');

-- place: 1 to 80 characters, a string.
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "place": ""}') $$,
  '23514', null, 'an empty place is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
          jsonb_build_object('text', 'a', 'place', repeat('p', 81))) $$,
  '23514', null, 'a place of 81 characters is refused');
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "a", "place": 5}') $$,
  '23514', null, 'a non string place is refused');
select lives_ok($$ insert into public.content_items (owner_profile_id, content_type, audience, details)
  values ('22b00000-0000-4000-8000-000000000001', 'status', 'public',
          jsonb_build_object('text', 'a', 'place', repeat('p', 80))) $$,
  'a place of 80 characters is accepted');

-- Writing still refuses image_path.
select throws_ok($$ insert into public.content_items (owner_profile_id, content_type, details)
  values ('22b00000-0000-4000-8000-000000000001', 'writing',
          '{"title": "t", "body": "b", "image_path": "22b00000-0000-4000-8000-000000000001/status/a.webp"}') $$,
  '23514', null, 'image_path on writing is still refused');

-- Only story and status may hold expires_at (constraint, reached by a trusted update).
insert into public.content_items (id, owner_profile_id, content_type, audience, details) values
  ('22d00000-0000-4000-8000-000000000001', '22b00000-0000-4000-8000-000000000001', 'gallery', 'public',
   '{"image_path": "22b00000-0000-4000-8000-000000000001/gallery/g.webp"}');
select throws_ok($$ update public.content_items set expires_at = now() + interval '1 day'
  where id = '22d00000-0000-4000-8000-000000000001' $$,
  '23514', null, 'a gallery item cannot hold expires_at');

-- ---------------------------------------------------------------------------------------------
-- Visibility: a public status with a photo, live and then expired.
-- ---------------------------------------------------------------------------------------------
update public.content_items
  set audience = 'public', created_at = now(),
      details = '{"text": "live", "expires_in": "24h", "image_path": "22b00000-0000-4000-8000-000000000001/status/ph.webp"}'
  where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status';
insert into storage.objects (bucket_id, name) values
  ('private-media', '22b00000-0000-4000-8000-000000000001/status/ph.webp');
select ok(public.can_view((select id from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '22b00000-0000-4000-8000-000000000002'), 'a live public status is visible to a connection');
select ok(public.can_view((select id from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '22b00000-0000-4000-8000-000000000003'), 'a live public status is visible to a stranger');

-- Storage while live and restricted to connections.
update public.content_items set audience = 'connections'
  where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status';
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  1, 'a connection can read a live status photo');
-- (switching users stays within authenticated)
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  0, 'a stranger cannot read a status photo restricted to connections');
set local role postgres; select set_config('request.jwt.claims', '', true);
update public.content_items set audience = 'public'
  where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status';
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  1, 'anon can read a live public status photo');
set local role postgres; select set_config('request.jwt.claims', '', true);

-- Expire it (trusted back date).
update public.content_items set created_at = now() - interval '2 days'
  where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status';
select ok(public.can_view((select id from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '22b00000-0000-4000-8000-000000000001'), 'an expired status is still visible to its owner');
select ok(not public.can_view((select id from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '22b00000-0000-4000-8000-000000000002'), 'an expired status is not visible to a connection');
select ok(not public.can_view((select id from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001' and content_type = 'status'),
  '22b00000-0000-4000-8000-000000000003'), 'an expired public status is not visible to a stranger');
select is((select count(*)::int from private.page_items('22b00000-0000-4000-8000-000000000001', '22b00000-0000-4000-8000-000000000001') where content_type = 'status'),
  1, 'page_items returns the expired status to its owner');
select is((select count(*)::int from private.page_items('22b00000-0000-4000-8000-000000000001', '22b00000-0000-4000-8000-000000000002') where content_type = 'status'),
  0, 'page_items does not return the expired status to a connection');
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*)::int from public.view_as('22b00000-0000-4000-8000-000000000001', '22b00000-0000-4000-8000-000000000002') where content_type = 'status'),
  0, 'view_as does not show the expired status as a connection');

-- Storage after expiry.
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  1, 'the owner can still read an expired status photo');
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  0, 'a connection cannot read an expired status photo');
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  0, 'a stranger cannot read an expired status photo');
set local role postgres; select set_config('request.jwt.claims', '', true);
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select is((select count(*)::int from storage.objects where bucket_id = 'private-media' and name = '22b00000-0000-4000-8000-000000000001/status/ph.webp'),
  0, 'anon cannot read an expired public status photo');

-- Upload kinds.
set local role postgres; select set_config('request.jwt.claims', '', true);
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select lives_ok($$ insert into storage.objects (bucket_id, name)
  values ('private-media', '22b00000-0000-4000-8000-000000000001/status/new.webp') $$,
  'a status photo can be uploaded to private-media');
select throws_ok($$ insert into storage.objects (bucket_id, name)
  values ('public-media', '22b00000-0000-4000-8000-000000000001/status/new2.webp') $$,
  '42501', null, 'a status photo cannot be uploaded to public-media');
set local role postgres; select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------------------------------
-- No notification for creating, replacing or deleting a status, gallery or writing item.
-- ---------------------------------------------------------------------------------------------
insert into public.content_items (owner_profile_id, content_type, audience, details) values
  ('22b00000-0000-4000-8000-000000000001', 'writing', 'public', '{"title": "t", "body": "b"}'),
  ('22b00000-0000-4000-8000-000000000001', 'gallery', 'public',
   '{"image_path": "22b00000-0000-4000-8000-000000000001/gallery/n.webp"}'),
  ('22b00000-0000-4000-8000-000000000001', 'status', 'public', '{"text": "replaced", "expires_in": "1w"}');
delete from public.content_items where owner_profile_id = '22b00000-0000-4000-8000-000000000001'
  and content_type in ('status', 'gallery', 'writing');
select is((select count(*) from public.notifications), (select c from n0),
  'creating, replacing and deleting content adds no notification');

select * from finish();
rollback;
