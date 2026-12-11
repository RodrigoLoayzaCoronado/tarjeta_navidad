-- 002: producto multi-arbol. Cada cliente crea su arbol; el dueno paga el plan.
-- Ejecutar una vez en Supabase > SQL Editor (despues de 001).

-- ---------------------------------------------------------------- plan del arbol
alter table public.arboles add column if not exists plan text not null default 'gratis';
alter table public.arboles drop constraint if exists arboles_plan_check;
alter table public.arboles add constraint arboles_plan_check check (plan in ('gratis', 'plus', 'empresa'));
create index if not exists arboles_owner_idx on public.arboles (owner_id);

-- El arbol de ejemplo de NOVAMARK tiene todo
update public.arboles set plan = 'empresa' where slug = 'novamark';

-- El dueno sigue pudiendo editar solo titulo y moderacion (el plan lo cambia el pago/admin)
revoke update on public.arboles from anon, authenticated;
grant update (titulo, moderacion) on public.arboles to authenticated;

-- ---------------------------------------------------------------- crear arbol
-- Lo llama el cliente con sesion iniciada. Valida el link y crea el arbol a su nombre.
create or replace function public.crear_arbol(p_slug text, p_titulo text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  s text := lower(btrim(p_slug));
  t text := btrim(p_titulo);
begin
  if auth.uid() is null then
    raise exception 'inicia sesion para crear tu arbol';
  end if;
  if s !~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$' then
    raise exception 'link invalido: usa de 3 a 40 letras, numeros o guiones';
  end if;
  if s in ('crear', 'a', 'api', 'admin', 'login', 'entrar', 'registro', 'planes', 'precios',
           'ayuda', 'soporte', 'novamark', 'demo', 'ejemplo', 'www', 'app') then
    raise exception 'ese link esta reservado, prueba otro';
  end if;
  if char_length(t) not between 1 and 80 then
    raise exception 'el nombre del arbol debe tener entre 1 y 80 caracteres';
  end if;
  if (select count(*) from arboles where owner_id = auth.uid()) >= 3 then
    raise exception 'ya tienes 3 arboles, el maximo por cuenta';
  end if;
  if exists (select 1 from arboles where slug = s) then
    raise exception 'ese link ya esta en uso, prueba otro';
  end if;

  insert into arboles (slug, titulo, owner_id, plan) values (s, t, auth.uid(), 'gratis');
  return s;
end;
$$;

revoke all on function public.crear_arbol(text, text) from public, anon;
grant execute on function public.crear_arbol(text, text) to authenticated;

-- ---------------------------------------------------------------- reglas al insertar mensajes
-- Igual que antes, mas: plan gratis con tope de 30 mensajes y decorados especiales
-- disponibles en los planes de pago.
create or replace function public.preparar_mensaje()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  modo text;
  pl   text;
  niv  text;
begin
  select moderacion, plan into modo, pl from arboles where id = new.arbol_id;
  if modo is null then
    raise exception 'arbol inexistente';
  end if;

  if pl = 'gratis' and (select count(*) from mensajes where arbol_id = new.arbol_id) >= 30 then
    raise exception 'arbol lleno';
  end if;

  select nivel into niv from decorados where id = new.decorado_id;
  if niv = 'premium' and pl = 'gratis' and not exists (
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
  return new;
end;
$$;

-- Fotos de perfil: maximo 512 KB (ya configurado en el bucket). Sin cambios aqui.
