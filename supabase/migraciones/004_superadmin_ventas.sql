-- =====================================================================
-- 004 - Superadmin: planes y precios, pedidos (ventas), cuentas premium,
--       datos de pago, administradores y registro de actividad.
-- Ejecutar completo en: Supabase > SQL Editor > New query (despues de 001, 002 y 003).
--
-- Despues, para hacerte superadmin (una sola vez, con tu correo):
--   insert into public.superadmins (user_id)
--   select id from auth.users where email = 'TU_CORREO' on conflict do nothing;
--
-- Todo lo de administracion pasa por funciones que verifican es_superadmin():
-- desde el navegador nadie mas puede ver correos, pedidos ni cambiar planes.
-- =====================================================================

-- ---------------------------------------------------------------- superadmins
create table if not exists public.superadmins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  creado_en  timestamptz not null default now()
);
alter table public.superadmins enable row level security;
revoke all on public.superadmins from anon, authenticated;

create or replace function public.es_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (select 1 from superadmins where user_id = auth.uid());
$$;
grant execute on function public.es_superadmin() to anon, authenticated;

-- ---------------------------------------------------------------- planes (paquetes)
create table if not exists public.planes (
  id              text primary key check (id in ('gratis', 'plus', 'empresa')),
  nombre          text not null check (char_length(nombre) between 1 and 40),
  precio          numeric(10, 2) check (precio is null or precio >= 0),  -- null = "Proximamente"
  moneda          text not null default 'USD' check (char_length(moneda) between 1 and 8),
  resumen         text not null default '' check (char_length(resumen) <= 200),
  ventajas        text[] not null default '{}',
  max_mensajes    int check (max_mensajes is null or max_mensajes > 0),  -- null = sin limite
  especiales      boolean not null default false,                       -- decorados especiales
  marca           boolean not null default true,                        -- muestra "Hecho con NOVAMARK"
  dias_vigencia   int check (dias_vigencia is null or dias_vigencia > 0), -- null = no vence
  visible         boolean not null default true,                        -- se ofrece en la web
  orden           int not null default 0,
  actualizado_en  timestamptz not null default now()
);
alter table public.planes enable row level security;
drop policy if exists planes_leer on public.planes;
create policy planes_leer on public.planes for select using (true);
revoke insert, update, delete on public.planes from anon, authenticated;
grant select on public.planes to anon, authenticated;

insert into public.planes (id, nombre, precio, moneda, resumen, ventajas, max_mensajes, especiales, marca, dias_vigencia, visible, orden) values
  ('gratis', 'Gratis', 0, 'USD', 'Para probar y compartir con los tuyos.',
   array['Árbol 3D animado', '12 decorados básicos', 'Hasta 30 mensajes', 'Revisas cada mensaje antes de publicarlo'],
   30, false, true, null, true, 1),
  ('plus', 'Plus', null, 'USD', 'Para familias, grupos de amigos y equipos.',
   array['Todo lo del plan Gratis', 'Los 20 decorados, incluidos los especiales', 'Mensajes ilimitados', 'Sin marca NOVAMARK'],
   null, true, false, 365, true, 2),
  ('empresa', 'Empresa', null, 'USD', 'Para marcas que saludan a clientes y colaboradores.',
   array['Todo lo del plan Plus', 'Logo y colores de tu marca', 'Decorado con tu logo', 'Varios administradores'],
   null, true, false, 365, true, 3)
on conflict (id) do nothing;

-- el plan de cada arbol apunta a la tabla de planes y puede vencer
alter table public.arboles add column if not exists plan_hasta timestamptz;
alter table public.arboles drop constraint if exists arboles_plan_fk;
alter table public.arboles add constraint arboles_plan_fk foreign key (plan) references public.planes (id);

/** Plan que rige hoy: si vencio, vuelve a 'gratis'. */
create or replace function public.plan_vigente(p_plan text, p_hasta timestamptz)
returns text
language sql
stable
as $$
  select case when p_hasta is not null and p_hasta < now() then 'gratis' else p_plan end;
$$;

-- ---------------------------------------------------------------- datos de pago
create table if not exists public.ajustes_pago (
  id             int primary key default 1 check (id = 1),
  instrucciones  text not null default '',
  whatsapp       text not null default '',   -- solo digitos con codigo de pais, p. ej. 59170000000
  correo         text not null default '',
  actualizado_en timestamptz not null default now()
);
insert into public.ajustes_pago (id, instrucciones) values
  (1, 'Escríbenos por WhatsApp con tu código de pedido y te enviamos los datos para pagar por transferencia o QR. Activamos tu plan apenas confirmemos el pago.')
on conflict (id) do nothing;
alter table public.ajustes_pago enable row level security;
drop policy if exists ajustes_pago_leer on public.ajustes_pago;
create policy ajustes_pago_leer on public.ajustes_pago for select using (true);
revoke insert, update, delete on public.ajustes_pago from anon, authenticated;
grant select on public.ajustes_pago to anon, authenticated;

-- ---------------------------------------------------------------- pedidos (ventas)
create table if not exists public.pedidos (
  id          uuid primary key default gen_random_uuid(),
  codigo      text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  arbol_id    uuid references public.arboles (id) on delete set null,
  user_id     uuid references auth.users (id) on delete set null,
  plan_id     text not null references public.planes (id),
  monto       numeric(10, 2),
  moneda      text not null default 'USD',
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'pagado', 'cancelado', 'reembolsado')),
  metodo      text check (metodo is null or char_length(metodo) <= 40),
  referencia  text check (referencia is null or char_length(referencia) <= 120),
  notas       text check (notas is null or char_length(notas) <= 500),
  origen      text not null default 'dueno' check (origen in ('dueno', 'admin')),
  creado_en   timestamptz not null default now(),
  pagado_en   timestamptz,
  vence_en    timestamptz
);
create index if not exists pedidos_estado_idx on public.pedidos (estado, creado_en desc);
create index if not exists pedidos_arbol_idx on public.pedidos (arbol_id);
alter table public.pedidos enable row level security;
revoke all on public.pedidos from anon, authenticated;
grant select on public.pedidos to authenticated;
drop policy if exists pedidos_leer on public.pedidos;
create policy pedidos_leer on public.pedidos for select to authenticated
  using (user_id = auth.uid() or public.es_superadmin());

-- ---------------------------------------------------------------- registro de actividad
create table if not exists public.registro_admin (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete set null,
  accion     text not null,
  detalle    jsonb not null default '{}',
  creado_en  timestamptz not null default now()
);
alter table public.registro_admin enable row level security;
revoke all on public.registro_admin from anon, authenticated;

create or replace function public._anotar(p_accion text, p_detalle jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into registro_admin (user_id, accion, detalle) values (auth.uid(), p_accion, coalesce(p_detalle, '{}'));
$$;
revoke all on function public._anotar(text, jsonb) from public, anon, authenticated;

create or replace function public._exigir_superadmin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not es_superadmin() then
    raise exception 'solo superadmin' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public._exigir_superadmin() from public, anon, authenticated;

/** Aplica un plan a un arbol (usado al confirmar un pago y al cambiarlo a mano). */
create or replace function public._aplicar_plan(p_arbol uuid, p_plan text, p_hasta timestamptz)
returns void
language sql
security definer
set search_path = public
as $$
  update arboles set plan = p_plan, plan_hasta = case when p_plan = 'gratis' then null else p_hasta end
  where id = p_arbol;
$$;
revoke all on function public._aplicar_plan(uuid, text, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------- reglas de mensajes (limites desde la tabla planes)
create or replace function public.preparar_mensaje()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  modo  text;
  pl    planes%rowtype;
  niv   text;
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

  select nivel into niv from decorados where id = new.decorado_id;
  if niv = 'premium' and not coalesce(pl.especiales, false) and not exists (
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

-- =====================================================================
-- Funciones para el DUENO de un arbol
-- =====================================================================

/** El dueno pide un plan de pago: crea (o devuelve) su pedido pendiente para ese arbol. */
create or replace function public.solicitar_plan(p_arbol uuid, p_plan text)
returns public.pedidos
language plpgsql
security definer
set search_path = public
as $$
declare
  pl  planes%rowtype;
  ped pedidos%rowtype;
begin
  if auth.uid() is null then
    raise exception 'inicia sesion';
  end if;
  if not exists (select 1 from arboles where id = p_arbol and owner_id = auth.uid()) then
    raise exception 'no eres el dueno de este arbol';
  end if;
  select * into pl from planes where id = p_plan;
  if pl.id is null or pl.id = 'gratis' or not pl.visible or pl.precio is null then
    raise exception 'plan no disponible';
  end if;

  select * into ped from pedidos where arbol_id = p_arbol and estado = 'pendiente' order by creado_en desc limit 1;
  if ped.id is not null then
    if ped.plan_id = p_plan then
      return ped;
    end if;
    update pedidos set estado = 'cancelado', notas = coalesce(notas || ' · ', '') || 'Cambió de plan' where id = ped.id;
  end if;

  insert into pedidos (arbol_id, user_id, plan_id, monto, moneda, origen)
  values (p_arbol, auth.uid(), pl.id, pl.precio, pl.moneda, 'dueno')
  returning * into ped;
  return ped;
end;
$$;
revoke all on function public.solicitar_plan(uuid, text) from public, anon;
grant execute on function public.solicitar_plan(uuid, text) to authenticated;

/** El dueno cancela su pedido pendiente. */
create or replace function public.cancelar_mi_pedido(p_pedido uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update pedidos set estado = 'cancelado'
  where id = p_pedido and user_id = auth.uid() and estado = 'pendiente';
  if not found then
    raise exception 'pedido no encontrado';
  end if;
end;
$$;
revoke all on function public.cancelar_mi_pedido(uuid) from public, anon;
grant execute on function public.cancelar_mi_pedido(uuid) to authenticated;

-- =====================================================================
-- Funciones del SUPERADMIN
-- =====================================================================

create or replace function public.admin_resumen()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r jsonb;
begin
  perform _exigir_superadmin();
  select jsonb_build_object(
    'arboles', (select count(*) from arboles),
    'cuentas', (select count(distinct owner_id) from arboles where owner_id is not null),
    'mensajes', (select count(*) from mensajes),
    'mensajes_semana', (select count(*) from mensajes where creado_en > now() - interval '7 days'),
    'por_plan', (select coalesce(jsonb_object_agg(p, n), '{}') from (
        select plan_vigente(plan, plan_hasta) p, count(*) n from arboles group by 1) x),
    'pedidos_pendientes', (select count(*) from pedidos where estado = 'pendiente'),
    'ingresos', (select coalesce(jsonb_object_agg(moneda, total), '{}') from (
        select moneda, sum(monto) total from pedidos where estado = 'pagado' group by moneda) x),
    'ingresos_mes', (select coalesce(jsonb_object_agg(moneda, total), '{}') from (
        select moneda, sum(monto) total from pedidos
        where estado = 'pagado' and pagado_en >= date_trunc('month', now()) group by moneda) x),
    'vencen_pronto', (select count(*) from arboles
        where plan <> 'gratis' and plan_hasta between now() and now() + interval '15 days')
  ) into r;
  return r;
end;
$$;

create or replace function public.admin_arboles(p_buscar text default '', p_limite int default 100)
returns table (
  id uuid, slug text, titulo text, owner_id uuid, correo text,
  plan text, plan_vigente text, plan_hasta timestamptz,
  mensajes bigint, desbloqueados text[], creado_en timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  q text := '%' || lower(btrim(coalesce(p_buscar, ''))) || '%';
begin
  perform _exigir_superadmin();
  return query
    select a.id, a.slug, a.titulo, a.owner_id, u.email::text,
           a.plan, plan_vigente(a.plan, a.plan_hasta), a.plan_hasta,
           (select count(*) from mensajes m where m.arbol_id = a.id),
           coalesce((select array_agg(d.decorado_id order by d.decorado_id) from arbol_decorados d where d.arbol_id = a.id), '{}'),
           a.creado_en
    from arboles a
    left join auth.users u on u.id = a.owner_id
    where lower(a.slug) like q or lower(a.titulo) like q or lower(coalesce(u.email, '')) like q
    order by a.creado_en desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

create or replace function public.admin_cambiar_plan(p_arbol uuid, p_plan text, p_hasta timestamptz, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform _exigir_superadmin();
  if not exists (select 1 from planes where id = p_plan) then
    raise exception 'plan no disponible';
  end if;
  if not exists (select 1 from arboles where id = p_arbol) then
    raise exception 'arbol inexistente';
  end if;
  perform _aplicar_plan(p_arbol, p_plan, p_hasta);
  perform _anotar('cambiar_plan', jsonb_build_object('arbol', p_arbol, 'plan', p_plan, 'hasta', p_hasta, 'nota', p_nota));
end;
$$;

create or replace function public.admin_decorado(p_arbol uuid, p_decorado text, p_activar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform _exigir_superadmin();
  if p_activar then
    insert into arbol_decorados (arbol_id, decorado_id) values (p_arbol, p_decorado) on conflict do nothing;
  else
    delete from arbol_decorados where arbol_id = p_arbol and decorado_id = p_decorado;
  end if;
  perform _anotar(case when p_activar then 'regalar_decorado' else 'quitar_decorado' end,
                  jsonb_build_object('arbol', p_arbol, 'decorado', p_decorado));
end;
$$;

create or replace function public.admin_pedidos(p_estado text default null, p_limite int default 200)
returns table (
  id uuid, codigo text, estado text, plan_id text, monto numeric, moneda text,
  metodo text, referencia text, notas text, origen text,
  creado_en timestamptz, pagado_en timestamptz, vence_en timestamptz,
  arbol_id uuid, slug text, titulo text, correo text
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  perform _exigir_superadmin();
  return query
    select p.id, p.codigo, p.estado, p.plan_id, p.monto, p.moneda,
           p.metodo, p.referencia, p.notas, p.origen,
           p.creado_en, p.pagado_en, p.vence_en,
           p.arbol_id, a.slug, a.titulo, u.email::text
    from pedidos p
    left join arboles a on a.id = p.arbol_id
    left join auth.users u on u.id = coalesce(p.user_id, a.owner_id)
    where p_estado is null or p.estado = p_estado
    order by (p.estado = 'pendiente') desc, p.creado_en desc
    limit least(greatest(coalesce(p_limite, 200), 1), 1000);
end;
$$;

/** Venta registrada por el admin (pago por fuera, cortesia...). Si p_pagado, activa el plan. */
create or replace function public.admin_crear_pedido(
  p_slug text, p_plan text, p_monto numeric, p_moneda text,
  p_metodo text default null, p_referencia text default null, p_notas text default null,
  p_pagado boolean default true, p_hasta timestamptz default null
)
returns public.pedidos
language plpgsql
security definer
set search_path = public
as $$
declare
  a   arboles%rowtype;
  pl  planes%rowtype;
  ped pedidos%rowtype;
  fin timestamptz;
begin
  perform _exigir_superadmin();
  select * into a from arboles where slug = lower(btrim(p_slug));
  if a.id is null then
    raise exception 'arbol inexistente';
  end if;
  select * into pl from planes where id = p_plan;
  if pl.id is null or pl.id = 'gratis' then
    raise exception 'plan no disponible';
  end if;
  fin := coalesce(p_hasta, case when pl.dias_vigencia is null then null else now() + make_interval(days => pl.dias_vigencia) end);

  insert into pedidos (arbol_id, user_id, plan_id, monto, moneda, estado, metodo, referencia, notas, origen, pagado_en, vence_en)
  values (a.id, a.owner_id, pl.id, coalesce(p_monto, pl.precio), coalesce(nullif(btrim(p_moneda), ''), pl.moneda),
          case when p_pagado then 'pagado' else 'pendiente' end,
          nullif(btrim(p_metodo), ''), nullif(btrim(p_referencia), ''), nullif(btrim(p_notas), ''), 'admin',
          case when p_pagado then now() end, case when p_pagado then fin end)
  returning * into ped;

  if p_pagado then
    perform _aplicar_plan(a.id, pl.id, fin);
  end if;
  perform _anotar('crear_pedido', jsonb_build_object('pedido', ped.codigo, 'arbol', a.slug, 'plan', pl.id, 'monto', ped.monto, 'pagado', p_pagado));
  return ped;
end;
$$;

/**
 * Cambia el estado de un pedido.
 *  pagado:      activa el plan en el arbol (vence segun dias_vigencia del plan o p_hasta)
 *  reembolsado: si el arbol tenia ese plan por este pedido, vuelve a gratis
 *  cancelado:   solo pedidos pendientes
 */
create or replace function public.admin_marcar_pedido(
  p_pedido uuid, p_estado text,
  p_metodo text default null, p_referencia text default null, p_notas text default null,
  p_hasta timestamptz default null
)
returns public.pedidos
language plpgsql
security definer
set search_path = public
as $$
declare
  ped pedidos%rowtype;
  pl  planes%rowtype;
  fin timestamptz;
begin
  perform _exigir_superadmin();
  select * into ped from pedidos where id = p_pedido for update;
  if ped.id is null then
    raise exception 'pedido no encontrado';
  end if;
  if p_estado not in ('pagado', 'cancelado', 'reembolsado') then
    raise exception 'estado invalido';
  end if;
  if p_estado = 'pagado' and ped.estado not in ('pendiente', 'cancelado') then
    raise exception 'el pedido ya esta %', ped.estado;
  end if;
  if p_estado = 'cancelado' and ped.estado <> 'pendiente' then
    raise exception 'solo se cancelan pedidos pendientes';
  end if;
  if p_estado = 'reembolsado' and ped.estado <> 'pagado' then
    raise exception 'solo se reembolsan pedidos pagados';
  end if;

  update pedidos set
    estado     = p_estado,
    metodo     = coalesce(nullif(btrim(p_metodo), ''), metodo),
    referencia = coalesce(nullif(btrim(p_referencia), ''), referencia),
    notas      = coalesce(nullif(btrim(p_notas), ''), notas)
  where id = ped.id;

  if p_estado = 'pagado' then
    select * into pl from planes where id = ped.plan_id;
    fin := coalesce(p_hasta, case when pl.dias_vigencia is null then null else now() + make_interval(days => pl.dias_vigencia) end);
    update pedidos set pagado_en = now(), vence_en = fin where id = ped.id;
    if ped.arbol_id is not null then
      perform _aplicar_plan(ped.arbol_id, ped.plan_id, fin);
    end if;
  elsif p_estado = 'reembolsado' and ped.arbol_id is not null then
    update arboles set plan = 'gratis', plan_hasta = null
    where id = ped.arbol_id and plan = ped.plan_id;
  end if;

  perform _anotar('pedido_' || p_estado, jsonb_build_object('pedido', ped.codigo, 'plan', ped.plan_id, 'monto', ped.monto));
  select * into ped from pedidos where id = ped.id;
  return ped;
end;
$$;

create or replace function public.admin_guardar_plan(
  p_id text, p_nombre text, p_precio numeric, p_moneda text, p_resumen text, p_ventajas text[],
  p_max_mensajes int, p_especiales boolean, p_marca boolean, p_dias_vigencia int, p_visible boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform _exigir_superadmin();
  update planes set
    nombre = btrim(p_nombre),
    precio = case when p_id = 'gratis' then 0 else p_precio end,
    moneda = upper(btrim(p_moneda)),
    resumen = btrim(coalesce(p_resumen, '')),
    ventajas = coalesce(p_ventajas, '{}'),
    max_mensajes = p_max_mensajes,
    especiales = p_especiales,
    marca = p_marca,
    dias_vigencia = case when p_id = 'gratis' then null else p_dias_vigencia end,
    visible = case when p_id = 'gratis' then true else p_visible end,
    actualizado_en = now()
  where id = p_id;
  if not found then
    raise exception 'plan no disponible';
  end if;
  perform _anotar('guardar_plan', jsonb_build_object('plan', p_id, 'precio', p_precio, 'moneda', p_moneda));
end;
$$;

create or replace function public.admin_guardar_ajustes(p_instrucciones text, p_whatsapp text, p_correo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform _exigir_superadmin();
  update ajustes_pago set
    instrucciones = left(btrim(coalesce(p_instrucciones, '')), 1500),
    whatsapp = regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g'),
    correo = left(btrim(coalesce(p_correo, '')), 120),
    actualizado_en = now()
  where id = 1;
  perform _anotar('guardar_ajustes_pago', '{}');
end;
$$;

create or replace function public.admin_listar_admins()
returns table (user_id uuid, correo text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  perform _exigir_superadmin();
  return query
    select s.user_id, u.email::text, s.creado_en
    from superadmins s left join auth.users u on u.id = s.user_id
    order by s.creado_en;
end;
$$;

create or replace function public.admin_agregar_admin(p_correo text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid;
begin
  perform _exigir_superadmin();
  select id into uid from auth.users where lower(email) = lower(btrim(p_correo));
  if uid is null then
    raise exception 'esa persona aun no tiene cuenta';
  end if;
  insert into superadmins (user_id) values (uid) on conflict do nothing;
  perform _anotar('agregar_admin', jsonb_build_object('correo', lower(btrim(p_correo))));
end;
$$;

create or replace function public.admin_quitar_admin(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform _exigir_superadmin();
  if p_user = auth.uid() then
    raise exception 'no puedes quitarte a ti mismo';
  end if;
  delete from superadmins where user_id = p_user;
  perform _anotar('quitar_admin', jsonb_build_object('user', p_user));
end;
$$;

create or replace function public.admin_registro(p_limite int default 100)
returns table (id bigint, correo text, accion text, detalle jsonb, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  perform _exigir_superadmin();
  return query
    select r.id, u.email::text, r.accion, r.detalle, r.creado_en
    from registro_admin r left join auth.users u on u.id = r.user_id
    order by r.id desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

-- solo usuarios con sesion pueden llamar a las funciones de admin (y ellas exigen superadmin)
do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_resumen()', 'admin_arboles(text, int)', 'admin_cambiar_plan(uuid, text, timestamptz, text)',
    'admin_decorado(uuid, text, boolean)', 'admin_pedidos(text, int)',
    'admin_crear_pedido(text, text, numeric, text, text, text, text, boolean, timestamptz)',
    'admin_marcar_pedido(uuid, text, text, text, text, timestamptz)',
    'admin_guardar_plan(text, text, numeric, text, text, text[], int, boolean, boolean, int, boolean)',
    'admin_guardar_ajustes(text, text, text)', 'admin_listar_admins()', 'admin_agregar_admin(text)',
    'admin_quitar_admin(uuid)', 'admin_registro(int)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
