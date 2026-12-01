create or replace function public.create_business(
  p_acting uuid,
  p_handle text,
  p_display_name text,
  p_category text,
  p_city text,
  p_bio text,
  p_dot_colour public.dot_colour
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer;
begin
  if not public.acts_as(p_acting) then
    raise exception using errcode = 'PT403', message = 'acting.not_allowed';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = p_acting and p.type = 'person'
  ) then
    raise exception using errcode = 'PT403', message = 'business.must_act_as_person';
  end if;
  select count(*) into v_count
  from public.profile_managers m
  join public.profiles b on b.id = m.profile_id and b.type = 'business'
  where m.user_id = auth.uid();
  if v_count >= 10 then
    raise exception using errcode = 'PT422', message = 'business.limit_reached';
  end if;

  insert into public.profiles (type, handle, display_name, bio, city, dot_colour)
  values ('business', p_handle, p_display_name, p_bio, p_city,
          coalesce(p_dot_colour, 'terracotta'::public.dot_colour))
  returning id into v_id;

  insert into public.business_details (profile_id, category)
  values (v_id, p_category);

  return v_id;
end;
$$;

revoke execute on function public.create_business(uuid, text, text, text, text, text, public.dot_colour) from public;
revoke execute on function public.create_business(uuid, text, text, text, text, text, public.dot_colour) from anon, authenticated;
grant execute on function public.create_business(uuid, text, text, text, text, text, public.dot_colour) to authenticated;;
