-- Run only in the dedicated uemura-instagram-support project.
-- This schema stores the 30-theme production checklist only.
begin;

create table if not exists public.post_creation_status (
  user_id uuid not null,
  theme_id text not null check (theme_id ~ '^(0[1-9]|[12][0-9]|30)$'),
  textbook_done boolean not null default false,
  acupoint_done boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, theme_id)
);

alter table public.post_creation_status enable row level security;
alter table public.post_creation_status force row level security;
drop policy if exists "owner reads own post status" on public.post_creation_status;
create policy "owner reads own post status"
  on public.post_creation_status for select to authenticated
  using (
    user_id = auth.uid()
    and auth.uid() = 'ddf22f8c-da05-4df1-9cf4-dba01a788d85'::uuid
  );
drop policy if exists "owner inserts own post status" on public.post_creation_status;
create policy "owner inserts own post status"
  on public.post_creation_status for insert to authenticated
  with check (
    user_id = auth.uid()
    and auth.uid() = 'ddf22f8c-da05-4df1-9cf4-dba01a788d85'::uuid
  );
drop policy if exists "owner updates own post status" on public.post_creation_status;
create policy "owner updates own post status"
  on public.post_creation_status for update to authenticated
  using (
    user_id = auth.uid()
    and auth.uid() = 'ddf22f8c-da05-4df1-9cf4-dba01a788d85'::uuid
  )
  with check (
    user_id = auth.uid()
    and auth.uid() = 'ddf22f8c-da05-4df1-9cf4-dba01a788d85'::uuid
  );

revoke all on table public.post_creation_status from public, anon, authenticated;
grant select on table public.post_creation_status to authenticated;

create or replace function public.merge_local_post_status(p_status jsonb)
returns setof public.post_creation_status
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  item record;
  item_count integer;
  owner_id uuid := 'ddf22f8c-da05-4df1-9cf4-dba01a788d85'::uuid;
  saved public.post_creation_status;
begin
  if auth.uid() is distinct from owner_id then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if jsonb_typeof(p_status) is distinct from 'object' then
    raise exception 'invalid migration payload' using errcode = '22023';
  end if;
  select count(*) into item_count from jsonb_object_keys(p_status);
  if item_count > 30 then
    raise exception 'invalid migration payload' using errcode = '22023';
  end if;
  for item in select key, value from jsonb_each(p_status) loop
    if item.key !~ '^(0[1-9]|[12][0-9]|30)$'
      or jsonb_typeof(item.value) <> 'object'
      or coalesce(item.value->>'textbook_done','false') not in ('true','false')
      or coalesce(item.value->>'acupoint_done','false') not in ('true','false') then
      raise exception 'invalid migration row' using errcode = '22023';
    end if;
    insert into public.post_creation_status as current_status(user_id, theme_id, textbook_done, acupoint_done)
      values (owner_id, item.key, coalesce((item.value->>'textbook_done')::boolean,false), coalesce((item.value->>'acupoint_done')::boolean,false))
    on conflict on constraint post_creation_status_pkey do update set
      textbook_done = current_status.textbook_done or excluded.textbook_done,
      acupoint_done = current_status.acupoint_done or excluded.acupoint_done,
      updated_at = clock_timestamp()
    returning * into saved;
  end loop;
  return query select status.* from public.post_creation_status as status where status.user_id = owner_id order by status.theme_id;
end;
$$;

create or replace function public.set_post_creation_status(
  p_theme_id text,
  p_status_kind text,
  p_is_done boolean,
  p_expected_updated_at timestamptz
)
returns table (
  theme_id text,
  textbook_done boolean,
  acupoint_done boolean,
  updated_at timestamptz,
  applied boolean
)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  owner_id uuid := 'ddf22f8c-da05-4df1-9cf4-dba01a788d85'::uuid;
  saved public.post_creation_status;
begin
  if auth.uid() is distinct from owner_id then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_theme_id !~ '^(0[1-9]|[12][0-9]|30)$' or p_status_kind not in ('textbook','acupoint') then
    raise exception 'invalid status key' using errcode = '22023';
  end if;

  if p_expected_updated_at is null then
    insert into public.post_creation_status(user_id, theme_id, textbook_done, acupoint_done)
      values (owner_id, p_theme_id,
        case when p_status_kind = 'textbook' then p_is_done else false end,
        case when p_status_kind = 'acupoint' then p_is_done else false end)
    on conflict on constraint post_creation_status_pkey do nothing
    returning * into saved;
    if found then
      return query select saved.theme_id, saved.textbook_done, saved.acupoint_done, saved.updated_at, true;
      return;
    end if;
  else
    update public.post_creation_status as status set
      textbook_done = case when p_status_kind = 'textbook' then p_is_done else status.textbook_done end,
      acupoint_done = case when p_status_kind = 'acupoint' then p_is_done else status.acupoint_done end,
      updated_at = clock_timestamp()
    where status.user_id = owner_id and status.theme_id = p_theme_id
      and status.updated_at = p_expected_updated_at
    returning * into saved;
    if found then
      return query select saved.theme_id, saved.textbook_done, saved.acupoint_done, saved.updated_at, true;
      return;
    end if;
  end if;

  return query select status.theme_id, status.textbook_done, status.acupoint_done, status.updated_at, false
    from public.post_creation_status as status
    where status.user_id = owner_id and status.theme_id = p_theme_id;
end;
$$;

revoke all on function public.merge_local_post_status(jsonb) from public, anon;
revoke all on function public.set_post_creation_status(text, text, boolean, timestamptz) from public, anon;
grant execute on function public.merge_local_post_status(jsonb) to authenticated;
grant execute on function public.set_post_creation_status(text, text, boolean, timestamptz) to authenticated;
commit;
