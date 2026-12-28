-- Prices on the grocery list. Run after costco.sql. Items now stay (on_list=false) after a trip so prices are remembered.
alter table public.list_items add column price numeric(8,2) check (price > 0), add column prev_price numeric(8,2) check (prev_price > 0), add column priced_on date,
  add column qty int not null default 1 check (qty between 1 and 99), add column on_list boolean not null default true;
grant update(price,prev_price,priced_on,qty,on_list) on public.list_items to authenticated;
