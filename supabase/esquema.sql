-- Archivo·Sag0: esquema de la base de datos en Supabase.
-- Cualquiera puede LEER las reseñas (la página es pública); solo los dueños pueden escribir.
-- Se puede correr varias veces sin romper nada.

create table if not exists public.resenas (
  id text primary key,
  tipo text not null check (tipo in ('movie', 'serie', 'book', 'game', 'manga', 'vinyl')),
  titulo text not null,
  autor text not null default '',
  anio int,
  estrellas int not null default 0 check (estrellas between 0 and 5),
  color text not null,
  tinta text not null,
  estado text not null check (estado in ('Terminado', 'En progreso', 'En pausa', 'Abandonado', 'Pendiente')),
  opinion text not null default '',
  anio_archivo int not null,
  progreso real not null default 0 check (progreso between 0 and 1),
  nota text not null default '',
  cap text not null default '',
  donde text not null default '',
  fecha text not null default '',
  tambien_en text[] not null default '{}',
  consola text,
  lomo_ancho int,
  lomo_alto int,
  portada text,
  enlace text,
  temporadas int[],
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

-- Quiénes pueden editar (se agrega a mano el usuario del dueño)
create table if not exists public.duenos (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.es_dueno() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.duenos where user_id = auth.uid()) $$;

create or replace function public.tocar_actualizado() returns trigger
language plpgsql set search_path = ''
as $$ begin new.actualizado = now(); return new; end $$;

drop trigger if exists resenas_actualizado on public.resenas;
create trigger resenas_actualizado before update on public.resenas
for each row execute function public.tocar_actualizado();

-- Permisos de tabla (los proyectos nuevos de Supabase ya no los dan solos);
-- quién puede hacer qué fila por fila lo deciden las políticas de abajo
grant usage on schema public to anon, authenticated, service_role;
grant select on public.resenas to anon, authenticated;
grant insert, update, delete on public.resenas to authenticated;
grant select on public.duenos to authenticated;
grant all on public.resenas, public.duenos to service_role;
grant execute on function public.es_dueno() to anon, authenticated;

alter table public.resenas enable row level security;
alter table public.duenos enable row level security;

drop policy if exists "leer reseñas" on public.resenas;
create policy "leer reseñas" on public.resenas for select to anon, authenticated using (true);

drop policy if exists "dueño agrega" on public.resenas;
create policy "dueño agrega" on public.resenas for insert to authenticated with check ((select public.es_dueno()));

drop policy if exists "dueño cambia" on public.resenas;
create policy "dueño cambia" on public.resenas for update to authenticated using ((select public.es_dueno())) with check ((select public.es_dueno()));

drop policy if exists "dueño borra" on public.resenas;
create policy "dueño borra" on public.resenas for delete to authenticated using ((select public.es_dueno()));

drop policy if exists "verme como dueño" on public.duenos;
create policy "verme como dueño" on public.duenos for select to authenticated using (user_id = (select auth.uid()));

-- Fotos subidas: públicas para ver, solo el dueño sube o borra
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dueño sube portadas" on storage.objects;
create policy "dueño sube portadas" on storage.objects for insert to authenticated
with check (bucket_id = 'portadas' and (select public.es_dueno()));

drop policy if exists "dueño cambia portadas" on storage.objects;
create policy "dueño cambia portadas" on storage.objects for update to authenticated
using (bucket_id = 'portadas' and (select public.es_dueno()));

drop policy if exists "dueño borra portadas" on storage.objects;
create policy "dueño borra portadas" on storage.objects for delete to authenticated
using (bucket_id = 'portadas' and (select public.es_dueno()));
