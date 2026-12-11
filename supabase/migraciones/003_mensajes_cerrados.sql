-- =====================================================================
-- 003 - Mensajes cerrados hasta Navidad
-- Ejecutar completo en: Supabase > SQL Editor > New query (despues de 001 y 002).
--
-- Un mensaje "cerrado" cuelga en el arbol con el nombre y la foto de quien lo envia,
-- pero su texto se guarda aparte (mensajes_cerrados) y la base solo lo entrega a partir
-- de abre_en (25 de diciembre, 00:00 en la hora de quien lo envio). Ni el dueno del arbol
-- ni nadie puede leerlo antes: tampoco por la API ni por el tiempo real, porque esa
-- tabla no se publica en Realtime y en "mensajes" solo queda un candado.
-- =====================================================================

alter table public.mensajes add column if not exists cerrado boolean not null default false;
alter table public.mensajes add column if not exists abre_en timestamptz;

create table if not exists public.mensajes_cerrados (
  mensaje_id  uuid primary key
              references public.mensajes (id) on delete cascade
              deferrable initially deferred,   -- se inserta desde el trigger, antes que el mensaje
  texto       text not null check (char_length(btrim(texto)) between 1 and 280)
);

alter table public.mensajes_cerrados enable row level security;

-- Solo se puede leer cuando el mensaje esta publicado y ya llego su fecha.
drop policy if exists mensajes_cerrados_leer on public.mensajes_cerrados;
create policy mensajes_cerrados_leer on public.mensajes_cerrados for select using (
  exists (
    select 1 from public.mensajes m
    where m.id = mensaje_id and m.estado = 'aprobado' and m.abre_en is not null and now() >= m.abre_en
  )
);
-- Nadie escribe directo: solo el trigger (security definer).
revoke insert, update, delete on public.mensajes_cerrados from anon, authenticated;
grant select on public.mensajes_cerrados to anon, authenticated;

-- ---------------------------------------------------------------- reglas al insertar
create or replace function public.preparar_mensaje()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  modo   text;
  niv    text;
  plan_a text;
  dia    date;
begin
  select moderacion, plan into modo, plan_a from arboles where id = new.arbol_id;
  if modo is null then
    raise exception 'arbol inexistente';
  end if;

  -- plan gratis: hasta 30 mensajes
  if plan_a = 'gratis' and (select count(*) from mensajes where arbol_id = new.arbol_id) >= 30 then
    raise exception 'arbol lleno';
  end if;

  -- decorados premium: con plan pagado o desbloqueados para este arbol
  select nivel into niv from decorados where id = new.decorado_id;
  if niv = 'premium' and plan_a = 'gratis' and not exists (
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

  if new.cerrado then
    -- 25 de diciembre a las 00:00 en cualquier zona horaria cae entre el 24 y el 25 en UTC
    if new.abre_en is null or new.abre_en <= now() or new.abre_en > now() + interval '366 days' then
      raise exception 'fecha de apertura invalida';
    end if;
    dia := (new.abre_en at time zone 'utc')::date;
    if extract(month from dia) <> 12 or extract(day from dia) not in (24, 25) then
      raise exception 'fecha de apertura invalida';
    end if;
    if char_length(new.texto) not between 1 and 280 then
      raise exception 'mensaje invalido';
    end if;
    insert into mensajes_cerrados (mensaje_id, texto) values (new.id, new.texto);
    new.texto := '🔒';
  else
    new.abre_en := null;
  end if;
  return new;
end;
$$;

-- el cliente no puede cambiar cerrado/abre_en despues (solo el estado, como antes)
revoke update on public.mensajes from anon, authenticated;
grant update (estado) on public.mensajes to authenticated;
