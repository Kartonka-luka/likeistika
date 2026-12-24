create table if not exists public.watched_items (
  user_id text not null,
  item_key text not null check (char_length(item_key) between 3 and 300 and item_key ~ '^[vf]:'),
  watched_at timestamptz not null default now(),
  primary key (user_id, item_key)
);

alter table public.watched_items enable row level security;

drop policy if exists "Users can read their own watched items" on public.watched_items;
create policy "Users can read their own watched items"
  on public.watched_items for select
  using (user_id = (select auth.uid())::text);

drop policy if exists "Users can add their own watched items" on public.watched_items;
create policy "Users can add their own watched items"
  on public.watched_items for insert
  with check (user_id = (select auth.uid())::text);

drop policy if exists "Users can update their own watched items" on public.watched_items;
create policy "Users can update their own watched items"
  on public.watched_items for update
  using (user_id = (select auth.uid())::text)
  with check (user_id = (select auth.uid())::text);

drop policy if exists "Users can delete their own watched items" on public.watched_items;
create policy "Users can delete their own watched items"
  on public.watched_items for delete
  using (user_id = (select auth.uid())::text);
