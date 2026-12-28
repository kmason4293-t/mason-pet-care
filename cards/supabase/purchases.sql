-- Purchases typed in or read from a screenshot on the phone. Run after event-reminders.sql. Pictures are never stored.
create table public.purchases(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade,
  card_id uuid,                                               -- null = checking / debit
  name text not null check (char_length(btrim(name)) between 1 and 80 and regexp_replace(name,'[ -]','','g') !~ '[0-9]{7,}'),
  day date not null check (day between '2020-01-01' and '2100-01-01'), amount numeric(10,2) not null check (amount <> 0),  -- below zero = refund
  cat text not null default 'other' check (cat in ('grocery','food','gas','subs','fun','shop','pets','health','other','bill')), created_at timestamptz not null default now(),
  foreign key(household_id,card_id) references public.cards(household_id,id) on delete cascade);
create index on public.purchases(household_id,day desc); create index on public.purchases(household_id,card_id);
alter table public.purchases enable row level security;
create policy pu_read on public.purchases for select to authenticated using (private.sees_cards(household_id));
create policy pu_add on public.purchases for insert to authenticated with check (private.sees_cards(household_id));
create policy pu_edit on public.purchases for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy pu_remove on public.purchases for delete to authenticated using (private.sees_cards(household_id));
revoke all on public.purchases from anon, authenticated;
grant select, delete, insert(id,household_id,card_id,name,day,amount,cat), update(card_id,name,day,amount,cat) on public.purchases to authenticated;
