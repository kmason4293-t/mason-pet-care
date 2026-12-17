-- v0.8.0: each dog has its own set of daily meals (Breakfast, Lunch, Dinner).
-- Already applied to the hosted project as migration "dog_meal_routines". Run once.
alter table public.dogs add column meals text[] not null default array['Breakfast','Dinner']::text[];
alter table public.dogs add constraint dogs_meals_valid check (meals <@ array['Breakfast','Lunch','Dinner','Snack']::text[] and cardinality(meals) <= 4);
-- Optional, to match the household's previous setup:
-- update public.dogs set meals = array['Breakfast']::text[] where name in ('Willow','Huckleberry');
