-- ===== One-tap iPhone buttons (v6) =====
-- One long random link per caregiver. With it you can only add "fed" and "got meds" entries. It cannot read, change or delete records.
create table public.quick_links(user_id uuid primary key references auth.users on delete cascade, household_id uuid not null, token text not null unique, created_at timestamptz not null default now(), foreign key(household_id,user_id) references public.household_members(household_id,user_id) on delete cascade);
create index on public.quick_links(household_id,user_id);
alter table public.quick_links enable row level security;     -- no policies: only the two functions below can touch it
revoke all on public.quick_links from public, anon, authenticated;

-- For the signed-in caregiver only. do_what: 'show' (null if off), 'on' (create if missing), 'off' (kills the link at once).
create function public.my_quick_link(do_what text default 'show') returns text language plpgsql security definer set search_path=public as $$ declare h uuid; t text; begin
  select household_id into h from household_members where user_id=auth.uid() and role in ('owner','caregiver') order by household_id limit 1;
  if h is null then raise exception 'caregivers only'; end if;
  if do_what='off' then delete from quick_links where user_id=auth.uid(); return null; end if;
  if do_what='on' then insert into quick_links(user_id,household_id,token) values(auth.uid(),h,replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','')) on conflict(user_id) do nothing; end if;
  select token into t from quick_links where user_id=auth.uid(); return t; end $$;

-- Called only by the quick-log web function (service role). Returns a short sentence for the phone to show, or null for an unknown link.
create function public.quick_log(t text, what text, which text) returns text language plpgsql security definer set search_path=public as $$
declare l quick_links; d record; batch uuid:=gen_random_uuid(); tz text:='America/New_York'; hr int; ms text[]; meal text; said text[]:='{}'; skipped text[]:='{}'; msg text; begin
  select q.* into l from quick_links q join household_members m on m.household_id=q.household_id and m.user_id=q.user_id and m.role in ('owner','caregiver') where q.token=t;
  if not found then return null; end if;
  if what is null or what not in ('fed','meds') or which is null then return 'Not saved. This button has the wrong link. Copy it again from Mason Pet Care.'; end if;
  perform pg_advisory_xact_lock(hashtext('quick_log'||l.household_id::text));     -- two phones at once cannot both save the same meal
  if (select count(*) from care_events where household_id=l.household_id and caregiver_id=l.user_id and details->>'via'='button' and created_at>now()-interval '1 hour')>=40 then return 'Not saved. Too many taps this hour. Use the app.'; end if;
  hr:=extract(hour from now() at time zone tz);
  for d in select id,name,meals from dogs where household_id=l.household_id and not archived and (which='all' or id::text=which) order by created_at loop
    meal:=null;
    if what='fed' then
      ms:=array_remove(d.meals,'Snack');
      meal:=case when cardinality(ms)=1 then ms[1] when hr<11 then 'Breakfast' when hr<16 and 'Lunch'=any(ms) then 'Lunch' when hr<14 then 'Breakfast' else 'Dinner' end;
      if exists(select 1 from care_events e where e.household_id=l.household_id and e.dog_id=d.id and e.activity='Feed' and e.details->>'meal'=meal and (e.occurred_at at time zone tz)::date=(now() at time zone tz)::date
        and not exists(select 1 from event_corrections c where c.event_id=e.id and c.new_values->>'void'='true')) then skipped:=skipped||(d.name||' '||lower(meal)); continue; end if;
    elsif exists(select 1 from care_events e where e.household_id=l.household_id and e.dog_id=d.id and e.activity='Medication' and e.occurred_at>now()-interval '30 minutes'
        and not exists(select 1 from event_corrections c where c.event_id=e.id and c.new_values->>'void'='true')) then skipped:=skipped||(d.name||' meds'); continue; end if;
    insert into care_events(household_id,dog_id,caregiver_id,client_event_id,activity,outcome,details)
      values(l.household_id,d.id,l.user_id,batch,case when what='fed' then 'Feed' else 'Medication' end,case when what='fed' then 'Served' else 'Given' end,jsonb_strip_nulls(jsonb_build_object('meal',meal,'via','button')));
    said:=said||(d.name||case when what='fed' then ' '||lower(meal) else ' meds' end);
  end loop;
  if cardinality(said)=0 and cardinality(skipped)=0 then return 'Not saved. That dog was not found. Copy the link again from Mason Pet Care.'; end if;
  msg:=case when cardinality(said)>0 then 'Saved: '||array_to_string(said,', ')||'.' else 'Nothing new saved.' end;
  if cardinality(skipped)>0 then msg:=msg||' Already logged '||case when what='fed' then 'today' else 'in the last 30 minutes' end||': '||array_to_string(skipped,', ')||'.'; end if;
  return msg; end $$;
revoke all on function public.my_quick_link(text), public.quick_log(text,text,text) from public, anon, authenticated;
grant execute on function public.my_quick_link(text) to authenticated;
grant execute on function public.quick_log(text,text,text) to service_role;
