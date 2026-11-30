-- Parte 1 de la red social: cada quien tiene su perfil (@usuario) y sus propias reseñas.
-- Correr después de esquema.sql. Se puede correr varias veces.
-- La tabla duenos ahora significa "moderadores": pueden borrar reseñas y fotos de cualquiera.

create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  usuario text not null check (usuario ~ '^[A-Za-z0-9_]{3,20}$'),
  nombre text not null default '',
  creado timestamptz not null default now()
);
create unique index if not exists perfiles_usuario_unico on public.perfiles (lower(usuario));

grant select on public.perfiles to anon, authenticated;
grant insert, update on public.perfiles to authenticated;
grant all on public.perfiles to service_role;
alter table public.perfiles enable row level security;

drop policy if exists "ver perfiles" on public.perfiles;
create policy "ver perfiles" on public.perfiles for select to anon, authenticated using (true);
drop policy if exists "crear mi perfil" on public.perfiles;
create policy "crear mi perfil" on public.perfiles for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "cambiar mi perfil" on public.perfiles;
create policy "cambiar mi perfil" on public.perfiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Cada reseña es de quien la escribió
alter table public.resenas add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.resenas alter column user_id set default auth.uid();
create index if not exists resenas_user_id on public.resenas (user_id);

drop policy if exists "dueño agrega" on public.resenas;
drop policy if exists "dueño cambia" on public.resenas;
drop policy if exists "dueño borra" on public.resenas;
drop policy if exists "agrego las mías" on public.resenas;
create policy "agrego las mías" on public.resenas for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.perfiles p where p.id = (select auth.uid())));
drop policy if exists "cambio las mías" on public.resenas;
create policy "cambio las mías" on public.resenas for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "borro las mías (o modero)" on public.resenas;
create policy "borro las mías (o modero)" on public.resenas for delete to authenticated
using (user_id = (select auth.uid()) or (select public.es_dueno()));

-- Fotos: cada quien en su carpeta <user_id>/...
drop policy if exists "dueño sube portadas" on storage.objects;
drop policy if exists "dueño cambia portadas" on storage.objects;
drop policy if exists "dueño borra portadas" on storage.objects;
drop policy if exists "subo a mi carpeta" on storage.objects;
create policy "subo a mi carpeta" on storage.objects for insert to authenticated
with check (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "cambio mi carpeta" on storage.objects;
create policy "cambio mi carpeta" on storage.objects for update to authenticated
using (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "borro de mi carpeta (o modero)" on storage.objects;
create policy "borro de mi carpeta (o modero)" on storage.objects for delete to authenticated
using (bucket_id = 'portadas' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.es_dueno())));
