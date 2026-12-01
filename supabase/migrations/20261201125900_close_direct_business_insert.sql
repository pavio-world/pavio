alter policy profiles_authenticated_insert on public.profiles
  with check ((select auth.uid()) is not null and type = 'person');;
