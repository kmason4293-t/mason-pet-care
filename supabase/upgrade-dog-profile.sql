-- v0.10.0: dog profile lists (favorites and food likes / dislikes / never-give). Run once.
alter table public.dogs add column favorites text[] not null default '{}' check (cardinality(favorites)<=20 and char_length(array_to_string(favorites,'|'))<=900);
alter table public.dogs add column food_likes text[] not null default '{}' check (cardinality(food_likes)<=20 and char_length(array_to_string(food_likes,'|'))<=900);
alter table public.dogs add column food_dislikes text[] not null default '{}' check (cardinality(food_dislikes)<=20 and char_length(array_to_string(food_dislikes,'|'))<=900);
alter table public.dogs add column food_avoid text[] not null default '{}' check (cardinality(food_avoid)<=20 and char_length(array_to_string(food_avoid,'|'))<=900);
