-- Guest access (v4). Run once on an existing v3 database. Fresh installs get this from schema.sql.
-- A guest is a temporary, anonymous-session member who can log care and see the last 48 hours only.

alter table household_members add column expires_at timestamptz;
alter table household_members drop constraint household_members_role_check;
alter table household_members add constraint household_members_role_check check (role in ('owner','caregiver','guest'));
alter table household_members add constraint guest_has_expiry check (role<>'guest' or expires_at is not null);

create table guest_codes(id uuid primary key default gen_random_uuid(), household_id uuid not null references households on delete cascade, code_hash text not null unique, created_by uuid not null references auth.users, created_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz);
create index on guest_codes(household_id); create index on guest_codes(created_by);
alter table guest_codes enable row level security;          -- no policies: only the functions below can touch it
revoke all on guest_codes from anon, authenticated;

-- is_member now means "owner or caregiver" only, so every existing policy keeps excluding guests.
create or replace function private.is_member(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role in ('owner','caregiver')) $$;
create function private.is_guest(h uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from household_members where household_id=h and user_id=auth.uid() and role='guest' and expires_at>now()) $$;
revoke all on function private.is_guest(uuid) from public, anon, authenticated; grant execute on function private.is_guest(uuid) to authenticated;

drop policy hh_read on households;       create policy hh_read on households for select using (private.is_member(id) or private.is_guest(id));
drop policy mem_read on household_members; create policy mem_read on household_members for select using (private.is_member(household_id) or private.is_guest(household_id));
drop policy dogs_read on dogs;           create policy dogs_read on dogs for select using (private.is_member(household_id) or private.is_guest(household_id));
drop policy ev_read on care_events;      create policy ev_read on care_events for select using (private.is_member(household_id) or (private.is_guest(household_id) and occurred_at > now() - interval '48 hours'));
drop policy ev_insert on care_events;    create policy ev_insert on care_events for insert with check ((private.is_member(household_id) or private.is_guest(household_id)) and caregiver_id=(select auth.uid()));
drop policy corr_read on event_corrections; create policy corr_read on event_corrections for select using (exists(select 1 from care_events e where e.id=event_id and (private.is_member(e.household_id) or (private.is_guest(e.household_id) and e.occurred_at > now() - interval '48 hours'))));
drop policy corr_insert on event_corrections; create policy corr_insert on event_corrections for insert with check (corrected_by=(select auth.uid()) and exists(select 1 from care_events e where e.id=event_id and (private.is_member(e.household_id) or (private.is_guest(e.household_id) and e.caregiver_id=(select auth.uid())))));

create or replace function create_household(hname text, my_name text) returns uuid language plpgsql security definer set search_path=public as $$ declare h uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists(select 1 from auth.users where id=auth.uid() and is_anonymous) then raise exception 'guests cannot create households'; end if;
  insert into households(name) values(hname) returning id into h;
  insert into household_members(household_id,user_id,display_name,role) values(h,auth.uid(),my_name,'owner'); return h; end $$;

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
