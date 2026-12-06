create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'SUV',
  price bigint,
  transmission text,
  fuel text,
  mileage text,
  media jsonb not null default '[]'::jsonb,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.vehicles enable row level security;

grant usage on schema public to anon, authenticated;
grant select on table public.vehicles to anon;
grant select, insert, update, delete on table public.vehicles to authenticated;

drop policy if exists "Public can read available vehicles" on public.vehicles;
create policy "Public can read available vehicles"
  on public.vehicles
  for select
  to anon
  using (is_available = true);

drop policy if exists "Admins can read vehicles" on public.vehicles;
create policy "Admins can read vehicles"
  on public.vehicles
  for select
  to authenticated
  using (auth.uid() is not null);

drop policy if exists "Admins can insert vehicles" on public.vehicles;
create policy "Admins can insert vehicles"
  on public.vehicles
  for insert
  to authenticated
  with check (auth.uid() is not null);

drop policy if exists "Admins can update vehicles" on public.vehicles;
create policy "Admins can update vehicles"
  on public.vehicles
  for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

drop policy if exists "Admins can delete vehicles" on public.vehicles;
create policy "Admins can delete vehicles"
  on public.vehicles
  for delete
  to authenticated
  using (auth.uid() is not null);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-media',
  'vehicle-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read vehicle media" on storage.objects;
create policy "Public can read vehicle media"
  on storage.objects
  for select
  to anon
  using (bucket_id = 'vehicle-media');

drop policy if exists "Admins can upload vehicle media" on storage.objects;
create policy "Admins can upload vehicle media"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'vehicle-media'
    and auth.uid() is not null
  );

drop policy if exists "Admins can update vehicle media" on storage.objects;
create policy "Admins can update vehicle media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'vehicle-media' and auth.uid() is not null)
  with check (bucket_id = 'vehicle-media' and auth.uid() is not null);

drop policy if exists "Admins can delete vehicle media" on storage.objects;
create policy "Admins can delete vehicle media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'vehicle-media' and auth.uid() is not null);
