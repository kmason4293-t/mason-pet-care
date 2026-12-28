-- Adds shared events to the reminder link. Run after money.sql. Still no amounts.
create or replace function public.bill_feed(t text) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('bills',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'kind',c.kind,'who',coalesce(m.display_name,'Joint'),'due_day',c.due_day,'autopay',c.autopay,'track_from',c.track_from,'every',c.every_months,'first',c.first_month,
    'paid',coalesce((select jsonb_agg(p.cycle) from card_payments p where p.card_id=c.id and p.settles),'[]'::jsonb)) order by c.due_day)
    from cards c left join household_members m on m.household_id=c.household_id and m.user_id=c.owner_id where c.household_id=f.household_id and not c.archived),'[]'::jsonb),
   'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'who',m.display_name,'day',e.day,'at',e.at,'repeats',e.repeats) order by e.day)
    from plan_events e left join household_members m on m.household_id=e.household_id and m.user_id=e.owner_id where e.household_id=f.household_id),'[]'::jsonb))
  from card_feeds f where f.token=t $$;
