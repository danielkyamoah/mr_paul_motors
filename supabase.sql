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

create policy "Public can read available vehicles"
  on public.vehicles for select
  to anon
  using (is_available = true);

create policy "Admins can manage vehicles"
  on public.vehicles for all
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

insert into storage.buckets (id, name, public)
values ('vehicle-media', 'vehicle-media', true)
on conflict (id) do update set public = true;

create policy "Public can read vehicle media"
  on storage.objects for select
  to anon
  using (bucket_id = 'vehicle-media');

create policy "Admins can upload vehicle media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'vehicle-media');

create policy "Admins can update vehicle media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'vehicle-media')
  with check (bucket_id = 'vehicle-media');

create policy "Admins can delete vehicle media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'vehicle-media');
