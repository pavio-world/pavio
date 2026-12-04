-- Chat (stretch): the only way to create a conversation, and Realtime for new messages.
-- A conversation can be started only between accepted connections. Reading and sending stay under
-- the existing Row Level Security policies, which Realtime also applies to each subscriber.
create or replace function public.start_conversation(p_from uuid, p_to uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.acts_as(p_from) then
    raise exception using errcode = 'PT403', message = 'acting.not_allowed';
  end if;
  -- One answer for a missing profile, yourself and a profile you are not connected to.
  if p_from = p_to or not exists (
    select 1 from public.relationships r
    where r.type = 'connection' and r.status = 'accepted'
      and ((r.requester_profile_id = p_from and r.target_profile_id = p_to)
        or (r.requester_profile_id = p_to and r.target_profile_id = p_from))
  ) then
    raise exception using errcode = 'PT403', message = 'chat.not_connected';
  end if;
  -- Two people starting the same chat at the same moment must get one conversation.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(least(p_from, p_to)::text || greatest(p_from, p_to)::text, 0));
  select a.conversation_id into v_id
  from public.conversation_members a
  join public.conversation_members b on b.conversation_id = a.conversation_id
  where a.profile_id = p_from and b.profile_id = p_to
    and (select count(*) from public.conversation_members m
         where m.conversation_id = a.conversation_id) = 2
  limit 1;
  if v_id is not null then
    return v_id;
  end if;
  insert into public.conversations default values returning id into v_id;
  insert into public.conversation_members (conversation_id, profile_id)
  values (v_id, p_from), (v_id, p_to);
  return v_id;
end;
$$;
revoke execute on function public.start_conversation(uuid, uuid) from public;
revoke execute on function public.start_conversation(uuid, uuid) from anon, authenticated;
grant execute on function public.start_conversation(uuid, uuid) to authenticated;

alter publication supabase_realtime add table public.messages;
