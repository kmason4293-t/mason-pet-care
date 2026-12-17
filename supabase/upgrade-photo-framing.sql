-- v0.9.0: remember how each dog's photo is positioned and zoomed (the stored photo itself is never cropped).
-- Already applied to the hosted project as migration "dog_photo_framing". Run once.
alter table public.dogs add column photo_x int not null default 50 check (photo_x between 0 and 100);
alter table public.dogs add column photo_y int not null default 50 check (photo_y between 0 and 100);
alter table public.dogs add column photo_zoom numeric(3,2) not null default 1 check (photo_zoom between 1 and 3);
