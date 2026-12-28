-- Additive channel credentials and authenticated inbox storage. Existing ERP records are untouched.
create table if not exists public.social_connections (
 store_id uuid not null references public.stores(id) on delete cascade,
 channel text not null check(channel in ('mercadolivre','facebook','instagram','whatsapp','meta_pending')),
 account_id text not null,
 account_name text not null,
 secret_box text not null,
 updated_at timestamptz not null default now(),
 refresh_until timestamptz,
 primary key(store_id,channel)
);
create unique index if not exists social_unique_whatsapp_number on public.social_connections(account_id) where channel='whatsapp';
alter table public.social_connections enable row level security;
revoke all on table public.social_connections from anon,authenticated;
grant select,insert,update,delete on table public.social_connections to authenticated;
grant select,insert,update,delete on table public.social_connections to service_role;
create policy social_connections_read on public.social_connections for select to authenticated using (exists(select 1 from public.members m where m.store_id=social_connections.store_id and m.user_id=(select auth.uid()) and m.role in ('admin','gerente')));
create policy social_connections_insert on public.social_connections for insert to authenticated with check (channel<>'whatsapp' and exists(select 1 from public.members m where m.store_id=social_connections.store_id and m.user_id=(select auth.uid()) and m.role in ('admin','gerente')));
create policy social_connections_update on public.social_connections for update to authenticated using (channel<>'whatsapp' and exists(select 1 from public.members m where m.store_id=social_connections.store_id and m.user_id=(select auth.uid()) and m.role in ('admin','gerente'))) with check (channel<>'whatsapp' and exists(select 1 from public.members m where m.store_id=social_connections.store_id and m.user_id=(select auth.uid()) and m.role in ('admin','gerente')));
create policy social_connections_delete on public.social_connections for delete to authenticated using (channel<>'whatsapp' and exists(select 1 from public.members m where m.store_id=social_connections.store_id and m.user_id=(select auth.uid()) and m.role in ('admin','gerente')));
create table if not exists public.social_wa_messages (
 store_id uuid not null references public.stores(id) on delete cascade,
 phone_number_id text not null,
 remote_id text not null,
 contact_id text not null,
 direction text not null check(direction in ('in','out')),
 body text not null,
 sent_at timestamptz not null,
 primary key(store_id,remote_id)
);
create index if not exists social_wa_recent on public.social_wa_messages(store_id,phone_number_id,sent_at desc);
alter table public.social_wa_messages enable row level security;
revoke all on table public.social_wa_messages from anon,authenticated;
grant select on table public.social_wa_messages to authenticated;
grant select,insert,update,delete on table public.social_wa_messages to service_role;
create policy social_wa_read on public.social_wa_messages for select to authenticated
using (exists(select 1 from public.members m where m.store_id=social_wa_messages.store_id and m.user_id=(select auth.uid()) and m.role in ('admin','gerente')));
