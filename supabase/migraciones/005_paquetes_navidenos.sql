-- =====================================================================
-- 005 - Paquetes navidenos: cada plan tiene su propia lista de decorados.
-- Ejecutar completo en: Supabase > SQL Editor > New query (despues de 004).
--
--   Copo de Nieve  (gratis)   5 decorados clasicos      hasta 15 mensajes
--   Trineo Magico  (plus)     12 decorados clasicos     hasta 50 mensajes
--   Estrella Polar (empresa)  los 20, con especiales    hasta 110 mensajes
--
-- Los precios NO se tocan: se mantienen los que hayas puesto en /admin.
-- Los ids internos (gratis, plus, empresa) no cambian; solo los nombres visibles.
-- =====================================================================

-- null = todos los decorados del catalogo
alter table public.planes add column if not exists decorados text[];

update public.planes set
  nombre = 'Copo de Nieve',
  resumen = 'Para probar y compartir con los tuyos.',
  ventajas = array['Árbol 3D animado', '5 decorados clásicos', 'Hasta 15 mensajes', 'Mensajes cerrados hasta Navidad'],
  max_mensajes = 15,
  decorados = array['bola_roja', 'bola_azul', 'campana', 'baston', 'copo'],
  especiales = false,
  marca = true,
  actualizado_en = now()
where id = 'gratis';

update public.planes set
  nombre = 'Trineo Mágico',
  resumen = 'Para familias y grupos de amigos.',
  ventajas = array['Todo lo de Copo de Nieve', '12 decorados clásicos', 'Hasta 50 mensajes', 'Sin la marca NOVAMARK'],
  max_mensajes = 50,
  decorados = array['bola_roja', 'bola_azul', 'campana', 'baston', 'copo', 'calcetin',
                    'regalo', 'sobre', 'guantes', 'lazo', 'acebo', 'pina'],
  especiales = false,
  marca = false,
  actualizado_en = now()
where id = 'plus';

update public.planes set
  nombre = 'Estrella Polar',
  resumen = 'Para equipos, empresas y grandes celebraciones.',
  ventajas = array['Todo lo de Trineo Mágico', 'Los 20 decorados, incluidos los especiales', 'Hasta 110 mensajes', 'Sin la marca NOVAMARK'],
  max_mensajes = 110,
  decorados = null,
  especiales = true,
  marca = false,
  actualizado_en = now()
where id = 'empresa';

-- ---------------------------------------------------------------- reglas de mensajes
-- Igual que en 004, pero el decorado debe estar en la lista del plan (o regalado al arbol).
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

-- ---------------------------------------------------------------- editar planes (ahora con decorados)
drop function if exists public.admin_guardar_plan(text, text, numeric, text, text, text[], int, boolean, boolean, int, boolean);

create or replace function public.admin_guardar_plan(
  p_id text, p_nombre text, p_precio numeric, p_moneda text, p_resumen text, p_ventajas text[],
  p_max_mensajes int, p_decorados text[], p_marca boolean, p_dias_vigencia int, p_visible boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  lista text[];
begin
  perform _exigir_superadmin();
  -- solo ids del catalogo, sin repetir; null = todos
  if p_decorados is not null then
    select coalesce(array_agg(d.id order by d.orden), '{}') into lista
    from decorados d where d.id = any (p_decorados);
    if cardinality(lista) = 0 then
      raise exception 'elige al menos un decorado';
    end if;
    if cardinality(lista) = (select count(*) from decorados) then
      lista := null;
    end if;
  end if;

  update planes set
    nombre = btrim(p_nombre),
    precio = case when p_id = 'gratis' then 0 else p_precio end,
    moneda = upper(btrim(p_moneda)),
    resumen = btrim(coalesce(p_resumen, '')),
    ventajas = coalesce(p_ventajas, '{}'),
    max_mensajes = p_max_mensajes,
    decorados = lista,
    especiales = lista is null or exists (select 1 from decorados d where d.nivel = 'premium' and d.id = any (lista)),
    marca = p_marca,
    dias_vigencia = case when p_id = 'gratis' then null else p_dias_vigencia end,
    visible = case when p_id = 'gratis' then true else p_visible end,
    actualizado_en = now()
  where id = p_id;
  if not found then
    raise exception 'plan no disponible';
  end if;
  perform _anotar('guardar_plan', jsonb_build_object('plan', p_id, 'precio', p_precio, 'moneda', p_moneda,
                  'mensajes', p_max_mensajes, 'decorados', coalesce(cardinality(lista), (select count(*) from decorados))));
end;
$$;
revoke all on function public.admin_guardar_plan(text, text, numeric, text, text, text[], int, text[], boolean, int, boolean) from public, anon;
grant execute on function public.admin_guardar_plan(text, text, numeric, text, text, text[], int, text[], boolean, int, boolean) to authenticated;

-- ---------------------------------------------------------------- compatibilidad
-- La version anterior del sitio envia p_especiales en vez de p_decorados.
-- Se mantiene para que guardar no falle mientras se publica el codigo nuevo:
-- especiales = true -> todos los decorados; false -> conserva la lista actual sin los especiales.
create or replace function public.admin_guardar_plan(
  p_id text, p_nombre text, p_precio numeric, p_moneda text, p_resumen text, p_ventajas text[],
  p_max_mensajes int, p_especiales boolean, p_marca boolean, p_dias_vigencia int, p_visible boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actual text[];
  lista  text[];
begin
  if p_especiales then
    lista := null;
  else
    select p.decorados into actual from planes p where p.id = p_id;
    select coalesce(array_agg(d.id order by d.orden), '{}') into lista
    from decorados d
    where d.nivel <> 'premium' and (actual is null or d.id = any (actual));
  end if;
  perform public.admin_guardar_plan(p_id, p_nombre, p_precio, p_moneda, p_resumen, p_ventajas,
                                    p_max_mensajes, lista, p_marca, p_dias_vigencia, p_visible);
end;
$$;
revoke all on function public.admin_guardar_plan(text, text, numeric, text, text, text[], int, boolean, boolean, int, boolean) from public, anon;
grant execute on function public.admin_guardar_plan(text, text, numeric, text, text, text[], int, boolean, boolean, int, boolean) to authenticated;

-- que la API vea las funciones nuevas de inmediato
notify pgrst, 'reload schema';
