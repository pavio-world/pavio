-- Spec 06 Expiry_Migration (Requirement 7): a status (the Update) may carry a photo, a place and
-- an expiry. This REVERSES Spec 00 Requirement 11.14 ("no automatic expiry") for status only.
-- Stories keep their fixed 24 hours; every other type still cannot hold expires_at.
-- The duration comes in as details.expires_in, one of '24h', '3d', '1w', '2w'; absent means none.
-- The API cannot set or extend expires_at (no column grant; an API update keeps the old value).
-- image_path stays refused on writing. Nothing here is granted to anon or authenticated.

-- 1. Constraint.
alter table public.content_items drop constraint content_items_story_expiry;
alter table public.content_items add constraint content_items_expiry_by_type check (
  case content_type
    when 'story' then expires_at is not null
    when 'status' then true
    else expires_at is null
  end);
-- 2. Expiry of a status from its details. Closed preset set, so 14 days is the largest value.
create or replace function private.status_expires_at(p_created_at timestamptz, p_details jsonb)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case p_details ->> 'expires_in'
    when '24h' then p_created_at + interval '24 hours'
    when '3d' then p_created_at + interval '3 days'
    when '1w' then p_created_at + interval '7 days'
    when '2w' then p_created_at + interval '14 days'
  end;
$$;
revoke execute on function private.status_expires_at(timestamptz, jsonb) from public;
revoke execute on function private.status_expires_at(timestamptz, jsonb) from anon, authenticated;
-- 3. Trigger: same as 20261130164336, with expiry by type.
create or replace function private.content_items_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.audience is null then
      new.audience := case when new.content_type = 'writing' then 'public' else 'connections' end; -- 11.4, 11.6
    end if;
    -- API callers always get the server time; trusted callers (seed, tests) may back-date to
    -- build expired stories and statuses.
    if private.is_api_caller() then
      new.created_at := pg_catalog.now();
      if new.group_id is not null and not exists (
        select 1 from public.groups g
        where g.id = new.group_id
          and (g.owner_profile_id = new.owner_profile_id
               or exists (select 1 from public.group_members gm
                          where gm.group_id = g.id and gm.profile_id = new.owner_profile_id))
      ) then
        raise exception using errcode = 'PT403', message = 'content.group_not_member';
      end if;
    end if;
    new.expires_at := case new.content_type
      when 'story' then new.created_at + interval '24 hours'                             -- 11.10
      when 'status' then private.status_expires_at(new.created_at, new.details)          -- Spec 06 7
    end;
    if new.content_type = 'status' then                                                 -- 11.13
      -- Only the other status rows, so an upsert of this same row survives.
      delete from public.content_items ci
      where ci.owner_profile_id = new.owner_profile_id
        and ci.content_type = 'status'
        and ci.id <> new.id;
    end if;
  else
    if new.owner_profile_id <> old.owner_profile_id or new.content_type <> old.content_type then
      raise exception using errcode = 'PT422', message = 'content.immutable';
    end if;
    if private.is_api_caller() then
      -- The API cannot back-date an item or extend a story or an Update.
      new.created_at := old.created_at;
      new.expires_at := old.expires_at;
    elsif new.content_type = 'story' then
      new.expires_at := new.created_at + interval '24 hours';     -- a seed re-run refreshes stories
    elsif new.content_type = 'status' then
      new.expires_at := private.status_expires_at(new.created_at, new.details);
    end if;
  end if;
  if new.parent_id is not null then
    if (select ci.owner_profile_id from public.content_items ci where ci.id = new.parent_id)
       <> new.owner_profile_id then
      raise exception using errcode = 'PT422', message = 'content.parent_owner';            -- 11.11
    end if;
    -- A parent chain may never loop back to this item, so can_view's parent recursion ends.
    if new.parent_id = new.id or exists (
      with recursive chain(item_id) as (
        select ci.parent_id from public.content_items ci where ci.id = new.parent_id
        union
        select ci.parent_id from public.content_items ci join chain on ci.id = chain.item_id
      )
      select 1 from chain where chain.item_id = new.id
    ) then
      raise exception using errcode = 'PT422', message = 'content.parent_cycle';
    end if;
  end if;
  return new;
end;
$$;
-- 4. Details validation: status may carry image_path (kind status), place, expires_in.
create or replace function private.content_details_valid(p_type public.content_type, p_details jsonb)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(
    pg_catalog.jsonb_typeof(p_details) = 'object'
    and case p_type
      when 'writing' then
            p_details -> 'image_path' is null
        and pg_catalog.jsonb_typeof(p_details -> 'title') = 'string'
        and pg_catalog.char_length(p_details ->> 'title') between 1 and 200
        and pg_catalog.jsonb_typeof(p_details -> 'body') = 'string'
        and pg_catalog.char_length(p_details ->> 'body') between 1 and 50000
        and (p_details -> 'cover_image_path' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'cover_image_path') = 'string'
                 and pg_catalog.split_part(p_details ->> 'cover_image_path', '/', 2) = 'writing'))
      when 'gallery' then
            pg_catalog.jsonb_typeof(p_details -> 'image_path') = 'string'
        and pg_catalog.array_length(pg_catalog.string_to_array(p_details ->> 'image_path', '/'), 1) = 3
        and pg_catalog.split_part(p_details ->> 'image_path', '/', 2) = 'gallery'
        and pg_catalog.split_part(p_details ->> 'image_path', '/', 3) <> ''
        and (p_details -> 'caption' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'caption') = 'string'
                 and pg_catalog.char_length(p_details ->> 'caption') <= 500))
      when 'status' then
            pg_catalog.jsonb_typeof(p_details -> 'text') = 'string'
        and pg_catalog.char_length(p_details ->> 'text') between 1 and 100
        and (p_details -> 'emoji' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'emoji') = 'string'
                 and pg_catalog.char_length(p_details ->> 'emoji') <= 8))
        and (p_details -> 'image_path' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'image_path') = 'string'
                 and pg_catalog.array_length(pg_catalog.string_to_array(p_details ->> 'image_path', '/'), 1) = 3
                 and pg_catalog.split_part(p_details ->> 'image_path', '/', 2) = 'status'
                 and pg_catalog.split_part(p_details ->> 'image_path', '/', 3) <> ''))
        and (p_details -> 'place' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'place') = 'string'
                 and pg_catalog.char_length(p_details ->> 'place') between 1 and 80))
        and (p_details -> 'expires_in' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'expires_in') = 'string'
                 and p_details ->> 'expires_in' in ('24h', '3d', '1w', '2w')))
      when 'story' then
            (p_details -> 'image_path' is not null or p_details -> 'text' is not null)
        and (p_details -> 'image_path' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'image_path') = 'string'
                 and pg_catalog.array_length(pg_catalog.string_to_array(p_details ->> 'image_path', '/'), 1) = 3
                 and pg_catalog.split_part(p_details ->> 'image_path', '/', 2) = 'story'
                 and pg_catalog.split_part(p_details ->> 'image_path', '/', 3) <> ''))
        and (p_details -> 'text' is null
             or (pg_catalog.jsonb_typeof(p_details -> 'text') = 'string'
                 and pg_catalog.char_length(p_details ->> 'text') between 1 and 280))
        and (p_details -> 'background' is null
             or pg_catalog.jsonb_typeof(p_details -> 'background') = 'string')
      -- A type added later may not reference media until it gets its own branch (fails closed).
      else p_details -> 'image_path' is null
    end,
    false);
$$;
revoke execute on function private.content_details_valid(public.content_type, jsonb) from public;
grant execute on function private.content_details_valid(public.content_type, jsonb) to anon, authenticated;
-- 5. Storage: status photos live in private-media. The select policies match image_path for any
-- kind, so no policy changes.
create or replace function private.media_kind_allowed(p_bucket text, p_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    array_length(string_to_array(p_name, '/'), 1) = 3
    and case p_bucket
          when 'public-media' then split_part(p_name, '/', 2) in ('avatar', 'cover', 'writing')
          when 'private-media' then split_part(p_name, '/', 2) in ('gallery', 'story', 'status')
          else false
        end,
    false);
$$;
revoke execute on function private.media_kind_allowed(text, text) from public;
revoke execute on function private.media_kind_allowed(text, text) from anon, authenticated;
grant execute on function private.media_kind_allowed(text, text) to authenticated;
