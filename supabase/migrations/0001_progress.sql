begin;
create table public.progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code text not null check (code = 'name' or code ~ '^(OPEN|[A-Z]{3}[0-9]{3}[A-Z]?)$'),
  value text not null,
  primary key(user_id, code),
  constraint valid_progress check (
    (code = 'name' and char_length(value) <= 80)
    or (code <> 'name' and value in ('', 'done', 'active'))
  )
);
alter table public.progress enable row level security;
revoke all on public.progress from public, anon, authenticated;
grant select, insert, update on public.progress to authenticated;
create policy read_own on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy insert_own on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy update_own on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
commit;
