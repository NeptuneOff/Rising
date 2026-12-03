-- Run in a dedicated Supabase project. Never expose a service-role or secret key.
begin;
create table if not exists public.rising_training (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check (revision > 0),
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload->>'version'='1' and pg_column_size(payload) <= 5000000),
 updated_at timestamptz not null default now()
);
alter table public.rising_training enable row level security;
revoke all on public.rising_training from anon, authenticated;
grant select,insert,update on public.rising_training to authenticated;
drop policy if exists rising_owner_select on public.rising_training;
drop policy if exists rising_owner_insert on public.rising_training;
drop policy if exists rising_owner_update on public.rising_training;
create policy rising_owner_select on public.rising_training for select to authenticated using ((select auth.uid())=user_id);
create policy rising_owner_insert on public.rising_training for insert to authenticated with check ((select auth.uid())=user_id and revision=1);
create policy rising_owner_update on public.rising_training for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create or replace function public.rising_check_revision() returns trigger language plpgsql set search_path = '' as $$
begin
 if new.user_id <> old.user_id or new.revision <> old.revision + 1 then raise exception 'Invalid revision'; end if;
 new.updated_at=now();
 return new;
end; $$;
drop trigger if exists rising_revision on public.rising_training;
create trigger rising_revision before update on public.rising_training for each row execute function public.rising_check_revision();
commit;
