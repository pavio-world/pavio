-- Privacy review H-1 (Spec 00, task 47.1): an API caller could post an item into any group's
-- audience. The group must belong to the item's owner, or the owner must be a member of it.
-- Trusted callers (seed, tests as postgres) are not checked, as for the other acting checks.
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
    -- build expired stories.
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
    new.expires_at := case when new.content_type = 'story'
                           then new.created_at + interval '24 hours' end;               -- 11.10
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
      -- The API cannot back-date an item or extend a story.
      new.created_at := old.created_at;
      new.expires_at := old.expires_at;
    elsif new.content_type = 'story' then
      new.expires_at := new.created_at + interval '24 hours';     -- a seed re-run refreshes stories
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
