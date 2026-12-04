-- public.mutual_connections: the profiles that are accepted connections of BOTH the profile being
-- acted as and another profile. Signed in only, and only for a profile the login acts as.
-- It reads only accepted connections, never circles, follows, pending or declined rows, and every
-- profile it returns is already a connection of the caller.
create or replace function public.mutual_connections(p_viewer uuid, p_other uuid)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.acts_as(p_viewer) then
    raise exception using errcode = 'PT403', message = 'acting.not_allowed';
  end if;
  if p_viewer = p_other then
    return;
  end if;
  return query
    with linked as (
      select r.requester_profile_id as a, r.target_profile_id as b
      from public.relationships r
      where r.type = 'connection' and r.status = 'accepted'
        and (r.requester_profile_id in (p_viewer, p_other) or r.target_profile_id in (p_viewer, p_other))
    ),
    pairs as (
      select a as me, b as them from linked
      union
      select b, a from linked
    )
    select v.them
    from pairs v
    join pairs o on o.them = v.them
    where v.me = p_viewer and o.me = p_other
      and v.them not in (p_viewer, p_other);
end;
$$;
revoke execute on function public.mutual_connections(uuid, uuid) from public;
revoke execute on function public.mutual_connections(uuid, uuid) from anon, authenticated;
grant execute on function public.mutual_connections(uuid, uuid) to authenticated;
