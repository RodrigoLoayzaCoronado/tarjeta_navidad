-- =====================================================================
-- 006 - Regalos bajo el arbol.
-- Ejecutar completo en: Supabase > SQL Editor > New query (despues de 005).
--
-- El visitante toca un regalo del arbol y le escribe al dueno por WhatsApp.
-- El pago ocurre fuera de la web (QR del banco). Cuando el dueno lo confirma,
-- registra el regalo en su panel y aparece una figura bajo el arbol.
--
--   Copo de Nieve (gratis)  hasta 2 regalos
--   Trineo Magico (plus)    hasta 12
--   Estrella Polar (empresa) hasta 25
-- =====================================================================

-- ---------------------------------------------------------------- limite por paquete
alter table public.planes add column if not exists max_regalos int check (max_regalos is null or max_regalos >= 0);
update public.planes set max_regalos = case id when 'gratis' then 2 when 'plus' then 12 when 'empresa' then 25 end
where max_regalos is null;

-- se anade la ventaja al texto de cada paquete (solo si aun no menciona regalos)
update public.planes set ventajas = ventajas || array[
  case id when 'gratis' then 'Hasta 2 regalos bajo el árbol'
          when 'plus' then 'Hasta 12 regalos bajo el árbol'
          else 'Hasta 25 regalos bajo el árbol' end]
where not exists (select 1 from unnest(ventajas) v where v ilike '%regalo%');

-- ---------------------------------------------------------------- configuracion del dueno
alter table public.arboles add column if not exists regalos_activos boolean not null default false;
-- nombre que ve el visitante: "¿Quieres hacerle un regalo a Melani?"
alter table public.arboles add column if not exists regalos_nombre text not null default ''
  check (char_length(regalos_nombre) <= 40);

-- El WhatsApp del dueno va aparte: no se lee con el arbol ni viaja por Realtime.
create table if not exists public.arbol_whatsapp (
  arbol_id       uuid primary key references public.arboles (id) on delete cascade,
  whatsapp       text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  actualizado_en timestamptz not null default now()
);
alter table public.arbol_whatsapp enable row level security;
revoke all on public.arbol_whatsapp from anon, authenticated;
grant select on public.arbol_whatsapp to authenticated;
drop policy if exists arbol_whatsapp_dueno on public.arbol_whatsapp;
create policy arbol_whatsapp_dueno on public.arbol_whatsapp for select to authenticated
  using (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));

-- ---------------------------------------------------------------- regalos
create table if not exists public.regalos (
  id             uuid primary key default gen_random_uuid(),
  arbol_id       uuid not null references public.arboles (id) on delete cascade,
  de             text not null check (char_length(de) between 1 and 40),
  monto          numeric(12, 2) check (monto is null or (monto >= 0 and monto <= 1000000)),
  moneda         text not null default 'BOB' check (moneda ~ '^[A-Z]{3}$'),
  mostrar_monto  boolean not null default false,
  agradecimiento text not null default '' check (char_length(agradecimiento) <= 200),
  figura         text not null,
  creado_en      timestamptz not null default now()
);
create index if not exists regalos_arbol_idx on public.regalos (arbol_id, creado_en);

alter table public.regalos enable row level security;
-- los visitantes leen con regalos_de(): asi el monto oculto no sale de la base
revoke all on public.regalos from anon, authenticated;
grant select, insert, update, delete on public.regalos to authenticated;

drop policy if exists regalos_dueno_leer on public.regalos;
create policy regalos_dueno_leer on public.regalos for select to authenticated
  using (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));
drop policy if exists regalos_dueno_crear on public.regalos;
create policy regalos_dueno_crear on public.regalos for insert to authenticated
  with check (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));
drop policy if exists regalos_dueno_editar on public.regalos;
create policy regalos_dueno_editar on public.regalos for update to authenticated
  using (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()))
  with check (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));
drop policy if exists regalos_dueno_borrar on public.regalos;
create policy regalos_dueno_borrar on public.regalos for delete to authenticated
  using (exists (select 1 from public.arboles a where a.id = arbol_id and a.owner_id = auth.uid()));

-- figuras disponibles (deben coincidir con src/lib/regalos.ts)
create or replace function public._figura_valida(f text)
returns boolean
language sql
immutable
as $$
  select f = any (array[
    'caja_roja', 'caja_azul', 'caja_verde', 'caja_dorada', 'caja_morada', 'caja_rosa', 'caja_alta',
    'osito', 'duende', 'llama', 'muneco', 'pinguino'
  ]);
$$;

create or replace function public.preparar_regalo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  limite int;
begin
  new.de := btrim(new.de);
  new.agradecimiento := btrim(coalesce(new.agradecimiento, ''));
  new.moneda := upper(btrim(coalesce(new.moneda, 'BOB')));
  if char_length(new.de) = 0 then
    raise exception 'falta el nombre de quien regala';
  end if;
  if not _figura_valida(new.figura) then
    raise exception 'figura de regalo invalida';
  end if;
  if tg_op = 'INSERT' then
    new.creado_en := now();
    select p.max_regalos into limite
    from arboles a join planes p on p.id = plan_vigente(a.plan, a.plan_hasta)
    where a.id = new.arbol_id;
    if limite is not null and (select count(*) from regalos where arbol_id = new.arbol_id) >= limite then
      raise exception 'limite de regalos del paquete';
    end if;
  else
    new.arbol_id := old.arbol_id;
    new.creado_en := old.creado_en;
  end if;
  return new;
end;
$$;

drop trigger if exists regalos_preparar on public.regalos;
create trigger regalos_preparar before insert or update on public.regalos
  for each row execute function public.preparar_regalo();

-- ---------------------------------------------------------------- funciones publicas
-- Regalos visibles de un arbol (monto solo si el dueno eligio mostrarlo).
create or replace function public.regalos_de(p_arbol uuid)
returns table (id uuid, de text, monto numeric, moneda text, mostrar_monto boolean, agradecimiento text, figura text, creado_en timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.de, case when r.mostrar_monto then r.monto end, r.moneda, r.mostrar_monto, r.agradecimiento, r.figura, r.creado_en
  from regalos r
  where r.arbol_id = p_arbol
  order by r.creado_en;
$$;
revoke all on function public.regalos_de(uuid) from public;
grant execute on function public.regalos_de(uuid) to anon, authenticated;

-- WhatsApp para regalar: solo si el dueno activo los regalos.
create or replace function public.whatsapp_regalo(p_arbol uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select w.whatsapp
  from arboles a join arbol_whatsapp w on w.arbol_id = a.id
  where a.id = p_arbol and a.regalos_activos;
$$;
revoke all on function public.whatsapp_regalo(uuid) from public;
grant execute on function public.whatsapp_regalo(uuid) to anon, authenticated;

-- El dueno activa o desactiva los regalos y guarda su WhatsApp.
create or replace function public.configurar_regalos(p_arbol uuid, p_activo boolean, p_whatsapp text, p_nombre text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  numero text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
begin
  if not exists (select 1 from arboles where id = p_arbol and owner_id = auth.uid()) then
    raise exception 'no eres el dueno de este arbol';
  end if;
  if numero <> '' and numero !~ '^[0-9]{8,15}$' then
    raise exception 'whatsapp invalido';
  end if;
  if p_activo and numero = '' then
    raise exception 'whatsapp invalido';
  end if;
  if numero = '' then
    delete from arbol_whatsapp where arbol_id = p_arbol;
  else
    insert into arbol_whatsapp (arbol_id, whatsapp) values (p_arbol, numero)
    on conflict (arbol_id) do update set whatsapp = excluded.whatsapp, actualizado_en = now();
  end if;
  update arboles set regalos_activos = p_activo, regalos_nombre = left(btrim(coalesce(p_nombre, '')), 40)
  where id = p_arbol;
end;
$$;
revoke all on function public.configurar_regalos(uuid, boolean, text, text) from public, anon;
grant execute on function public.configurar_regalos(uuid, boolean, text, text) to authenticated;

-- ---------------------------------------------------------------- superadmin
create or replace function public.admin_guardar_regalos_plan(p_id text, p_max int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform _exigir_superadmin();
  if p_max is not null and p_max < 0 then
    raise exception 'limite invalido';
  end if;
  update planes set max_regalos = p_max, actualizado_en = now() where id = p_id;
  if not found then
    raise exception 'plan no disponible';
  end if;
  perform _anotar('guardar_regalos_plan', jsonb_build_object('plan', p_id, 'max_regalos', p_max));
end;
$$;
revoke all on function public.admin_guardar_regalos_plan(text, int) from public, anon;
grant execute on function public.admin_guardar_regalos_plan(text, int) to authenticated;

notify pgrst, 'reload schema';
