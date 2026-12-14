-- Instalacion nueva: ejecuta este archivo y luego, en orden, supabase/migraciones/001_*.sql a 007_*.sql.
-- ATENCION: no lo vuelvas a ejecutar en una base que ya tiene las migraciones (reinstala reglas viejas).
-- Si ya paso, ejecuta supabase/migraciones/007_reparar_mensajes.sql.
-- =====================================================================
-- Arbol de mensajes navidenos - esquema Supabase
-- Ejecutar completo en: Supabase > SQL Editor > New query.
-- Es idempotente en lo posible (create ... if not exists / or replace).
-- =====================================================================

-- ---------------------------------------------------------------- tablas
create table if not exists public.arboles (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  titulo      text not null check (char_length(titulo) between 1 and 80),
  owner_id    uuid references auth.users (id) on delete set null,
  nivel       int  not null default 1,                       -- mejoras del arbol (fase 2)
  moderacion  text not null default 'previa' check (moderacion in ('previa', 'instantanea')),
  creado_en   timestamptz not null default now()
);

create table if not exists public.decorados (
  id      text primary key,
  nombre  text not null,
  orden   int  not null,
  nivel   text not null default 'basico' check (nivel in ('basico', 'premium'))
);

-- decorados premium desbloqueados por arbol
create table if not exists public.arbol_decorados (
  arbol_id     uuid not null references public.arboles (id) on delete cascade,
  decorado_id  text not null references public.decorados (id) on delete cascade,
  primary key (arbol_id, decorado_id)
);

create table if not exists public.mensajes (
  id           uuid primary key default gen_random_uuid(),
  arbol_id     uuid not null references public.arboles (id) on delete cascade,
  decorado_id  text not null references public.decorados (id),
  slot         int  not null default 0,
  nombre       text not null check (char_length(btrim(nombre)) between 1 and 40),
  avatar_url   text check (avatar_url is null or char_length(avatar_url) <= 500),
  texto        text not null check (char_length(btrim(texto)) between 1 and 280),
  autor_id     uuid references auth.users (id) on delete set null,
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'oculto')),
  creado_en    timestamptz not null default now()
);
create index if not exists mensajes_arbol_idx on public.mensajes (arbol_id, creado_en);

-- ---------------------------------------------------------------- reglas al insertar
-- El cliente no decide estado, slot ni autor; y no puede usar decorados bloqueados.
create or replace function public.preparar_mensaje()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  modo  text;
  niv   text;
begin
  select moderacion into modo from arboles where id = new.arbol_id;
  if modo is null then
    raise exception 'arbol inexistente';
  end if;

  select nivel into niv from decorados where id = new.decorado_id;
  if niv = 'premium' and not exists (
    select 1 from arbol_decorados where arbol_id = new.arbol_id and decorado_id = new.decorado_id
  ) then
    raise exception 'decorado bloqueado para este arbol';
  end if;

  -- limite simple anti-spam. Con sesion: 5 por minuto por persona. Sin sesion todos
  -- comparten autor_id nulo, asi que el tope es para el conjunto de anonimos del arbol.
  if auth.uid() is not null then
    if (select count(*) from mensajes
        where arbol_id = new.arbol_id and autor_id = auth.uid()
          and creado_en > now() - interval '1 minute') >= 5 then
      raise exception 'demasiados mensajes, intenta en un minuto';
    end if;
  elsif (select count(*) from mensajes
         where arbol_id = new.arbol_id and autor_id is null
           and creado_en > now() - interval '1 minute') >= 30 then
    raise exception 'demasiados mensajes, intenta en un minuto';
  end if;

  new.estado    := case when modo = 'instantanea' then 'aprobado' else 'pendiente' end;
  new.slot      := (select count(*) from mensajes where arbol_id = new.arbol_id);
  new.autor_id  := auth.uid();
  new.nombre    := btrim(new.nombre);
  new.texto     := btrim(new.texto);
  new.creado_en := now();
  return new;
end;
$$;

drop trigger if exists mensajes_preparar on public.mensajes;
create trigger mensajes_preparar
  before insert on public.mensajes
  for each row execute function public.preparar_mensaje();

-- ---------------------------------------------------------------- seguridad (RLS)
alter table public.arboles         enable row level security;
alter table public.decorados       enable row level security;
alter table public.arbol_decorados enable row level security;
alter table public.mensajes        enable row level security;

-- Lectura publica de arboles, catalogo y desbloqueos
drop policy if exists arboles_leer on public.arboles;
create policy arboles_leer on public.arboles for select using (true);
drop policy if exists decorados_leer on public.decorados;
create policy decorados_leer on public.decorados for select using (true);
drop policy if exists arbol_decorados_leer on public.arbol_decorados;
create policy arbol_decorados_leer on public.arbol_decorados for select using (true);

-- El dueno solo puede cambiar titulo y modo de moderacion (no su nivel ni el dueno)
revoke update on public.arboles from anon, authenticated;
grant update (titulo, moderacion) on public.arboles to authenticated;
drop policy if exists arboles_dueno_editar on public.arboles;
create policy arboles_dueno_editar on public.arboles for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Mensajes: visitantes ven aprobados; el dueno ve todos
drop policy if exists mensajes_leer on public.mensajes;
create policy mensajes_leer on public.mensajes for select using (
  estado = 'aprobado'
  or exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid())
);

-- Cualquiera puede dejar un mensaje (el trigger aplica las reglas)
drop policy if exists mensajes_crear on public.mensajes;
create policy mensajes_crear on public.mensajes for insert to anon, authenticated with check (true);

-- El dueno modera: solo puede cambiar el estado, y borrar
revoke update on public.mensajes from anon, authenticated;
grant update (estado) on public.mensajes to authenticated;
drop policy if exists mensajes_dueno_moderar on public.mensajes;
create policy mensajes_dueno_moderar on public.mensajes for update to authenticated
  using (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()))
  with check (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));
drop policy if exists mensajes_dueno_borrar on public.mensajes;
create policy mensajes_dueno_borrar on public.mensajes for delete to authenticated
  using (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));

-- ---------------------------------------------------------------- tiempo real
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mensajes'
  ) then
    alter publication supabase_realtime add table public.mensajes;
  end if;
end $$;

-- ---------------------------------------------------------------- fotos de perfil
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatares_subir on storage.objects;
create policy avatares_subir on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'avatares');

-- ---------------------------------------------------------------- catalogo
insert into public.decorados (id, nombre, orden, nivel) values
  ('bola_roja', 'Bola roja', 1, 'basico'),
  ('bola_azul', 'Bola azul', 2, 'basico'),
  ('campana', 'Campana', 3, 'basico'),
  ('baston', 'Bastón de caramelo', 4, 'basico'),
  ('copo', 'Copo de nieve', 5, 'basico'),
  ('galleta', 'Galleta de jengibre', 6, 'premium'),
  ('muneco', 'Muñeco de nieve', 7, 'premium'),
  ('papa_noel', 'Papá Noel', 8, 'premium'),
  ('reno', 'Reno', 9, 'premium'),
  ('pinguino', 'Pingüino', 10, 'premium'),
  ('calcetin', 'Calcetín', 11, 'basico'),
  ('regalo', 'Regalo', 12, 'basico'),
  ('sobre', 'Sobre', 13, 'basico'),
  ('guantes', 'Guantes', 14, 'basico'),
  ('lazo', 'Lazo', 15, 'basico'),
  ('acebo', 'Acebo', 16, 'basico'),
  ('pina', 'Piña', 17, 'basico'),
  ('casita', 'Casita de jengibre', 18, 'premium'),
  ('chocolate', 'Chocolate caliente', 19, 'premium'),
  ('caballito', 'Caballito de madera', 20, 'premium')
on conflict (id) do update set nombre = excluded.nombre, orden = excluded.orden, nivel = excluded.nivel;

-- ---------------------------------------------------------------- arbol de NOVAMARK
insert into public.arboles (slug, titulo, moderacion)
values ('novamark', 'El árbol de NOVAMARK', 'previa')
on conflict (slug) do nothing;

-- NOVAMARK tiene todos los decorados premium desbloqueados
insert into public.arbol_decorados (arbol_id, decorado_id)
select a.id, d.id from public.arboles a cross join public.decorados d
where a.slug = 'novamark' and d.nivel = 'premium'
on conflict do nothing;

-- ---------------------------------------------------------------- asignar dueno
-- Despues de iniciar sesion una vez con Google en el sitio, ejecutar (con el correo del dueno):
--   update public.arboles set owner_id = (select id from auth.users where email = 'CORREO_DEL_DUENO')
--   where slug = 'novamark';
