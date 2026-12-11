/**
 * Repositorio con Supabase (Postgres + Storage + Auth Google + Realtime).
 * Las reglas de acceso viven en la base (RLS y triggers de supabase/schema.sql):
 * el cliente no puede aprobar, elegir slot ni usar decorados bloqueados.
 */
import { WHATSAPP_VENTAS } from "../contacto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { aInfoPlan, IDS_PLANES, type InfoPlan, type Plan, PLANES, planVigente } from "../planes";
import type { AjustesPago, Arbol, Mensaje, Pedido, Regalo, Sesion } from "../tipos";
import type { AdminApi, ArbolAdmin, EventoMensaje, Repo } from "./tipos";

interface FilaMensaje {
  id: string;
  arbol_id: string;
  decorado_id: string;
  slot: number;
  nombre: string;
  avatar_url: string | null;
  texto: string;
  estado: Mensaje["estado"];
  creado_en: string;
  cerrado: boolean | null;
  abre_en: string | null;
}

interface FilaArbol {
  id: string;
  slug: string;
  titulo: string;
  owner_id: string | null;
  nivel: number;
  plan: Plan;
  plan_hasta?: string | null;
  moderacion: Arbol["moderacion"];
  arbol_decorados: { decorado_id: string }[] | null;
  regalos_activos?: boolean;
  regalos_nombre?: string;
}

interface FilaRegalo {
  id: string;
  arbol_id?: string;
  de: string;
  monto: number | string | null;
  moneda: string;
  mostrar_monto: boolean;
  agradecimiento: string;
  figura: string;
  creado_en: string;
}

function aRegalo(f: FilaRegalo, arbolId: string): Regalo {
  return {
    id: f.id,
    arbolId: f.arbol_id ?? arbolId,
    de: f.de,
    monto: f.monto === null ? null : Number(f.monto),
    moneda: f.moneda,
    mostrarMonto: f.mostrar_monto,
    agradecimiento: f.agradecimiento,
    figura: f.figura,
    creadoEn: f.creado_en,
  };
}

const COLUMNAS_ARBOL_BASE = "id, slug, titulo, owner_id, nivel, plan, moderacion, arbol_decorados(decorado_id)";
const COLUMNAS_ARBOL_004 = `${COLUMNAS_ARBOL_BASE}, plan_hasta`;
const COLUMNAS_ARBOL = `${COLUMNAS_ARBOL_004}, regalos_activos, regalos_nombre`;

/** Error de columna/tabla/funcion inexistente: la base aun no tiene alguna migracion. */
function faltaMigracion(e: { code?: string; message?: string } | null): boolean {
  return !!e && ["42703", "42P01", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(e.code ?? "");
}

function aArbol(f: FilaArbol, planes: Record<Plan, InfoPlan>): Arbol {
  const contratado = f.plan ?? "gratis";
  const plan = planVigente(contratado, f.plan_hasta ?? null);
  return {
    id: f.id,
    slug: f.slug,
    titulo: f.titulo,
    ownerId: f.owner_id,
    nivel: f.nivel,
    plan,
    planContratado: contratado,
    planHasta: f.plan_hasta ?? null,
    infoPlan: planes[plan] ?? PLANES[plan],
    moderacion: f.moderacion,
    desbloqueados: (f.arbol_decorados ?? []).map((r) => r.decorado_id),
    regalosActivos: !!f.regalos_activos,
    regalosNombre: f.regalos_nombre ?? "",
  };
}

const COLUMNAS_BASE = "id, arbol_id, decorado_id, slot, nombre, avatar_url, texto, estado, creado_en";
const COLUMNAS = `${COLUMNAS_BASE}, cerrado, abre_en`;

/** La base aun no tiene la migracion 003 (mensajes cerrados): se sigue funcionando sin ellos. */
function faltaMigracionCerrados(e: { code?: string; message?: string } | null): boolean {
  return !!e && (e.code === "42703" || /cerrado|abre_en/i.test(e.message ?? ""));
}

function aMensaje(f: FilaMensaje): Mensaje {
  return {
    id: f.id,
    arbolId: f.arbol_id,
    decoradoId: f.decorado_id,
    slot: f.slot,
    nombre: f.nombre,
    avatarUrl: f.avatar_url,
    texto: f.texto,
    estado: f.estado,
    creadoEn: f.creado_en,
    cerrado: !!f.cerrado,
    abreEn: f.abre_en ?? null,
  };
}

interface FilaPedido {
  id: string;
  codigo: string;
  estado: Pedido["estado"];
  plan_id: Plan;
  monto: number | string | null;
  moneda: string;
  metodo: string | null;
  referencia: string | null;
  notas: string | null;
  origen: Pedido["origen"];
  creado_en: string;
  pagado_en: string | null;
  vence_en: string | null;
  arbol_id: string | null;
  slug?: string | null;
  titulo?: string | null;
  correo?: string | null;
}

function aPedido(f: FilaPedido): Pedido {
  return {
    id: f.id,
    codigo: f.codigo,
    estado: f.estado,
    planId: f.plan_id,
    monto: f.monto === null ? null : Number(f.monto),
    moneda: f.moneda,
    metodo: f.metodo,
    referencia: f.referencia,
    notas: f.notas,
    origen: f.origen,
    creadoEn: f.creado_en,
    pagadoEn: f.pagado_en,
    venceEn: f.vence_en,
    arbolId: f.arbol_id,
    slug: f.slug,
    titulo: f.titulo,
    correo: f.correo,
  };
}

const AJUSTES_RESPALDO: AjustesPago = {
  instrucciones: "Escríbenos con tu código de pedido y te enviamos los datos para pagar.",
  whatsapp: WHATSAPP_VENTAS,
  correo: "",
};

function aSesion(u: User | null | undefined): Sesion | null {
  if (!u) return null;
  const meta = u.user_metadata ?? {};
  return {
    userId: u.id,
    nombre: (meta.full_name || meta.name || u.email || "Invitado") as string,
    avatarUrl: (meta.avatar_url || meta.picture || null) as string | null,
    email: u.email ?? null,
  };
}

export function crearRepoSupabase(url: string, clave: string): Repo {
  const sb: SupabaseClient = createClient(url, clave, {
    auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true },
  });

  /** Planes de la base (se piden una vez); si falta la migracion 004, los de respaldo. */
  let planesCache: Promise<Record<Plan, InfoPlan>> | null = null;
  const planesMapa = () => {
    planesCache ??= (async () => {
      const { data, error } = await sb.from("planes").select("*");
      if (error || !data?.length) return { ...PLANES };
      const mapa = { ...PLANES };
      for (const f of data) mapa[f.id as Plan] = aInfoPlan(f);
      return mapa;
    })();
    return planesCache;
  };

  /** Arboles con plan_hasta; sin la migracion 004, con las columnas anteriores. */
  const leerArboles = async (filtro: (q: ReturnType<typeof consultaArboles>) => ReturnType<typeof consultaArboles>) => {
    let { data, error } = await filtro(consultaArboles(COLUMNAS_ARBOL));
    if (faltaMigracion(error)) ({ data, error } = await filtro(consultaArboles(COLUMNAS_ARBOL_004)));
    if (faltaMigracion(error)) ({ data, error } = await filtro(consultaArboles(COLUMNAS_ARBOL_BASE)));
    if (error) throw error;
    const planes = await planesMapa();
    return ((data ?? []) as unknown as FilaArbol[]).map((f) => aArbol(f, planes));
  };
  const consultaArboles = (cols: string) => sb.from("arboles").select(cols);

  const rpc = async <T>(fn: string, args?: Record<string, unknown>): Promise<T> => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data as T;
  };

  const admin: AdminApi = {
    async esSuperadmin() {
      const { data, error } = await sb.rpc("es_superadmin");
      return !error && data === true;
    },
    async resumen() {
      const r = await rpc<Record<string, unknown>>("admin_resumen");
      return {
        arboles: Number(r.arboles ?? 0),
        cuentas: Number(r.cuentas ?? 0),
        mensajes: Number(r.mensajes ?? 0),
        mensajesSemana: Number(r.mensajes_semana ?? 0),
        porPlan: (r.por_plan ?? {}) as Record<string, number>,
        pedidosPendientes: Number(r.pedidos_pendientes ?? 0),
        ingresos: (r.ingresos ?? {}) as Record<string, number>,
        ingresosMes: (r.ingresos_mes ?? {}) as Record<string, number>,
        vencenPronto: Number(r.vencen_pronto ?? 0),
      };
    },
    async arboles(buscar) {
      const filas = await rpc<Record<string, unknown>[]>("admin_arboles", { p_buscar: buscar, p_limite: 200 });
      return filas.map(
        (f): ArbolAdmin => ({
          id: f.id as string,
          slug: f.slug as string,
          titulo: f.titulo as string,
          ownerId: (f.owner_id as string) ?? null,
          correo: (f.correo as string) ?? null,
          plan: f.plan as Plan,
          planVigente: f.plan_vigente as Plan,
          planHasta: (f.plan_hasta as string) ?? null,
          mensajes: Number(f.mensajes ?? 0),
          desbloqueados: (f.desbloqueados as string[]) ?? [],
          creadoEn: f.creado_en as string,
        }),
      );
    },
    async cambiarPlan(arbolId, plan, hasta, nota) {
      await rpc("admin_cambiar_plan", { p_arbol: arbolId, p_plan: plan, p_hasta: hasta, p_nota: nota ?? null });
    },
    async decorado(arbolId, decoradoId, activar) {
      await rpc("admin_decorado", { p_arbol: arbolId, p_decorado: decoradoId, p_activar: activar });
    },
    async pedidos(estado) {
      const filas = await rpc<FilaPedido[]>("admin_pedidos", { p_estado: estado, p_limite: 500 });
      return filas.map(aPedido);
    },
    async crearVenta(v) {
      const f = await rpc<FilaPedido>("admin_crear_pedido", {
        p_slug: v.slug,
        p_plan: v.plan,
        p_monto: v.monto,
        p_moneda: v.moneda,
        p_metodo: v.metodo ?? null,
        p_referencia: v.referencia ?? null,
        p_notas: v.notas ?? null,
        p_pagado: v.pagado,
        p_hasta: v.hasta ?? null,
      });
      return aPedido(f);
    },
    async marcarPedido(id, estado, extra = {}) {
      await rpc("admin_marcar_pedido", {
        p_pedido: id,
        p_estado: estado,
        p_metodo: extra.metodo ?? null,
        p_referencia: extra.referencia ?? null,
        p_notas: extra.notas ?? null,
        p_hasta: extra.hasta ?? null,
      });
    },
    async guardarPlan(p) {
      await rpc("admin_guardar_plan", {
        p_id: p.id,
        p_nombre: p.nombre,
        p_precio: p.precio,
        p_moneda: p.moneda,
        p_resumen: p.resumen,
        p_ventajas: p.ventajas,
        p_max_mensajes: p.maxMensajes,
        p_decorados: p.decorados,
        p_marca: p.marca,
        p_dias_vigencia: p.diasVigencia,
        p_visible: p.visible,
      });
      const { error } = await sb.rpc("admin_guardar_regalos_plan", { p_id: p.id, p_max: p.maxRegalos });
      if (error && !faltaMigracion(error)) throw error;
      planesCache = null;
    },
    async guardarAjustes(a) {
      await rpc("admin_guardar_ajustes", { p_instrucciones: a.instrucciones, p_whatsapp: a.whatsapp, p_correo: a.correo });
    },
    async admins() {
      const filas = await rpc<{ user_id: string; correo: string | null; creado_en: string }[]>("admin_listar_admins");
      return filas.map((f) => ({ userId: f.user_id, correo: f.correo, creadoEn: f.creado_en }));
    },
    async agregarAdmin(correo) {
      await rpc("admin_agregar_admin", { p_correo: correo });
    },
    async quitarAdmin(userId) {
      await rpc("admin_quitar_admin", { p_user: userId });
    },
    async registro() {
      const filas = await rpc<{ id: number; correo: string | null; accion: string; detalle: Record<string, unknown>; creado_en: string }[]>(
        "admin_registro",
        { p_limite: 200 },
      );
      return filas.map((f) => ({ id: f.id, correo: f.correo, accion: f.accion, detalle: f.detalle ?? {}, creadoEn: f.creado_en }));
    },
  };

  return {
    modo: "supabase",
    admin,

    async cargarArbol(slug) {
      const [a] = await leerArboles((q) => q.eq("slug", slug).limit(1));
      return a ?? null;
    },

    async listarMensajes(arbolId) {
      const consulta = (cols: string) =>
        sb.from("mensajes").select(cols).eq("arbol_id", arbolId).order("creado_en", { ascending: true });
      let { data, error } = await consulta(COLUMNAS);
      if (faltaMigracionCerrados(error)) ({ data, error } = await consulta(COLUMNAS_BASE));
      if (error) throw error;
      return (data as unknown as FilaMensaje[]).map(aMensaje);
    },

    async crearMensaje(n) {
      let avatarUrl = n.avatarUrl ?? null;
      if (n.foto) {
        const ruta = `${n.arbolId}/${crypto.randomUUID()}.webp`;
        const { error: e1 } = await sb.storage
          .from("avatares")
          .upload(ruta, n.foto, { contentType: "image/webp", upsert: false });
        if (e1) throw e1;
        avatarUrl = sb.storage.from("avatares").getPublicUrl(ruta).data.publicUrl;
      }
      // Un visitante no puede leer mensajes pendientes (RLS), asi que se inserta sin
      // devolver la fila y solo se relee si quedo aprobado (moderacion instantanea).
      const id = crypto.randomUUID();
      const { error } = await sb.from("mensajes").insert({
        id,
        arbol_id: n.arbolId,
        decorado_id: n.decoradoId,
        nombre: n.nombre.trim(),
        texto: n.texto.trim(),
        avatar_url: avatarUrl,
        // el texto de un mensaje cerrado lo guarda la base aparte (ver migracion 003)
        ...(n.cerrado ? { cerrado: true, abre_en: n.abreEn } : {}),
      });
      if (error) throw error;
      const leida = await sb.from("mensajes").select(COLUMNAS).eq("id", id).maybeSingle();
      const data = faltaMigracionCerrados(leida.error)
        ? (await sb.from("mensajes").select(COLUMNAS_BASE).eq("id", id).maybeSingle()).data
        : leida.data;
      if (data) return aMensaje(data as unknown as FilaMensaje);
      return {
        id,
        arbolId: n.arbolId,
        decoradoId: n.decoradoId,
        slot: -1,
        nombre: n.nombre.trim(),
        avatarUrl,
        texto: n.texto.trim(),
        estado: "pendiente",
        creadoEn: new Date().toISOString(),
        cerrado: !!n.cerrado,
        abreEn: n.cerrado ? (n.abreEn ?? null) : null,
      };
    },

    async textoCerrado(id) {
      const { data, error } = await sb.from("mensajes_cerrados").select("texto").eq("mensaje_id", id).maybeSingle();
      if (error) throw error;
      return (data as { texto: string } | null)?.texto ?? null;
    },

    async cambiarEstado(id, estado) {
      const { error } = await sb.from("mensajes").update({ estado }).eq("id", id);
      if (error) throw error;
    },

    async eliminarMensaje(id) {
      const { error } = await sb.from("mensajes").delete().eq("id", id);
      if (error) throw error;
    },

    async actualizarArbol(id, cambios) {
      const { error } = await sb.from("arboles").update(cambios).eq("id", id);
      if (error) throw error;
    },

    suscribir(arbolId, cb) {
      const canal = sb
        .channel(`mensajes-${arbolId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "mensajes", filter: `arbol_id=eq.${arbolId}` },
          (p) => {
            const e: EventoMensaje =
              p.eventType === "DELETE"
                ? { tipo: "borrado", id: (p.old as { id: string }).id }
                : {
                    tipo: p.eventType === "INSERT" ? "nuevo" : "cambio",
                    mensaje: aMensaje(p.new as FilaMensaje),
                  };
            cb(e);
          },
        )
        .subscribe();
      return () => {
        sb.removeChannel(canal);
      };
    },

    async sesion() {
      const { data } = await sb.auth.getSession();
      return aSesion(data.session?.user);
    },

    alCambiarSesion(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, s) => cb(aSesion(s?.user)));
      return () => data.subscription.unsubscribe();
    },

    async entrarConCorreo(correo, clave) {
      const { data, error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
      if (error) throw error;
      return aSesion(data.user);
    },

    async entrarConGoogle(volverA) {
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: volverA ?? window.location.href.split("#")[0] },
      });
      if (error) throw error;
    },

    async registrar(correo, clave, volverA) {
      const { data, error } = await sb.auth.signUp({
        email: correo,
        password: clave,
        options: { emailRedirectTo: volverA },
      });
      if (error) throw error;
      // Si el correo ya existia, Supabase devuelve un usuario sin identidades (sin revelar si existe)
      if (data.user && data.user.identities?.length === 0) throw new Error("User already registered");
      return { confirmar: !data.session };
    },

    async recuperarClave(correo, volverA) {
      const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: volverA });
      if (error) throw error;
    },

    async cambiarClave(nueva) {
      const { error } = await sb.auth.updateUser({ password: nueva });
      if (error) throw error;
    },

    async reenviarConfirmacion(correo, volverA) {
      const { error } = await sb.auth.resend({ type: "signup", email: correo, options: { emailRedirectTo: volverA } });
      if (error) throw error;
    },

    async slugDisponible(slug) {
      const { count, error } = await sb.from("arboles").select("id", { count: "exact", head: true }).eq("slug", slug);
      if (error) throw error;
      return count === 0;
    },

    async crearArbol(slug, titulo) {
      const { data, error } = await sb.rpc("crear_arbol", { p_slug: slug, p_titulo: titulo });
      if (error) throw error;
      return data as string;
    },

    async misArboles() {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return [];
      return leerArboles((q) => q.eq("owner_id", u.user.id).order("creado_en", { ascending: true }));
    },

    async salir() {
      await sb.auth.signOut();
    },

    async planes() {
      const mapa = await planesMapa();
      return IDS_PLANES.map((id) => mapa[id]).sort((a, b) => a.orden - b.orden);
    },

    async ajustesPago() {
      const { data, error } = await sb.from("ajustes_pago").select("instrucciones, whatsapp, correo").maybeSingle();
      if (error || !data) return AJUSTES_RESPALDO;
      const a = data as AjustesPago;
      return { ...a, whatsapp: a.whatsapp || WHATSAPP_VENTAS };
    },

    async pedidosDeArbol(arbolId) {
      const { data, error } = await sb.from("pedidos").select("*").eq("arbol_id", arbolId).order("creado_en", { ascending: false });
      if (faltaMigracion(error)) return [];
      if (error) throw error;
      return (data as FilaPedido[]).map(aPedido);
    },

    async solicitarPlan(arbolId, plan) {
      return aPedido(await rpc<FilaPedido>("solicitar_plan", { p_arbol: arbolId, p_plan: plan }));
    },

    async cancelarPedido(id) {
      await rpc("cancelar_mi_pedido", { p_pedido: id });
    },

    async regalosDe(arbolId) {
      const { data, error } = await sb.rpc("regalos_de", { p_arbol: arbolId });
      if (faltaMigracion(error)) return [];
      if (error) throw error;
      return ((data ?? []) as FilaRegalo[]).map((f) => aRegalo(f, arbolId));
    },

    async regalosDueno(arbolId) {
      const { data, error } = await sb.from("regalos").select("*").eq("arbol_id", arbolId).order("creado_en");
      if (faltaMigracion(error)) return [];
      if (error) throw error;
      return (data as FilaRegalo[]).map((f) => aRegalo(f, arbolId));
    },

    async guardarRegalo(arbolId, r, id) {
      const fila = {
        de: r.de,
        monto: r.monto,
        moneda: r.moneda,
        mostrar_monto: r.mostrarMonto,
        agradecimiento: r.agradecimiento,
        figura: r.figura,
      };
      const q = id
        ? sb.from("regalos").update(fila).eq("id", id).select("*").single()
        : sb.from("regalos").insert({ ...fila, arbol_id: arbolId }).select("*").single();
      const { data, error } = await q;
      if (error) throw error;
      return aRegalo(data as FilaRegalo, arbolId);
    },

    async eliminarRegalo(id) {
      const { error } = await sb.from("regalos").delete().eq("id", id);
      if (error) throw error;
    },

    async configRegalos(arbolId) {
      const [a, w] = await Promise.all([
        sb.from("arboles").select("regalos_activos, regalos_nombre").eq("id", arbolId).maybeSingle(),
        sb.from("arbol_whatsapp").select("whatsapp").eq("arbol_id", arbolId).maybeSingle(),
      ]);
      if (faltaMigracion(a.error) || faltaMigracion(w.error)) throw new Error("falta migracion de regalos");
      if (a.error) throw a.error;
      const fila = a.data as { regalos_activos: boolean; regalos_nombre: string } | null;
      return {
        activo: !!fila?.regalos_activos,
        nombre: fila?.regalos_nombre ?? "",
        whatsapp: (w.data as { whatsapp: string } | null)?.whatsapp ?? "",
      };
    },

    async configurarRegalos(arbolId, c) {
      await rpc("configurar_regalos", { p_arbol: arbolId, p_activo: c.activo, p_whatsapp: c.whatsapp, p_nombre: c.nombre });
    },

    async whatsappRegalo(arbolId) {
      const { data, error } = await sb.rpc("whatsapp_regalo", { p_arbol: arbolId });
      if (faltaMigracion(error)) return null;
      if (error) throw error;
      return (data as string | null) || null;
    },
  };
}
