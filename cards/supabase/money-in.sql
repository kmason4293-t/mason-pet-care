-- Any money coming in, not just gig pay. Run after subscriptions.sql. name = where it came from.
alter table public.gig_pay add column name text check (name is null or (char_length(btrim(name)) between 1 and 80 and regexp_replace(name,'[ -]','','g') !~ '[0-9]{7,}'));
create policy gp_edit on public.gig_pay for update to authenticated using (private.sees_cards(household_id)) with check (private.sees_cards(household_id));
grant insert(name), update(owner_id,name,amount,hold,paid_on) on public.gig_pay to authenticated;
