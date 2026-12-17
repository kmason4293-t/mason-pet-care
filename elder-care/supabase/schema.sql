-- Family Care Log schema v1 (Postgres / Supabase). One household = one person being cared for.
-- Roles: owner = family (edit everything), guest = agency caregiver via a time-limited code (read reference, tick the checklist, add log entries).
create table households(id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 1 and 80), time_zone text not null default 'America/New_York', created_at timestamptz not null default now());
create table household_members(household_id uuid references households on delete cascade, user_id uuid references auth.users on delete cascade, display_name text not null check (char_length(display_name) between 1 and 40), role text not null default 'owner' check (role in ('owner','guest')), expires_at timestamptz, unlocked_until timestamptz, primary key(household_id,user_id), constraint guest_has_expiry check (role<>'guest' or expires_at is not null));
create table guest_codes(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, code_hash text not null unique, created_by uuid references auth.users on delete set null, expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now());
create table profile(household_id uuid primary key references households on delete cascade, person_name text not null default '' check (char_length(person_name)<=60), weight_alert_lbs numeric check (weight_alert_lbs between 0.5 and 100), weight_alert_days int not null default 30 check (weight_alert_days between 1 and 365), fluids_goal_cups numeric check (fluids_goal_cups between 0 and 40), updated_at timestamptz not null default now());
-- Reference pages (contacts, directory, how-tos). Free text edited by the family.
create table reference_items(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, section text not null check (char_length(section) between 1 and 40), title text not null check (char_length(title) between 1 and 80), body text not null default '' check (char_length(body)<=1000), sort int not null default 0, created_at timestamptz not null default now());
-- Checklist template. days = weekdays it applies to (0=Sunday .. 6=Saturday); null = every day.
create table checklist_items(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, section text not null check (char_length(section) between 1 and 40), time_label text not null default '' check (char_length(time_label)<=30), title text not null check (char_length(title) between 1 and 120), days int[] check (days is null or (cardinality(days)between 1 and 7 and days <@ array[0,1,2,3,4,5,6])), kind text not null default 'care' check (kind in ('care','cleaning')), sort int not null default 0, active boolean not null default true, created_at timestamptz not null default now());
-- One row per item per day. Changing it is allowed (done -> not done) and every change is kept in audit_log.
create table checks(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, item_id uuid not null references checklist_items on delete cascade, day date not null, status text not null check (status in ('done','declined','not_done','na')), note text check (char_length(note)<=300), by_user uuid references auth.users on delete set null default auth.uid(), by_name text, updated_at timestamptz not null default now(), unique(item_id,day));
-- Log entries: immutable records of what happened. Only an owner can void one.
create table entries(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, kind text not null check (kind in ('meal','snack','fluid','weight','wellbeing','visitor','concern','activity','notified','handoff')),
  occurred_at timestamptz not null default now(), created_at timestamptz not null default now(), detail text check (char_length(detail)<=60), value numeric check (value between 0 and 1000), notes text check (char_length(notes)<=500),
  by_user uuid references auth.users on delete set null default auth.uid(), by_name text, client_event_id uuid unique, voided_at timestamptz, voided_by uuid references auth.users on delete set null,
  constraint meal_percent check (kind<>'meal' or (value in (0,25,50,75,100) and detail in ('Breakfast','Lunch','Dinner'))),
  constraint weight_range check (kind<>'weight' or value between 40 and 600));
create table household_secrets(household_id uuid primary key references households on delete cascade, pin_salt text, pin_hash text, fails int not null default 0, locked_until timestamptz);
create table audit_log(id bigserial primary key, household_id uuid, actor uuid, table_name text not null, action text not null, row_id text, old_row jsonb, at timestamptz not null default now());
create index on entries(household_id, occurred_at desc); create index on checks(household_id, day); create index on checklist_items(household_id); create index on reference_items(household_id); create index on household_members(user_id); create index on guest_codes(household_id);
create index on entries(by_user); create index on entries(voided_by); create index on checks(item_id); create index on checks(by_user); create index on guest_codes(created_by);

create schema private;
revoke all on schema private from public, anon; grant usage on schema private to authenticated;
-- Family = a signed-in family account, OR a paired device that entered the family PIN in the last 30 minutes.
create function private.is_owner(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and (role='owner' or (role='guest' and expires_at>now() and unlocked_until>now()))) $$;
create function private.is_guest(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role='guest' and expires_at>now()) $$;
create function private.can_log(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select private.is_owner(h) or private.is_guest(h) $$;
revoke all on function private.is_owner(uuid), private.is_guest(uuid), private.can_log(uuid) from public, anon; grant execute on function private.is_owner(uuid), private.is_guest(uuid), private.can_log(uuid) to authenticated;

create function create_household(hname text, my_name text, pname text default '') returns uuid language plpgsql security definer set search_path=public as $$ declare h uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists(select 1 from auth.users where id=auth.uid() and is_anonymous) then raise exception 'guests cannot create households'; end if;
  insert into households(name) values(hname) returning id into h;
  insert into household_members(household_id,user_id,display_name,role) values(h,auth.uid(),my_name,'owner');
  insert into profile(household_id,person_name) values(h,coalesce(pname,'')); return h; end $$;
create function add_member_by_email(h uuid, member_email text, dname text) returns void language plpgsql security definer set search_path=public as $$ declare u uuid; begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  select id into u from auth.users where lower(email)=lower(trim(member_email));
  if u is null then raise exception 'no account with that email yet'; end if;
  insert into household_members(household_id,user_id,display_name,role) values(h,u,dname,'owner'); end $$;

-- Generic starting checklist (no personal details). The family edits it afterwards.
create function seed_checklist(h uuid) returns int language plpgsql security definer set search_path=public as $$ declare n int:=0; r record; begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  if exists(select 1 from checklist_items where household_id=h) then raise exception 'the checklist already has items'; end if;
  for r in select * from (values
   ('Wake up','8-9 AM','Ask how they feel and help them get up',null::int[],'care',1),('Wake up','8-9 AM','Eye drops per the authorized care plan',null,'care',2),('Wake up','8-9 AM','Apply lotion per care instructions',null,'care',3),('Wake up','8-9 AM','Make sure they have clean clothes',null,'care',4),('Wake up','8-9 AM','Encourage dentures',null,'care',5),('Wake up','8-9 AM','Offer water',null,'care',6),
   ('Breakfast','9-10 AM','Serve breakfast in small, manageable pieces; encourage eating',null,'care',10),('Breakfast','9-10 AM','Morning medication after breakfast, per the authorized plan',null,'care',11),('Breakfast','9-10 AM','Record how much was eaten',null,'care',12),
   ('Flexible time','10-11 AM','Offer water and a snack',null,'care',20),('Flexible time','10-11 AM','Help with shower',array[2,4,6],'care',21),
   ('Activities','11 AM-12 PM','Offer a puzzle, cards, music, conversation or a safe walk',null,'care',30),
   ('Lunch','12-1 PM','Serve lunch in small pieces; encourage eating and drinking',null,'care',40),('Lunch','12-1 PM','Record how much was eaten',null,'care',41),('Lunch','12-1 PM','Date leftovers before refrigerating',null,'care',42),
   ('Afternoon','1-5 PM','Offer snacks and water',null,'care',50),('Afternoon','1-5 PM','Check clothing and change if needed',null,'care',51),('Afternoon','Around 3 PM','Apply lotion; check comfort and well-being',null,'care',52),
   ('Dinner','6-7 PM','Serve dinner in small pieces; encourage eating',null,'care',60),('Dinner','6-7 PM','Record how much was eaten',null,'care',61),('Dinner','6-7 PM','Offer water',null,'care',62),
   ('Bedtime','8-9 PM','Evening medication per the authorized plan',null,'care',70),('Bedtime','8-9 PM','Apply lotion',null,'care',71),('Bedtime','8-9 PM','Bedtime hygiene and denture care',null,'care',72),('Bedtime','8-9 PM','Make sure they are comfortable and settled',null,'care',73),
   ('Before leaving','Handoff','Kitchen sink clean and empty; clean visible messes',null,'care',80),('Before leaving','Handoff','Record food, fluids, activities and concerns',null,'care',81),('Before leaving','Handoff','Tell the next caregiver about unfinished tasks',null,'care',82),
   ('Cleaning','Monday','Wash bed sheets; clean bathrooms',array[1],'cleaning',100),('Cleaning','Tuesday','Wash dirty clothes',array[2],'cleaning',101),('Cleaning','Wednesday','Sweep and mop floors; wipe counters, sink and fridge; dust',array[3],'cleaning',102),('Cleaning','Thursday','Wipe counters, sink and fridge; clean door handles',array[4],'cleaning',103),('Cleaning','Friday','Spot-clean bathrooms; wash kitchen towels',array[5],'cleaning',104),('Cleaning','Saturday','Wash bathroom towels; check paper supplies',array[6],'cleaning',105),('Cleaning','Sunday','Check plants; water only as needed',array[0],'cleaning',106)
  ) as v(section,time_label,title,days,kind,sort) loop
    insert into checklist_items(household_id,section,time_label,title,days,kind,sort) values(h,r.section,r.time_label,r.title,r.days,r.kind,r.sort); n:=n+1; end loop; return n; end $$;

create function guard_entry() returns trigger language plpgsql set search_path=public as $$ begin
  if tg_op='INSERT' then new.created_at:=now(); new.voided_at:=null; new.voided_by:=null; new.by_name:=(select display_name from household_members where household_id=new.household_id and user_id=auth.uid());
    if new.occurred_at > now()+interval '5 minutes' then raise exception 'time is in the future'; end if; return new; end if;
  if (to_jsonb(new)-'voided_at'-'voided_by') is distinct from (to_jsonb(old)-'voided_at'-'voided_by') then raise exception 'entries cannot be edited; void and re-enter'; end if;
  if old.voided_at is not null then raise exception 'already voided'; end if;
  new.voided_at:=now(); new.voided_by:=auth.uid(); return new; end $$;
create trigger entries_guard before insert or update on entries for each row execute function guard_entry();
create function guard_check() returns trigger language plpgsql security definer set search_path=public as $$ declare tz text; today date; begin
  select time_zone into tz from households where id=new.household_id; today:=(now() at time zone coalesce(tz,'America/New_York'))::date;
  if new.day>today or new.day<today-1 then if not private.is_owner(new.household_id) then raise exception 'caregivers can only tick today or yesterday'; end if; end if;
  new.updated_at:=now(); new.by_user:=auth.uid(); new.by_name:=(select display_name from household_members where household_id=new.household_id and user_id=auth.uid()); return new; end $$;
create trigger checks_guard before insert or update on checks for each row execute function guard_check();
create function keep_household() returns trigger language plpgsql set search_path=public as $$ begin raise exception 'household cannot be changed'; end $$;
create trigger checks_keep before update on checks for each row when (old.household_id is distinct from new.household_id or old.item_id is distinct from new.item_id or old.day is distinct from new.day) execute function keep_household();
create function audit() returns trigger language plpgsql security definer set search_path=public as $$ declare r jsonb; begin
  r:=to_jsonb(case when tg_op='INSERT' then new else old end);
  insert into audit_log(household_id,actor,table_name,action,row_id,old_row) values((r->>'household_id')::uuid,auth.uid(),tg_table_name,tg_op,coalesce(r->>'id',r->>'user_id',r->>'household_id'),case when tg_op='INSERT' then null else r end); return null; end $$;
create trigger checks_audit after update or delete on checks for each row execute function audit();
create trigger items_audit after update or delete on checklist_items for each row execute function audit();
create trigger ref_audit after update or delete on reference_items for each row execute function audit();
create trigger profile_audit after update on profile for each row execute function audit();
create trigger entries_audit after update on entries for each row execute function audit();
create trigger members_audit after insert or update or delete on household_members for each row execute function audit();

alter table households enable row level security; alter table household_members enable row level security; alter table profile enable row level security; alter table reference_items enable row level security; alter table checklist_items enable row level security; alter table checks enable row level security; alter table entries enable row level security; alter table audit_log enable row level security; alter table household_secrets enable row level security; alter table guest_codes enable row level security;
create policy hh_read on households for select using (private.can_log(id));
create policy mem_read on household_members for select using (user_id=auth.uid() or private.is_owner(household_id) or private.is_guest(household_id));
create policy profile_read on profile for select using (private.can_log(household_id));
create policy profile_update on profile for update using (private.is_owner(household_id)) with check (private.is_owner(household_id));
create policy ref_read on reference_items for select using (private.can_log(household_id));
create policy ref_write on reference_items for all using (private.is_owner(household_id)) with check (private.is_owner(household_id));
create policy items_read on checklist_items for select using (private.can_log(household_id));
create policy items_write on checklist_items for all using (private.is_owner(household_id)) with check (private.is_owner(household_id));
create policy checks_read on checks for select using (private.can_log(household_id) and (private.is_owner(household_id) or day>=current_date-2));
create policy checks_ins on checks for insert with check (private.can_log(household_id) and exists(select 1 from checklist_items i where i.id=item_id and i.household_id=checks.household_id));
create policy checks_upd on checks for update using (private.can_log(household_id)) with check (private.can_log(household_id));
create policy entries_read on entries for select using (private.is_owner(household_id) or (private.is_guest(household_id) and occurred_at>now()-interval '48 hours'));
create policy entries_ins on entries for insert with check (private.can_log(household_id) and (by_user=auth.uid() or by_user is null));
create policy entries_void on entries for update using (private.is_owner(household_id)) with check (private.is_owner(household_id));
create policy audit_read on audit_log for select using (private.is_owner(household_id));
grant usage on schema public to authenticated;
revoke all on all tables in schema public from anon, authenticated;   -- household_secrets and guest_codes: no grants, no policies
grant select on households, household_members, profile, reference_items, checklist_items, checks, entries, audit_log to authenticated;
grant update(person_name,weight_alert_lbs,weight_alert_days,fluids_goal_cups,updated_at) on profile to authenticated;
grant insert,update,delete on reference_items, checklist_items to authenticated;
grant insert,update(status,note,updated_at) on checks to authenticated;
grant insert on entries to authenticated; grant update(voided_at,voided_by) on entries to authenticated;
revoke all on function create_household(text,text,text), add_member_by_email(uuid,text,text), seed_checklist(uuid) from public, anon;
grant execute on function create_household(text,text,text), add_member_by_email(uuid,text,text), seed_checklist(uuid) to authenticated;

create function create_guest_code(h uuid, days int default 7) returns jsonb language plpgsql security definer set search_path=public as $$ declare raw text; exp timestamptz; begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  if days is null or days<1 or days>365 then raise exception 'days must be 1 to 365'; end if;
  if (select count(*) from guest_codes where household_id=h and revoked_at is null and expires_at>now())>=5 then raise exception 'too many active codes; end caregiver access first'; end if;
  raw:=upper(substr(encode(sha256(convert_to(gen_random_uuid()::text||clock_timestamp()::text,'UTF8')),'hex'),1,12)); exp:=now()+make_interval(days=>days);
  insert into guest_codes(household_id,code_hash,created_by,expires_at) values(h,encode(sha256(convert_to(raw,'UTF8')),'hex'),auth.uid(),exp);
  return jsonb_build_object('code',substr(raw,1,4)||'-'||substr(raw,5,4)||'-'||substr(raw,9,4),'expires_at',exp); end $$;
create function redeem_guest_code(code text, guest_name text) returns uuid language plpgsql security definer set search_path=public as $$ declare gc guest_codes; nm text:=btrim(guest_name); begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists(select 1 from auth.users where id=auth.uid() and is_anonymous) then raise exception 'codes are for caregiver sessions only'; end if;
  if nm is null or char_length(nm) not between 1 and 40 then raise exception 'enter a name (1 to 40 characters)'; end if;
  select * into gc from guest_codes where code_hash=encode(sha256(convert_to(upper(regexp_replace(coalesce(code,''),'[^A-Za-z0-9]','','g')),'UTF8')),'hex') and revoked_at is null and expires_at>now();
  if not found then raise exception 'invalid or expired code'; end if;
  insert into household_members(household_id,user_id,display_name,role,expires_at) values(gc.household_id,auth.uid(),nm,'guest',gc.expires_at)
    on conflict (household_id,user_id) do update set expires_at=excluded.expires_at, display_name=excluded.display_name where household_members.role='guest';
  return gc.household_id; end $$;
create function guest_status(h uuid) returns jsonb language plpgsql security definer set search_path=public as $$ begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  return jsonb_build_object('active_codes',(select count(*) from guest_codes where household_id=h and revoked_at is null and expires_at>now()),
    'guests',coalesce((select jsonb_agg(jsonb_build_object('name',display_name,'expires_at',expires_at) order by display_name) from household_members where household_id=h and role='guest' and expires_at>now()),'[]'::jsonb)); end $$;
create function end_guest_access(h uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  if not private.is_owner(h) then raise exception 'owners only'; end if;
  update guest_codes set revoked_at=now() where household_id=h and revoked_at is null;
  update household_members set expires_at=now() where household_id=h and role='guest' and expires_at>now(); end $$;
revoke all on function create_guest_code(uuid,int), redeem_guest_code(text,text), guest_status(uuid), end_guest_access(uuid) from public, anon;
grant execute on function create_guest_code(uuid,int), redeem_guest_code(text,text), guest_status(uuid), end_guest_access(uuid) to authenticated;

-- Family PIN. The PIN is checked on the server; 5 wrong tries lock it for 15 minutes. Unlocking lasts 30 minutes.
create function set_pin(h uuid, pin text) returns void language plpgsql security definer set search_path=public as $$ declare s text; begin
  if not exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role='owner') then raise exception 'only a signed-in family account can set the PIN'; end if;
  if pin !~ '^[0-9]{4,8}$' then raise exception 'the PIN must be 4 to 8 digits'; end if;
  s:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
  insert into household_secrets(household_id,pin_salt,pin_hash,fails,locked_until) values(h,s,encode(sha256(convert_to(s||pin,'UTF8')),'hex'),0,null)
   on conflict (household_id) do update set pin_salt=excluded.pin_salt,pin_hash=excluded.pin_hash,fails=0,locked_until=null; end $$;
create function unlock_family(h uuid, pin text) returns jsonb language plpgsql security definer set search_path=public as $$ declare sec household_secrets; u timestamptz; n int; begin
  -- Wrong tries are RETURNED, not raised, so the counter survives (a raised error would roll it back).
  if not exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role='guest' and expires_at>now()) then raise exception 'this device is not set up for the household'; end if;
  select * into sec from household_secrets where household_id=h for update;
  if not found or sec.pin_hash is null then raise exception 'no family PIN has been set'; end if;
  if sec.locked_until is not null and sec.locked_until>now() then return jsonb_build_object('ok',false,'error','Too many wrong tries. Wait 15 minutes.','locked',true); end if;
  if encode(sha256(convert_to(sec.pin_salt||coalesce(pin,''),'UTF8')),'hex')<>sec.pin_hash then
    n:=sec.fails+1;
    if n>=5 then update household_secrets set fails=0, locked_until=now()+interval '15 minutes' where household_id=h; return jsonb_build_object('ok',false,'error','Too many wrong tries. Wait 15 minutes.','locked',true); end if;
    update household_secrets set fails=n where household_id=h; return jsonb_build_object('ok',false,'error','Wrong PIN.','left',5-n); end if;
  update household_secrets set fails=0, locked_until=null where household_id=h;
  u:=now()+interval '30 minutes'; update household_members set unlocked_until=u where household_id=h and user_id=auth.uid(); return jsonb_build_object('ok',true,'until',u); end $$;
create function lock_family(h uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  update household_members set unlocked_until=null where household_id=h and user_id=auth.uid() and role='guest'; end $$;
create function extend_unlock(h uuid) returns timestamptz language plpgsql security definer set search_path=public as $$ declare u timestamptz; begin
  update household_members set unlocked_until=now()+interval '30 minutes' where household_id=h and user_id=auth.uid() and role='guest' and unlocked_until>now() returning unlocked_until into u; return u; end $$;
revoke all on function set_pin(uuid,text), unlock_family(uuid,text), lock_family(uuid), extend_unlock(uuid) from public, anon;
grant execute on function set_pin(uuid,text), unlock_family(uuid,text), lock_family(uuid), extend_unlock(uuid) to authenticated;

revoke all on function audit(), guard_check(), guard_entry(), keep_household() from public, anon, authenticated;

-- The name shown on entries is the name on the device at that moment, so several caregivers can share one iPad.
create function set_my_name(h uuid, nm text) returns void language plpgsql security definer set search_path=public as $$ begin
  if nm is null or char_length(btrim(nm)) not between 1 and 40 then raise exception 'enter a name (1 to 40 characters)'; end if;
  update household_members set display_name=btrim(nm) where household_id=h and user_id=auth.uid() and (role='owner' or (role='guest' and expires_at>now())); end $$;
revoke all on function set_my_name(uuid,text) from public, anon; grant execute on function set_my_name(uuid,text) to authenticated;
