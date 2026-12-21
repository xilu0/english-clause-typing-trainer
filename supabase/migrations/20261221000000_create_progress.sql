-- A revision changes on every write, including after deletion and recreation.
create table public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  schema_version integer not null default 1 check (schema_version = 1),
  payload jsonb not null check (
    octet_length(payload::text) <= 2097152
    and jsonb_typeof(payload) = 'object'
    and payload ?& array['completed', 'memory', 'history']
    and jsonb_typeof(payload->'completed') = 'object'
    and jsonb_typeof(payload->'memory') = 'object'
    and jsonb_typeof(payload->'history') = 'array'
    and (payload - array['completed', 'memory', 'history']) = '{}'::jsonb
  ),
  updated_at timestamptz not null default now()
);

create function public.mark_progress_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.mark_progress_update() from public, anon, authenticated;
create trigger mark_progress_update before update on public.progress
  for each row execute function public.mark_progress_update();

alter table public.progress enable row level security;
revoke all on public.progress from public, anon, authenticated;
grant select, delete, insert (user_id, payload, schema_version),
  update (payload, schema_version) on public.progress to authenticated;

create policy "Learners manage their own results" on public.progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
