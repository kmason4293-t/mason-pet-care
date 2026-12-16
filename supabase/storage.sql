-- Private dog photos. Object path must be '<household_uuid>/<filename>'. Run after schema.sql in the Supabase SQL editor.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('dog-photos','dog-photos',false,5242880,array['image/jpeg','image/png','image/webp','image/heic']) on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['image/jpeg','image/png','image/webp','image/heic'];
create function public.photo_household(path text) returns uuid language sql immutable set search_path=public as $$ select case when split_part(path,'/',1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(path,'/',1)::uuid end $$;
create policy photos_read on storage.objects for select to authenticated using (bucket_id='dog-photos' and public.photo_household(name) is not null and private.is_member(public.photo_household(name)));
create policy photos_insert on storage.objects for insert to authenticated with check (bucket_id='dog-photos' and public.photo_household(name) is not null and private.is_member(public.photo_household(name)));
create policy photos_delete on storage.objects for delete to authenticated using (bucket_id='dog-photos' and public.photo_household(name) is not null and private.is_member(public.photo_household(name)));
revoke all on function public.photo_household(text) from public, anon;
grant execute on function public.photo_household(text) to authenticated;
