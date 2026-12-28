-- Bill Calendar (credit cards and other monthly bills). Adds to the Mason Pet Care project; changes none of its tables.
-- Access is its own list (card_people): people or guests added to the pet app later do NOT see cards.
create table public.card_people(household_id uuid not null references public.households on delete cascade, user_id uuid not null references auth.users on delete cascade, primary key(household_id,user_id));
insert into public.card_people(household_id,user_id) select household_id,user_id from public.household_members where role in ('owner','caregiver');

create table public.cards(
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  kind text not null default 'card' check (kind in ('card','bill')),
  owner_id uuid,                                              -- null = joint card
  name text not null check (char_length(btrim(name)) between 1 and 40 and regexp_replace(name,'[ -]','','g') !~ '[0-9]{7,}'), -- a nickname, never a card number
  due_day int not null check (due_day between 1 and 31),
  due_amount numeric(10,2) check (due_amount > 0),
  balance numeric(10,2), start_balance numeric(10,2) check (start_balance >= 0),
  autopay boolean not null default false, archived boolean not null default false,
  track_from date not null default (now() at time zone 'America/New_York')::date,
  created_at timestamptz not null default now(),
  unique(household_id,id),
  foreign key(household_id,owner_id) references public.card_people(household_id,user_id));
create index on public.cards(household_id,owner_id);

create table public.card_payments(
  id uuid primary key,                                        -- made on the phone, so a resend cannot double up
  household_id uuid not null, card_id uuid not null,
  cycle date not null check (extract(day from cycle)=1),      -- month of the due date
  amount numeric(10,2) not null check (amount > 0),
  paid_on date not null, settles boolean not null default true,
  paid_by uuid not null default auth.uid() references auth.users,
  created_at timestamptz not null default now(),
  foreign key(household_id,card_id) references public.cards(household_id,id) on delete cascade);
create unique index card_payments_one_per_month on public.card_payments(card_id,cycle) where settles;
create index on public.card_payments(household_id,card_id); create index on public.card_payments(paid_by);
create index on public.card_people(user_id);

-- A payment lowers the balance; undoing it puts the amount back.
create function private.card_payment_balance() returns trigger language plpgsql set search_path=public as $$ begin
  if tg_op='INSERT' then update cards set balance=balance-new.amount where id=new.card_id;
  else update cards set balance=balance+old.amount where id=old.card_id; end if; return null; end $$;
create trigger card_payments_balance after insert or delete on public.card_payments for each row execute function private.card_payment_balance();

create function private.sees_cards(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from card_people where household_id=h and user_id=auth.uid()) $$;
revoke all on function private.sees_cards(uuid), private.card_payment_balance() from public, anon, authenticated;
grant execute on function private.sees_cards(uuid) to authenticated;

alter table public.card_people enable row level security; alter table public.cards enable row level security; alter table public.card_payments enable row level security;
create policy cp_read on public.card_people for select to authenticated using (private.sees_cards(household_id));
create policy cards_read on public.cards for select to authenticated using (private.sees_cards(household_id));
create policy cards_insert on public.cards for insert to authenticated with check (private.sees_cards(household_id));
create policy cards_update on public.cards for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
create policy pay_read on public.card_payments for select to authenticated using (private.sees_cards(household_id));
create policy pay_insert on public.card_payments for insert to authenticated with check (private.sees_cards(household_id) and paid_by=(select auth.uid()));
create policy pay_delete on public.card_payments for delete to authenticated using (private.sees_cards(household_id));

revoke all on public.card_people, public.cards, public.card_payments from anon, authenticated;
grant select on public.card_people, public.cards, public.card_payments to authenticated;
grant insert(id,household_id,kind,owner_id,name,due_day,due_amount,balance,start_balance,autopay,track_from) on public.cards to authenticated;
grant update(kind,owner_id,name,due_day,due_amount,balance,start_balance,autopay,archived) on public.cards to authenticated;
grant insert(id,household_id,card_id,cycle,amount,paid_on,settles) on public.card_payments to authenticated;
grant delete on public.card_payments to authenticated;
