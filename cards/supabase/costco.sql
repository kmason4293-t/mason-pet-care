-- Costco list with remembered prices. Run after scores.sql. Items stay after a trip so their prices are there next time.
create table public.costco_items(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80), item_no text check (item_no ~ '^[0-9]{2,8}$'),
  price numeric(8,2) check (price > 0), prev_price numeric(8,2) check (prev_price > 0), priced_on date,
  qty int not null default 1 check (qty between 1 and 99), on_list boolean not null default true, done boolean not null default false, created_at timestamptz not null default now());
create index on public.costco_items(household_id);
alter table public.costco_items enable row level security;
create policy co_read on public.costco_items for select to authenticated using (private.sees_cards(household_id));
create policy co_add on public.costco_items for insert to authenticated with check (private.sees_cards(household_id));
create policy co_edit on public.costco_items for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy co_remove on public.costco_items for delete to authenticated using (private.sees_cards(household_id));
revoke all on public.costco_items from anon, authenticated;
grant select, delete, insert(id,household_id,name,item_no,price,prev_price,priced_on,qty,on_list,done), update(id,household_id,name,item_no,price,prev_price,priced_on,qty,on_list,done) on public.costco_items to authenticated;
