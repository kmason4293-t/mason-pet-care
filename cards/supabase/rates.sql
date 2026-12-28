-- Interest rates, estimated balances and the shared monthly plan. Run after reminders.sql.
-- "balance" is now the last figure someone typed in; the app works out today's estimate from it, the rate and later payments.
alter table public.cards add column apr numeric(4,2) check (apr >= 0), add column balance_at timestamptz not null default now();
drop trigger card_payments_balance on public.card_payments; drop function private.card_payment_balance();
create function private.stamp_balance() returns trigger language plpgsql set search_path=public as $$ begin new.balance_at:=now(); return new; end $$;
revoke all on function private.stamp_balance() from public, anon, authenticated;
create trigger cards_stamp_balance before update of balance on public.cards for each row execute function private.stamp_balance();
grant insert(apr), update(apr) on public.cards to authenticated;

create table public.card_plan(household_id uuid primary key references public.households on delete cascade, monthly numeric(10,2) check (monthly > 0));
alter table public.card_plan enable row level security;
create policy plan_read on public.card_plan for select to authenticated using (private.sees_cards(household_id));
create policy plan_insert on public.card_plan for insert to authenticated with check (private.sees_cards(household_id));
create policy plan_update on public.card_plan for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
revoke all on public.card_plan from anon, authenticated;
grant select, insert(household_id,monthly), update(household_id,monthly) on public.card_plan to authenticated;
