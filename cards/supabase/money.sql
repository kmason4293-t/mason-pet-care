-- Paychecks, gig pay and bills that are not monthly. Run after planner.sql.
create table public.pay_sources(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade, owner_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 40), kind text not null check (kind in ('regular','gig')),
  amount numeric(10,2) check (amount > 0), every text check (every in ('weekly','biweekly','monthly')), payday date check (payday between '2020-01-01' and '2100-01-01'),
  hold_pct numeric(4,1) not null default 0 check (hold_pct between 0 and 90), created_at timestamptz not null default now(),
  foreign key(household_id,owner_id) references public.card_people(household_id,user_id),
  check (kind='gig' or (amount is not null and every is not null and payday is not null)));
-- hold = the part put aside for taxes when it was logged
create table public.gig_pay(id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households on delete cascade, owner_id uuid,
  amount numeric(10,2) not null check (amount > 0), hold numeric(10,2) not null default 0 check (hold >= 0 and hold <= amount), paid_on date not null, created_at timestamptz not null default now(),
  foreign key(household_id,owner_id) references public.card_people(household_id,user_id));
create index on public.pay_sources(household_id,owner_id); create index on public.gig_pay(household_id,owner_id);
alter table public.pay_sources enable row level security; alter table public.gig_pay enable row level security;
create policy ps_read on public.pay_sources for select to authenticated using (private.sees_cards(household_id));
create policy ps_add on public.pay_sources for insert to authenticated with check (private.sees_cards(household_id));
create policy ps_edit on public.pay_sources for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy ps_remove on public.pay_sources for delete to authenticated using (private.sees_cards(household_id));
create policy gp_read on public.gig_pay for select to authenticated using (private.sees_cards(household_id));
create policy gp_add on public.gig_pay for insert to authenticated with check (private.sees_cards(household_id));
create policy gp_remove on public.gig_pay for delete to authenticated using (private.sees_cards(household_id));
revoke all on public.pay_sources, public.gig_pay from anon, authenticated;
grant select, delete, insert(id,household_id,owner_id,name,kind,amount,every,payday,hold_pct), update(owner_id,name,kind,amount,every,payday,hold_pct) on public.pay_sources to authenticated;
grant select, delete, insert(id,household_id,owner_id,amount,hold,paid_on) on public.gig_pay to authenticated;

-- every_months 1 = monthly. Otherwise the bill falls in first_month and every so many months after.
alter table public.cards add column every_months int not null default 1 check (every_months in (1,2,3,6,12)), add column first_month date check (extract(day from first_month)=1),
  add constraint cards_cycle_known check (every_months=1 or first_month is not null);
grant insert(every_months,first_month), update(every_months,first_month) on public.cards to authenticated;
create or replace function public.bill_feed(t text) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('bills',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'kind',c.kind,'who',coalesce(m.display_name,'Joint'),'due_day',c.due_day,'autopay',c.autopay,'track_from',c.track_from,'every',c.every_months,'first',c.first_month,
    'paid',coalesce((select jsonb_agg(p.cycle) from card_payments p where p.card_id=c.id and p.settles),'[]'::jsonb)) order by c.due_day)
    from cards c left join household_members m on m.household_id=c.household_id and m.user_id=c.owner_id where c.household_id=f.household_id and not c.archived),'[]'::jsonb))
  from card_feeds f where f.token=t $$;
