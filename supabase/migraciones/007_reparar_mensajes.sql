-- =====================================================================
-- 007 - Repara la regla de mensajes (preparar_mensaje).
-- Ejecutar completo en: Supabase > SQL Editor > New query.
--
-- Usala si aparece "Ese decorado no esta disponible en este arbol" en un
-- paquete que si lo incluye. Pasa cuando schema.sql se vuelve a ejecutar
-- sobre una base existente: reinstala la version inicial de esta funcion
-- (sin paquetes, sin limites por plan y sin mensajes cerrados).
-- Se puede ejecutar varias veces.
-- =====================================================================

create or replace function public.preparar_mensaje()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  modo  text;
  pl    planes%rowtype;
  dia   date;
begin
  select a.moderacion into modo from arboles a where a.id = new.arbol_id;
  if modo is null then
    raise exception 'arbol inexistente';
  end if;
  select p.* into pl from arboles a join planes p on p.id = plan_vigente(a.plan, a.plan_hasta) where a.id = new.arbol_id;

  if pl.max_mensajes is not null and (select count(*) from mensajes where arbol_id = new.arbol_id) >= pl.max_mensajes then
    raise exception 'arbol lleno';
  end if;

  if pl.decorados is not null and not (new.decorado_id = any (pl.decorados)) and not exists (
    select 1 from arbol_decorados where arbol_id = new.arbol_id and decorado_id = new.decorado_id
  ) then
    raise exception 'decorado bloqueado para este arbol';
  end if;

  -- anti-spam. Con sesion: 5 por minuto por persona. Sin sesion: 30 por minuto por arbol.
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

  -- mensajes cerrados hasta Navidad (migracion 003)
  if new.cerrado then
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

drop trigger if exists mensajes_preparar on public.mensajes;
create trigger mensajes_preparar before insert on public.mensajes
  for each row execute function public.preparar_mensaje();

-- comprobacion: debe devolver "ok"
select case when prosrc like '%pl.decorados%' and prosrc like '%mensajes_cerrados%' then 'ok' else 'revisar' end as estado
from pg_proc where proname = 'preparar_mensaje' and pronamespace = 'public'::regnamespace;
