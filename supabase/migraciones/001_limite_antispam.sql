-- 001: limite anti-spam correcto para visitantes sin sesion + limpieza de mensajes de prueba.
-- Ejecutar una vez en Supabase > SQL Editor.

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

-- Mensajes que dejo la prueba automatica (todos con este nombre)
delete from public.mensajes where nombre = 'Prueba (borrar)';
