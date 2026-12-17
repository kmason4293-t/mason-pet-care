-- v0.7.0: allow the "Accident" activity (vomit, urine, stool or diarrhea indoors).
-- Already applied to the hosted project as migration "accident_activity". Safe to run once.
alter table public.care_events drop constraint care_events_activity_check;
alter table public.care_events add constraint care_events_activity_check check (activity in ('Feed','Water','Bathroom','Walk','Medication','Comfort','Behavior','Mobility','Accident','Grooming','Memory','Other'));
