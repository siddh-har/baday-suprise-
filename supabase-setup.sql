create table if not exists public.site_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.site_content (
  id text primary key check (id = 'site-content'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_media (
  id text primary key,
  object_path text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.site_admins enable row level security;
alter table public.site_content enable row level security;
alter table public.site_media enable row level security;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.site_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.site_content, public.site_media to anon, authenticated;
grant insert, update, delete on public.site_content, public.site_media to authenticated;

drop policy if exists "Anyone can read site content" on public.site_content;
create policy "Anyone can read site content"
  on public.site_content for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert site content" on public.site_content;
create policy "Admins can insert site content"
  on public.site_content for insert
  to authenticated
  with check (public.is_site_admin());

drop policy if exists "Admins can update site content" on public.site_content;
create policy "Admins can update site content"
  on public.site_content for update
  to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

drop policy if exists "Admins can delete site content" on public.site_content;
create policy "Admins can delete site content"
  on public.site_content for delete
  to authenticated
  using (public.is_site_admin());

drop policy if exists "Anyone can read media metadata" on public.site_media;
create policy "Anyone can read media metadata"
  on public.site_media for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert media metadata" on public.site_media;
create policy "Admins can insert media metadata"
  on public.site_media for insert
  to authenticated
  with check (public.is_site_admin());

drop policy if exists "Admins can update media metadata" on public.site_media;
create policy "Admins can update media metadata"
  on public.site_media for update
  to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

drop policy if exists "Admins can delete media metadata" on public.site_media;
create policy "Admins can delete media metadata"
  on public.site_media for delete
  to authenticated
  using (public.is_site_admin());

insert into storage.buckets (id, name, public, file_size_limit)
values ('birthday-media', 'birthday-media', true, 26214400)
on conflict (id) do update
set public = true, file_size_limit = 26214400;

drop policy if exists "Anyone can read birthday media" on storage.objects;
create policy "Anyone can read birthday media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'birthday-media');

drop policy if exists "Admins can upload birthday media" on storage.objects;
create policy "Admins can upload birthday media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'birthday-media' and public.is_site_admin());

drop policy if exists "Admins can update birthday media" on storage.objects;
create policy "Admins can update birthday media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'birthday-media' and public.is_site_admin())
  with check (bucket_id = 'birthday-media' and public.is_site_admin());

drop policy if exists "Admins can delete birthday media" on storage.objects;
create policy "Admins can delete birthday media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'birthday-media' and public.is_site_admin());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_content'
  ) then
    execute 'alter publication supabase_realtime add table public.site_content';
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_media'
  ) then
    execute 'alter publication supabase_realtime add table public.site_media';
  end if;
end
$$;

-- After creating the admin user in Supabase Authentication, replace the email
-- below and run this grant separately:
-- insert into public.site_admins (user_id)
-- select id from auth.users where email = 'admin@example.com'
-- on conflict (user_id) do nothing;
