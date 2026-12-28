-- Reminder calendar link: one long random link per person. The feed has names and due dates only, never amounts.
create table public.card_feeds(user_id uuid primary key references auth.users on delete cascade, household_id uuid not null, token text not null unique, created_at timestamptz not null default now(), foreign key(household_id,user_id) references public.card_people(household_id,user_id) on delete cascade);
create index on public.card_feeds(household_id,user_id);
alter table public.card_feeds enable row level security;      -- no policies: only the two functions below can touch it
revoke all on public.card_feeds from public, anon, authenticated;

-- Gives the signed-in person their own link; reset=true makes a new one and kills the old one.
create function public.my_bill_feed(reset boolean default false) returns text language plpgsql security definer set search_path=public as $$ declare h uuid; t text; begin
  select household_id into h from card_people where user_id=auth.uid() limit 1; if h is null then raise exception 'no access'; end if;
  t:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into card_feeds(user_id,household_id,token) values(auth.uid(),h,t) on conflict(user_id) do update set token=case when reset then excluded.token else card_feeds.token end returning token into t;
  return t; end $$;
-- Called only by the bill-feed web function (service role).
create function public.bill_feed(t text) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('bills',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'kind',c.kind,'who',coalesce(m.display_name,'Joint'),'due_day',c.due_day,'autopay',c.autopay,'track_from',c.track_from,
    'paid',coalesce((select jsonb_agg(p.cycle) from card_payments p where p.card_id=c.id and p.settles),'[]'::jsonb)) order by c.due_day)
    from cards c left join household_members m on m.household_id=c.household_id and m.user_id=c.owner_id where c.household_id=f.household_id and not c.archived),'[]'::jsonb))
  from card_feeds f where f.token=t $$;
revoke all on function public.my_bill_feed(boolean), public.bill_feed(text) from public, anon, authenticated;
grant execute on function public.my_bill_feed(boolean) to authenticated;
grant execute on function public.bill_feed(text) to service_role;
