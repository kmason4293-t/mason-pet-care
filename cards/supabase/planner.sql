-- Shared events and lists. Run after rates.sql.
create table public.plan_events(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade, owner_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 80), day date not null check (day between '2020-01-01' and '2100-01-01'), at time,
  repeats text not null default 'none' check (repeats in ('none','weekly','monthly','yearly')), created_at timestamptz not null default now(),
  foreign key(household_id,owner_id) references public.card_people(household_id,user_id));   -- owner_id null = both
create table public.list_items(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade,
  list text not null check (list in ('grocery','todo')), title text not null check (char_length(btrim(title)) between 1 and 120), done boolean not null default false, created_at timestamptz not null default now());
create index on public.plan_events(household_id,owner_id); create index on public.list_items(household_id);
alter table public.plan_events enable row level security; alter table public.list_items enable row level security;
create policy ev_read on public.plan_events for select to authenticated using (private.sees_cards(household_id));
create policy ev_add on public.plan_events for insert to authenticated with check (private.sees_cards(household_id));
create policy ev_edit on public.plan_events for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy ev_remove on public.plan_events for delete to authenticated using (private.sees_cards(household_id));
create policy li_read on public.list_items for select to authenticated using (private.sees_cards(household_id));
create policy li_add on public.list_items for insert to authenticated with check (private.sees_cards(household_id));
create policy li_edit on public.list_items for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy li_remove on public.list_items for delete to authenticated using (private.sees_cards(household_id));
revoke all on public.plan_events, public.list_items from anon, authenticated;
grant select, delete, insert(id,household_id,owner_id,title,day,at,repeats), update(owner_id,title,day,at,repeats) on public.plan_events to authenticated;
grant select, delete, insert(id,household_id,list,title), update(title,done) on public.list_items to authenticated;
