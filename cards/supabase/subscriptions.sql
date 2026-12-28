-- Subscriptions: a third kind in cards. Run after grocery-prices.sql. paid_with = the credit card it is charged to; null = checking.
alter table public.cards drop constraint cards_kind_check, add constraint cards_kind_check check (kind in ('card','bill','sub')),
  add column paid_with uuid, add constraint cards_paid_with_fk foreign key(household_id,paid_with) references public.cards(household_id,id),
  add constraint cards_paid_with_sub check (paid_with is null or kind='sub');
create index on public.cards(household_id,paid_with);
grant insert(paid_with), update(paid_with) on public.cards to authenticated;
