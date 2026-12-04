-- Site review fixes 2 and 9: search_directory browses when the query is empty (people, businesses or
-- everyone, most vouched then newest first, no appearances recorded), and stops fuzzy matching bios
-- so "founder" no longer matches "smallholder". Bio words still match exactly through search_tsv.
-- Same signature and grants as migration 18.
-- Load pg_trgm into the session first, or the function-level pg_trgm setting is refused (see migration 18).
select extensions.word_similarity('pavio', 'pavio');

create or replace function public.search_directory(
  p_query text,
  p_type public.profile_type default null,
  p_city text default null,
  p_limit integer default 20,
  p_offset integer default 0,
  p_searcher uuid default null
)
returns table (
  profile_id uuid,
  type public.profile_type,
  handle text,
  display_name text,
  bio text,
  avatar_path text,
  city text,
  country text,
  what_i_do text[],
  dot_colour public.dot_colour,
  category text,
  search_trust integer,
  rank real
)
language plpgsql
volatile
security definer
set search_path = ''
set pg_trgm.word_similarity_threshold = 0.3
as $$
#variable_conflict use_column
declare
  v_query text;
  v_words text[];
  v_tsq tsquery;
  v_searcher uuid;
  v_page_ids uuid[];
  v_page_ranks real[];
  v_browse boolean;
begin
  v_query := lower(btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g')));
  -- An empty query browses the directory (newest and most vouched first). Browsing records no
  -- appearances. A typed query that is too short still returns nothing (Req 24.10).
  v_browse := v_query = '';
  if not v_browse and length(replace(v_query, ' ', '')) < 2 then
    return;
  end if;
  if p_limit is null or p_offset is null or p_limit not between 1 and 50 or p_offset < 0 then
    raise exception using errcode = 'PT422', message = 'search.bad_page';
  end if;

  v_words := array(
    select w from unnest(string_to_array(v_query, ' ')) as w where length(w) >= 2
  );
  if cardinality(v_words) = 0 then
    v_words := array[replace(v_query, ' ', '')];
  end if;
  -- websearch_to_tsquery never raises on odd input.
  v_tsq := websearch_to_tsquery('simple', array_to_string(v_words, ' or '));
  -- A searcher id the caller does not act as counts as anonymous.
  v_searcher := case when p_searcher is not null and public.acts_as(p_searcher) then p_searcher end;

  -- 1. rank one page into arrays, 2. record appearances for exactly that page, 3. return it
  select array_agg(page.id order by page.ord),
         array_agg(page.final_rank order by page.ord)
    into v_page_ids, v_page_ranks
  from (
    with candidates as (
      select p.*, bd.category, private.search_trust(p.id) as trust
      from public.profiles p
      left join public.business_details bd on bd.profile_id = p.id
      where (p_type is null or p.type = p_type)
        and (p_city is null or lower(p.city) = lower(btrim(p_city)))
        and (
          v_browse
          or exists (
            select 1 from unnest(v_words) as w
            where w operator(extensions.<%) lower(p.display_name)
               or w operator(extensions.<%) p.handle
               or w operator(extensions.<%) p.tags_text
               or w operator(extensions.<%) lower(coalesce(p.city, ''))
               or w operator(extensions.<%) lower(coalesce(bd.category, ''))
          )
          or p.search_tsv @@ v_tsq
        )
    ), scored as (
      select c.*,
             ( (select avg(greatest(
                  1.0 * extensions.word_similarity(w, lower(c.display_name)),
                  0.9 * extensions.word_similarity(w, c.handle),
                  1.0 * extensions.word_similarity(w, coalesce(c.tags_text, '')),
                  0.8 * extensions.word_similarity(w, lower(coalesce(c.category, ''))),
                  0.5 * extensions.word_similarity(w, lower(coalesce(c.city, ''))),
                  0.4 * extensions.word_similarity(w, lower(coalesce(c.bio, '')))))
                from unnest(v_words) as w)
               + ts_rank(c.search_tsv, v_tsq) ) as text_score
      from candidates c
    ), ranked as (
      select s.id, s.handle, s.trust,
             (coalesce(s.text_score, 0) * (1 + 0.15 * ln(1 + s.trust)))::real as final_rank,
             row_number() over (
               order by (coalesce(s.text_score, 0) * (1 + 0.15 * ln(1 + s.trust))) desc, s.trust desc,
                        (case when v_browse then s.created_at end) desc nulls last, s.handle asc
             ) as ord
      from scored s
      order by ord
      limit p_limit offset p_offset
    )
    select r.id, r.handle, r.trust, r.final_rank, r.ord from ranked r
  ) as page;

  if v_page_ids is null then
    return;
  end if;
  if not v_browse then
    perform private.record_search_appearances(v_page_ids, v_searcher);
  end if;

  return query
  select p.id, p.type, p.handle, p.display_name, p.bio, p.avatar_path, p.city, p.country,
         p.what_i_do, p.dot_colour, bd.category, private.search_trust(p.id), o.final_rank
  from unnest(v_page_ids, v_page_ranks) with ordinality as o (id, final_rank, ord)
  join public.profiles p on p.id = o.id
  left join public.business_details bd on bd.profile_id = p.id
  order by o.ord;
end;
$$;
