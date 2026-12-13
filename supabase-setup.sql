-- Jalankan sekali di Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.azura_chats (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id      text not null,
  updated bigint not null,
  data    jsonb not null,
  primary key (user_id, id)
);

alter table public.azura_chats enable row level security;

drop policy if exists "azura_chats_select" on public.azura_chats;
drop policy if exists "azura_chats_insert" on public.azura_chats;
drop policy if exists "azura_chats_update" on public.azura_chats;
drop policy if exists "azura_chats_delete" on public.azura_chats;

create policy "azura_chats_select" on public.azura_chats for select using (auth.uid() = user_id);
create policy "azura_chats_insert" on public.azura_chats for insert with check (auth.uid() = user_id);
create policy "azura_chats_update" on public.azura_chats for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "azura_chats_delete" on public.azura_chats for delete using (auth.uid() = user_id);

-- Izinkan pengguna yang sudah login memakai tabel ini lewat API (tetap dibatasi aturan RLS di atas).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.azura_chats to authenticated;
