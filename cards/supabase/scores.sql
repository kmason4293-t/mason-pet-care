-- Credit scores, typed in. Run after purchases.sql. One per person, bureau and day; saving again that day corrects it.
create table public.credit_scores(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade, owner_id uuid not null,
  bureau text not null check (bureau in ('TransUnion','Equifax','Experian')), score int not null check (score between 300 and 850),
  day date not null check (day between '2020-01-01' and '2100-01-01'), created_at timestamptz not null default now(),
  unique(household_id,owner_id,bureau,day), foreign key(household_id,owner_id) references public.card_people(household_id,user_id));
alter table public.credit_scores enable row level security;
create policy cs_read on public.credit_scores for select to authenticated using (private.sees_cards(household_id));
create policy cs_add on public.credit_scores for insert to authenticated with check (private.sees_cards(household_id));
create policy cs_edit on public.credit_scores for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy cs_remove on public.credit_scores for delete to authenticated using (private.sees_cards(household_id));
revoke all on public.credit_scores from anon, authenticated;
grant select, delete, insert(household_id,owner_id,bureau,score,day), update(household_id,owner_id,bureau,score,day) on public.credit_scores to authenticated;
