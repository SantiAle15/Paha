-- Parte 3: seguir, me gusta y comentarios. Se puede correr varias veces.
-- Todo pide tener perfil (@usuario) y respeta las reseñas privadas: lo que no puedes ver, no lo puedes tocar.

-- ¿Puedo ver esta reseña? (pública, o mía)
create or replace function public.puedo_ver_resena(rid text) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.resenas r where r.id = rid and (not r.privada or r.user_id = auth.uid())) $$;
grant execute on function public.puedo_ver_resena(text) to anon, authenticated;

-- ---------- Seguir ----------
create table if not exists public.seguidores (
  seguidor uuid not null references public.perfiles (id) on delete cascade,
  seguido uuid not null references public.perfiles (id) on delete cascade,
  creado timestamptz not null default now(),
  primary key (seguidor, seguido),
  check (seguidor <> seguido)
);
create index if not exists seguidores_seguido on public.seguidores (seguido);
grant select on public.seguidores to anon, authenticated;
grant insert, delete on public.seguidores to authenticated;
grant all on public.seguidores to service_role;
alter table public.seguidores enable row level security;
drop policy if exists "ver seguidores" on public.seguidores;
create policy "ver seguidores" on public.seguidores for select to anon, authenticated using (true);
drop policy if exists "sigo yo" on public.seguidores;
create policy "sigo yo" on public.seguidores for insert to authenticated with check (seguidor = (select auth.uid()));
drop policy if exists "dejo de seguir yo" on public.seguidores;
create policy "dejo de seguir yo" on public.seguidores for delete to authenticated using (seguidor = (select auth.uid()));

-- ---------- Me gusta ----------
create table if not exists public.me_gusta (
  user_id uuid not null references public.perfiles (id) on delete cascade,
  resena_id text not null references public.resenas (id) on delete cascade,
  creado timestamptz not null default now(),
  primary key (user_id, resena_id)
);
create index if not exists me_gusta_resena on public.me_gusta (resena_id);
grant select on public.me_gusta to anon, authenticated;
grant insert, delete on public.me_gusta to authenticated;
grant all on public.me_gusta to service_role;
alter table public.me_gusta enable row level security;
drop policy if exists "ver me gusta" on public.me_gusta;
create policy "ver me gusta" on public.me_gusta for select to anon, authenticated using (public.puedo_ver_resena(resena_id));
drop policy if exists "doy me gusta" on public.me_gusta;
create policy "doy me gusta" on public.me_gusta for insert to authenticated
with check (user_id = (select auth.uid()) and public.puedo_ver_resena(resena_id));
drop policy if exists "quito mi me gusta" on public.me_gusta;
create policy "quito mi me gusta" on public.me_gusta for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- Comentarios ----------
create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  resena_id text not null references public.resenas (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 500),
  creado timestamptz not null default now()
);
create index if not exists comentarios_resena on public.comentarios (resena_id, creado);
grant select on public.comentarios to anon, authenticated;
grant insert, delete on public.comentarios to authenticated;
grant all on public.comentarios to service_role;
alter table public.comentarios enable row level security;
drop policy if exists "ver comentarios" on public.comentarios;
create policy "ver comentarios" on public.comentarios for select to anon, authenticated using (public.puedo_ver_resena(resena_id));
drop policy if exists "comento yo" on public.comentarios;
create policy "comento yo" on public.comentarios for insert to authenticated
with check (user_id = (select auth.uid()) and public.puedo_ver_resena(resena_id));
-- Borra quien lo escribió, el dueño de la reseña, o un moderador
drop policy if exists "borrar comentario" on public.comentarios;
create policy "borrar comentario" on public.comentarios for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (select 1 from public.resenas r where r.id = resena_id and r.user_id = (select auth.uid()))
  or (select public.es_dueno())
);
