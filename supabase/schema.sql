-- Mason Pet Care schema v3 (Postgres / Supabase).
-- Verified two ways: tests/rls.test.js (local Postgres) and a 40-check attack test run on the hosted project (docs/SECURITY.md).
create table households(id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 1 and 80), time_zone text not null default 'America/New_York', created_at timestamptz not null default now());
create table household_members(household_id uuid references households on delete cascade, user_id uuid references auth.users on delete cascade, display_name text not null check (char_length(display_name) between 1 and 40), avatar text, role text not null default 'caregiver' check (role in ('owner','caregiver','guest')), expires_at timestamptz, primary key(household_id,user_id), constraint guest_has_expiry check (role<>'guest' or expires_at is not null));
create table dogs(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, name text not null check (char_length(name) between 1 and 60), birth_year int check (birth_year between 1980 and 2100), breed text check (char_length(breed)<=80), weight_lbs numeric check (weight_lbs between 0 and 300), conditions text[] not null default '{}', photo_path text, photo_x int not null default 50 check (photo_x between 0 and 100), photo_y int not null default 50 check (photo_y between 0 and 100), photo_zoom numeric(3,2) not null default 1 check (photo_zoom between 1 and 3), archived boolean not null default false, care_notes text check (char_length(care_notes)<=500), meals text[] not null default array['Breakfast','Dinner']::text[] check (meals <@ array['Breakfast','Lunch','Dinner','Snack']::text[] and cardinality(meals) <= 4), favorites text[] not null default '{}' check (cardinality(favorites)<=20 and char_length(array_to_string(favorites,'|'))<=900), food_likes text[] not null default '{}' check (cardinality(food_likes)<=20 and char_length(array_to_string(food_likes,'|'))<=900), food_dislikes text[] not null default '{}' check (cardinality(food_dislikes)<=20 and char_length(array_to_string(food_dislikes,'|'))<=900), food_avoid text[] not null default '{}' check (cardinality(food_avoid)<=20 and char_length(array_to_string(food_avoid,'|'))<=900), created_at timestamptz not null default now(), unique(household_id,id));
create table feeding_plans(id uuid primary key default gen_random_uuid(), dog_id uuid not null references dogs on delete cascade, meal text not null check (meal in ('Breakfast','Dinner','Snack')), food text not null check (char_length(food)<=200), portion text check (char_length(portion)<=100), active boolean not null default true);
create table care_events(
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  dog_id uuid not null,
  caregiver_id uuid not null references auth.users,
  client_event_id uuid not null,
  activity text not null check (activity in ('Feed','Water','Bathroom','Walk','Medication','Comfort','Behavior','Mobility','Accident','Grooming','Memory','Other')),
  outcome text not null check (char_length(outcome) between 1 and 200), outcome_other text check (char_length(outcome_other)<=200),
  details jsonb not null default '{}' check (octet_length(details::text)<=8192), notes text check (char_length(notes)<=2000),
  occurred_at timestamptz not null default now(), created_at timestamptz not null default now(),
  unique (household_id, client_event_id, dog_id),
  foreign key (household_id, dog_id) references dogs(household_id, id));  -- a dog must belong to the event's household
create table event_corrections(id uuid primary key default gen_random_uuid(), event_id uuid not null references care_events, corrected_by uuid not null references auth.users, previous jsonb not null, new_values jsonb not null, reason text check (char_length(reason)<=500), created_at timestamptz not null default now());
create table audit_log(id bigserial primary key, household_id uuid, actor uuid, table_name text not null, action text not null, row_id text, old_row jsonb, at timestamptz not null default now());
create index on care_events(household_id, occurred_at desc); create index on care_events(dog_id); create index on household_members(user_id);
create index on care_events(caregiver_id); create index on care_events(household_id, dog_id); create index on event_corrections(event_id); create index on event_corrections(corrected_by); create index on feeding_plans(dog_id);

create schema private;
revoke all on schema private from public, anon; grant usage on schema private to authenticated;
-- Helpers live in a schema the public API does not expose.
create function private.is_member(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role in ('owner','caregiver')) $$;
create function private.is_owner(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role='owner') $$;
create function private.is_guest(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role='guest' and expires_at>now()) $$;
revoke all on function private.is_guest(uuid) from public, anon, authenticated; grant execute on function private.is_guest(uuid) to authenticated;
create function create_household(hname text, my_name text) returns uuid language plpgsql security definer set search_path=public as $$ declare h uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists(select 1 from auth.users where id=auth.uid() and is_anonymous) then raise exception 'guests cannot create households'; end if;
  insert into households(name) values(hname) returning id into h;
  insert into household_members(household_id,user_id,display_name,role) values(h,auth.uid(),my_name,'owner'); return h; end $$;
create function add_member_by_email(h uuid, member_email text, dname text) returns void language plpgsql security definer set search_path=public as $$ declare u uuid; begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  select id into u from auth.users where lower(email)=lower(trim(member_email));
  if u is null then raise exception 'no account with that email yet'; end if;
  insert into household_members(household_id,user_id,display_name) values(h,u,dname); end $$;
create function guard_event() returns trigger language plpgsql set search_path=public as $$ begin
  new.created_at:=now();                                   -- submission time is always server time
  if new.occurred_at > now() + interval '5 minutes' then raise exception 'event time is in the future'; end if; return new; end $$;
create trigger care_events_guard before insert on care_events for each row execute function guard_event();
create function keep_household() returns trigger language plpgsql set search_path=public as $$ begin raise exception 'household cannot be changed'; end $$;
create trigger dogs_keep_household before update on dogs for each row when (old.household_id is distinct from new.household_id) execute function keep_household();
create function audit() returns trigger language plpgsql security definer set search_path=public as $$ declare r jsonb; begin
  r:=to_jsonb(case when tg_op='INSERT' then new else old end);
  insert into audit_log(household_id,actor,table_name,action,row_id,old_row) values((r->>'household_id')::uuid,auth.uid(),tg_table_name,tg_op,coalesce(r->>'id',r->>'user_id'),case when tg_op='INSERT' then null else r end); return null; end $$;
create trigger dogs_audit after update or delete on dogs for each row execute function audit();
create trigger members_audit after insert or update or delete on household_members for each row execute function audit();

alter table households enable row level security; alter table household_members enable row level security; alter table dogs enable row level security; alter table feeding_plans enable row level security; alter table care_events enable row level security; alter table event_corrections enable row level security; alter table audit_log enable row level security;
create policy hh_read on households for select using (private.is_member(id) or private.is_guest(id));
create policy mem_read on household_members for select using (private.is_member(household_id) or private.is_guest(household_id));
create policy dogs_read on dogs for select using (private.is_member(household_id) or private.is_guest(household_id));
create policy dogs_insert on dogs for insert with check (private.is_member(household_id));
create policy dogs_update on dogs for update using (private.is_member(household_id)) with check (private.is_member(household_id));
create policy dogs_delete on dogs for delete using (private.is_owner(household_id));       -- caregivers archive; only owners delete
create policy plans_all on feeding_plans for all using (exists(select 1 from dogs d where d.id=dog_id and private.is_member(d.household_id))) with check (exists(select 1 from dogs d where d.id=dog_id and private.is_member(d.household_id)));
create policy ev_read on care_events for select using (private.is_member(household_id) or (private.is_guest(household_id) and occurred_at > now() - interval '48 hours'));
create policy ev_insert on care_events for insert with check ((private.is_member(household_id) or private.is_guest(household_id)) and caregiver_id=(select auth.uid()));
create policy corr_read on event_corrections for select using (exists(select 1 from care_events e where e.id=event_id and (private.is_member(e.household_id) or (private.is_guest(e.household_id) and e.occurred_at > now() - interval '48 hours'))));
create policy corr_insert on event_corrections for insert with check (corrected_by=(select auth.uid()) and exists(select 1 from care_events e where e.id=event_id and (private.is_member(e.household_id) or (private.is_guest(e.household_id) and e.caregiver_id=(select auth.uid())))));
create policy audit_read on audit_log for select using (household_id is not null and private.is_owner(household_id));

-- Defense in depth: Supabase grants broad table privileges by default; remove what the app must never do.
revoke all on audit_log from anon, authenticated; grant select on audit_log to authenticated;
revoke all on sequence audit_log_id_seq from anon, authenticated;
revoke update, delete, truncate on care_events from anon, authenticated; revoke update, delete, truncate on event_corrections from anon, authenticated;
revoke insert, update, delete on households from anon, authenticated; revoke insert, update, delete on household_members from anon, authenticated;
revoke all on all tables in schema public from anon;
revoke all on function create_household(text,text), add_member_by_email(uuid,text,text), guard_event(), keep_household(), audit(), private.is_member(uuid), private.is_owner(uuid) from public, anon, authenticated;
grant execute on function create_household(text,text), add_member_by_email(uuid,text,text) to authenticated;
grant execute on function private.is_member(uuid), private.is_owner(uuid) to authenticated;

-- ===== Guest access (v4) =====
create table guest_codes(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, code_hash text not null unique, created_by uuid not null references auth.users, created_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz);
create index on guest_codes(household_id); create index on guest_codes(created_by);
alter table guest_codes enable row level security;          -- no policies: only the functions below can touch it
revoke all on guest_codes from anon, authenticated;



create function create_guest_code(h uuid, days int default 7) returns jsonb language plpgsql security definer set search_path=public as $$ declare raw text; exp timestamptz; begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  if days is null or days<1 or days>30 then raise exception 'days must be 1 to 30'; end if;
  if (select count(*) from guest_codes where household_id=h and revoked_at is null and expires_at>now())>=5 then raise exception 'too many active guest codes; end guest access first'; end if;
  raw:=upper(substr(encode(sha256(convert_to(gen_random_uuid()::text||clock_timestamp()::text,'UTF8')),'hex'),1,12));
  exp:=now()+make_interval(days=>days);
  insert into guest_codes(household_id,code_hash,created_by,expires_at) values(h,encode(sha256(convert_to(raw,'UTF8')),'hex'),auth.uid(),exp);
  return jsonb_build_object('code',substr(raw,1,4)||'-'||substr(raw,5,4)||'-'||substr(raw,9,4),'expires_at',exp); end $$;

create function redeem_guest_code(code text, guest_name text) returns uuid language plpgsql security definer set search_path=public as $$ declare gc guest_codes; nm text:=btrim(guest_name); begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists(select 1 from auth.users where id=auth.uid() and is_anonymous) then raise exception 'guest codes are for guest sessions only'; end if;
  if nm is null or char_length(nm) not between 1 and 40 then raise exception 'enter a name (1 to 40 characters)'; end if;
  select * into gc from guest_codes where code_hash=encode(sha256(convert_to(upper(regexp_replace(coalesce(code,''),'[^A-Za-z0-9]','','g')),'UTF8')),'hex') and revoked_at is null and expires_at>now();
  if not found then raise exception 'invalid or expired code'; end if;
  insert into household_members(household_id,user_id,display_name,role,expires_at) values(gc.household_id,auth.uid(),nm,'guest',gc.expires_at)
    on conflict (household_id,user_id) do update set expires_at=excluded.expires_at, display_name=excluded.display_name where household_members.role='guest';
  return gc.household_id; end $$;

create function guest_status(h uuid) returns jsonb language plpgsql security definer set search_path=public as $$ begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  return jsonb_build_object(
    'active_codes',(select count(*) from guest_codes where household_id=h and revoked_at is null and expires_at>now()),
    'guests',coalesce((select jsonb_agg(jsonb_build_object('name',display_name,'expires_at',expires_at) order by display_name) from household_members where household_id=h and role='guest' and expires_at>now()),'[]'::jsonb)); end $$;

create function end_guest_access(h uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  update guest_codes set revoked_at=now() where household_id=h and revoked_at is null;
  update household_members set expires_at=now() where household_id=h and role='guest' and expires_at>now(); end $$;

revoke all on function create_guest_code(uuid,int), redeem_guest_code(text,text), guest_status(uuid), end_guest_access(uuid) from public, anon, authenticated;
grant execute on function create_guest_code(uuid,int), redeem_guest_code(text,text), guest_status(uuid), end_guest_access(uuid) to authenticated;
create index if not exists household_members_expires on household_members(expires_at) where role='guest';

-- Read-only, spreadsheet-style view of every record (open it in the Supabase dashboard's Table Editor).
-- security_invoker makes it obey the same household rules as the tables underneath.
create view public.care_log with (security_invoker = true) as
select
  to_char(e.occurred_at at time zone 'America/New_York','YYYY-MM-DD HH24:MI') as event_time_eastern,
  to_char(e.created_at at time zone 'America/New_York','YYYY-MM-DD HH24:MI') as entered_eastern,
  d.name as dog,
  e.activity,
  coalesce(e.details->>'meal','') as meal,
  e.outcome,
  coalesce(e.notes,'') as notes,
  coalesce(m.display_name,'Unknown') as caregiver,
  case when exists(select 1 from event_corrections c where c.event_id=e.id and c.new_values->>'void'='true') then 'Voided' else 'Recorded' end as status,
  e.household_id,
  e.id as event_id
from care_events e
join dogs d on d.id=e.dog_id
left join household_members m on m.household_id=e.household_id and m.user_id=e.caregiver_id
order by e.occurred_at desc;
revoke all on public.care_log from anon;
grant select on public.care_log to authenticated;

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
