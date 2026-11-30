-- Parte 2: reseñas privadas (solo las ve quien las escribió). Se puede correr varias veces.
alter table public.resenas add column if not exists privada boolean not null default false;

drop policy if exists "leer reseñas" on public.resenas;
create policy "leer reseñas" on public.resenas for select to anon, authenticated
using (not privada or user_id = (select auth.uid()));
