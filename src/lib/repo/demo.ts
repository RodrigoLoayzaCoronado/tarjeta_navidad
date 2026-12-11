/**
 * Repositorio de demostracion: guarda todo en localStorage del navegador.
 * Sirve para desarrollar y probar sin Supabase. "Entrar" crea una sesion de dueno.
 */
import { DECORADOS } from "../catalogo";
import { IDS_PLANES, type InfoPlan, type Plan, PLANES, planVigente, SLUGS_RESERVADOS } from "../planes";
import type { AjustesPago, Arbol, ConfigRegalos, Mensaje, Pedido, Regalo, Sesion } from "../tipos";
import { FIGURA_POR_ID } from "../regalos";
import type { AdminApi, EventoMensaje, RegistroAdmin, Repo } from "./tipos";
import { proximaNavidad, sigueCerrado } from "../navidad";

const CLAVE = "arbol-demo-v3";
const CLAVE_SESION = "arbol-demo-sesion";
const CLAVE_VENTAS = "arbol-demo-ventas-v2";

/** Planes, pedidos y ajustes de la demo (en la version real viven en Supabase). */
interface Ventas {
  planes: Record<Plan, InfoPlan>;
  ajustes: AjustesPago;
  pedidos: Pedido[];
  registro: RegistroAdmin[];
}

function leerVentas(): Ventas {
  try {
    const raw = localStorage.getItem(CLAVE_VENTAS);
    if (raw) return JSON.parse(raw) as Ventas;
  } catch {
    /* se regenera */
  }
  const v: Ventas = {
    planes: {
      gratis: { ...PLANES.gratis },
      plus: { ...PLANES.plus, precio: 9.99 },
      empresa: { ...PLANES.empresa, precio: 24.99 },
    },
    ajustes: {
      instrucciones: "Escríbenos por WhatsApp con tu código de pedido y te enviamos los datos para pagar por transferencia o QR.",
      whatsapp: "59168645946",
      correo: "ventas@ejemplo.com",
    },
    pedidos: [],
    registro: [],
  };
  localStorage.setItem(CLAVE_VENTAS, JSON.stringify(v));
  return v;
}

function guardarVentas(v: Ventas) {
  localStorage.setItem(CLAVE_VENTAS, JSON.stringify(v));
}

// ---------------------------------------------------------------- regalos (demo)
const CLAVE_REGALOS = "arbol-demo-regalos-v1";

interface AlmacenRegalos {
  config: Record<string, ConfigRegalos>;
  regalos: Regalo[];
}

function leerRegalos(): AlmacenRegalos {
  try {
    const raw = localStorage.getItem(CLAVE_REGALOS);
    if (raw) return JSON.parse(raw) as AlmacenRegalos;
  } catch {
    /* se regenera */
  }
  const ahora = Date.now();
  const ejemplos: [string, number, boolean, string, string][] = [
    ["Tío Rodrigo", 50, true, "¡Muchas gracias tío! Te quiero mucho 💛", "caja_roja"],
    ["Abuela Rosa", 100, false, "Gracias abuelita, eres la mejor.", "osito"],
    ["Los primos", 30, false, "¡Gracias primos! Nos vemos en Navidad.", "llama"],
    ["Ana", 20, true, "¡Gracias Ana! 🎄", "caja_dorada"],
    ["Equipo de fútbol", 40, false, "¡Gracias equipo! Salud por otro año juntos.", "duende"],
  ];
  const r: AlmacenRegalos = {
    config: { "demo-arbol": { activo: true, whatsapp: "59170000000", nombre: "NOVAMARK" } },
    regalos: ejemplos.map(([de, monto, mostrar, gracias, figura], i) => ({
      id: `regalo-demo-${i}`,
      arbolId: "demo-arbol",
      de,
      monto,
      moneda: "BOB",
      mostrarMonto: mostrar,
      agradecimiento: gracias,
      figura,
      creadoEn: new Date(ahora - (ejemplos.length - i) * 86_400_000).toISOString(),
    })),
  };
  localStorage.setItem(CLAVE_REGALOS, JSON.stringify(r));
  return r;
}

function guardarRegalos(r: AlmacenRegalos) {
  localStorage.setItem(CLAVE_REGALOS, JSON.stringify(r));
}

/** Arbol con su plan vigente recalculado (vencimiento y limites actuales del plan). */
function vivo(a: Arbol): Arbol {
  const contratado = a.planContratado ?? a.plan;
  const plan = planVigente(contratado, a.planHasta ?? null);
  const c = leerRegalos().config[a.id];
  return {
    ...a,
    plan,
    planContratado: contratado,
    planHasta: a.planHasta ?? null,
    infoPlan: leerVentas().planes[plan],
    regalosActivos: !!c?.activo,
    regalosNombre: c?.nombre ?? "",
  };
}

function finDePlan(p: InfoPlan, hasta?: string | null): string | null {
  if (hasta) return hasta;
  return p.diasVigencia ? new Date(Date.now() + p.diasVigencia * 86400_000).toISOString() : null;
}
const DUENO: Sesion = { userId: "demo-dueno", nombre: "NOVAMARK (demo)", avatarUrl: null, email: null };

/** Un arbol con sus mensajes. */
interface Estado {
  arbol: Arbol;
  mensajes: Mensaje[];
}
/** Todos los arboles de la demo, por slug. */
type Almacen = Record<string, Estado>;

const EJEMPLOS: [string, string][] = [
  ["Ana", "¡Feliz Navidad a todo el equipo! Gracias por un año increíble."],
  ["Luis", "Que el 2027 venga cargado de proyectos bonitos."],
  ["Carla", "Mucha paz y abrazos para todos 🎄"],
  ["Diego", "Gracias por la paciencia y la creatividad de siempre."],
  ["Valeria", "¡Brindo por más campañas juntos!"],
  ["Mateo", "Felices fiestas para todos en casa."],
  ["Sofía", "Que nunca falten las ideas ni el chocolate caliente."],
  ["Jorge", "Un abrazo enorme y feliz año nuevo."],
  ["Lucía", "Gracias NOVAMARK por acompañarnos este año."],
  ["Andrés", "¡Que Papá Noel les traiga muchos likes!"],
  ["Camila", "Salud, amor y muchas risas 😄"],
  ["Pablo", "Feliz Navidad, equipo. ¡Nos vemos en enero!"],
  ["Renata", "Lo mejor está por venir."],
  ["Tomás", "Gracias por cada detalle. Felices fiestas."],
];

function semilla(): Almacen {
  const arbol: Arbol = {
    id: "demo-arbol",
    slug: "novamark",
    titulo: "El árbol de NOVAMARK",
    ownerId: DUENO.userId,
    nivel: 1,
    plan: "empresa",
    planContratado: "empresa",
    planHasta: null,
    infoPlan: PLANES.empresa,
    moderacion: "previa",
    desbloqueados: DECORADOS.filter((d) => d.nivel === "premium").map((d) => d.id),
    regalosActivos: true,
    regalosNombre: "NOVAMARK",
  };
  const ahora = Date.now();
  const mensajes: Mensaje[] = EJEMPLOS.map(([nombre, texto], i) => ({
    id: `demo-${i}`,
    arbolId: arbol.id,
    decoradoId: DECORADOS[(i * 7) % DECORADOS.length].id,
    slot: i,
    nombre,
    avatarUrl: null,
    texto,
    estado: i < 12 ? "aprobado" : "pendiente",
    creadoEn: new Date(ahora - (EJEMPLOS.length - i) * 3600_000).toISOString(),
    // dos de ejemplo llegan cerrados hasta Navidad
    cerrado: i === 3 || i === 8,
    abreEn: i === 3 || i === 8 ? proximaNavidad().toISOString() : null,
  }));
  return { [arbol.slug]: { arbol, mensajes } };
}

function leer(): Almacen {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (raw) return JSON.parse(raw) as Almacen;
  } catch {
    /* datos corruptos: se regeneran */
  }
  const s = semilla();
  localStorage.setItem(CLAVE, JSON.stringify(s));
  return s;
}

function guardar(s: Almacen) {
  localStorage.setItem(CLAVE, JSON.stringify(s));
}

function blobADataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

/** Busca el arbol que contiene un id de arbol o de mensaje. */
function buscar(al: Almacen, pred: (e: Estado) => boolean): Estado | undefined {
  return Object.values(al).find(pred);
}

export function crearRepoDemo(): Repo {
  const oyentes = new Set<(e: EventoMensaje) => void>();
  const oyentesSesion = new Set<(s: Sesion | null) => void>();
  const emitir = (e: EventoMensaje) => oyentes.forEach((cb) => cb(e));
  const sesionActual = (): Sesion | null => (localStorage.getItem(CLAVE_SESION) ? DUENO : null);
  const entrar = () => {
    localStorage.setItem(CLAVE_SESION, "1");
    oyentesSesion.forEach((cb) => cb(DUENO));
    return DUENO;
  };

  const anotar = (v: Ventas, accion: string, detalle: Record<string, unknown>) => {
    v.registro.unshift({ id: Date.now(), correo: "demo", accion, detalle, creadoEn: new Date().toISOString() });
    v.registro = v.registro.slice(0, 200);
  };
  const aplicarPlan = (arbolId: string, plan: Plan, hasta: string | null) => {
    const al = leer();
    const e = buscar(al, (x) => x.arbol.id === arbolId);
    if (!e) throw new Error("arbol inexistente");
    e.arbol.plan = plan;
    e.arbol.planContratado = plan;
    e.arbol.planHasta = plan === "gratis" ? null : hasta;
    guardar(al);
  };
  const conArbol = (p: Pedido): Pedido => {
    const e = p.arbolId ? buscar(leer(), (x) => x.arbol.id === p.arbolId) : undefined;
    return { ...p, slug: e?.arbol.slug ?? null, titulo: e?.arbol.titulo ?? null, correo: e ? "dueno@demo" : null };
  };
  const nuevoPedido = (arbolId: string, plan: InfoPlan, origen: Pedido["origen"]): Pedido => ({
    id: crypto.randomUUID(),
    codigo: crypto.randomUUID().slice(0, 8).toUpperCase(),
    estado: "pendiente",
    planId: plan.id,
    monto: plan.precio,
    moneda: plan.moneda,
    metodo: null,
    referencia: null,
    notas: null,
    origen,
    creadoEn: new Date().toISOString(),
    pagadoEn: null,
    venceEn: null,
    arbolId,
  });

  /** En la demo quien entra es dueno y superadmin. */
  const admin: AdminApi = {
    async esSuperadmin() {
      return !!sesionActual();
    },
    async resumen() {
      const al = leer();
      const v = leerVentas();
      const arboles = Object.values(al).map((e) => vivo(e.arbol));
      const sumar = (filtro: (p: Pedido) => boolean) =>
        v.pedidos.filter((p) => p.estado === "pagado" && filtro(p)).reduce<Record<string, number>>((acc, p) => {
          acc[p.moneda] = (acc[p.moneda] ?? 0) + (p.monto ?? 0);
          return acc;
        }, {});
      const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
      const todos = Object.values(al).flatMap((e) => e.mensajes);
      return {
        arboles: arboles.length,
        cuentas: new Set(arboles.map((a) => a.ownerId).filter(Boolean)).size,
        mensajes: todos.length,
        mensajesSemana: todos.filter((m) => Date.now() - new Date(m.creadoEn).getTime() < 7 * 86400_000).length,
        porPlan: arboles.reduce<Record<string, number>>((acc, a) => ((acc[a.plan] = (acc[a.plan] ?? 0) + 1), acc), {}),
        pedidosPendientes: v.pedidos.filter((p) => p.estado === "pendiente").length,
        ingresos: sumar(() => true),
        ingresosMes: sumar((p) => !!p.pagadoEn && new Date(p.pagadoEn).getTime() >= inicioMes),
        vencenPronto: arboles.filter(
          (a) => a.planContratado !== "gratis" && a.planHasta && new Date(a.planHasta).getTime() - Date.now() < 15 * 86400_000 && new Date(a.planHasta).getTime() > Date.now(),
        ).length,
      };
    },
    async arboles(buscar) {
      const q = buscar.trim().toLowerCase();
      return Object.values(leer())
        .filter((e) => !q || e.arbol.slug.includes(q) || e.arbol.titulo.toLowerCase().includes(q) || "dueno@demo".includes(q))
        .map((e) => {
          const a = vivo(e.arbol);
          return {
            id: a.id,
            slug: a.slug,
            titulo: a.titulo,
            ownerId: a.ownerId,
            correo: a.ownerId ? "dueno@demo" : null,
            plan: a.planContratado,
            planVigente: a.plan,
            planHasta: a.planHasta,
            mensajes: e.mensajes.length,
            desbloqueados: a.desbloqueados,
            creadoEn: e.mensajes[0]?.creadoEn ?? new Date().toISOString(),
          };
        });
    },
    async cambiarPlan(arbolId, plan, hasta, nota) {
      aplicarPlan(arbolId, plan, hasta);
      const v = leerVentas();
      anotar(v, "cambiar_plan", { arbol: arbolId, plan, hasta, nota });
      guardarVentas(v);
    },
    async decorado(arbolId, decoradoId, activar) {
      const al = leer();
      const e = buscar(al, (x) => x.arbol.id === arbolId);
      if (!e) return;
      e.arbol.desbloqueados = activar
        ? [...new Set([...e.arbol.desbloqueados, decoradoId])]
        : e.arbol.desbloqueados.filter((d) => d !== decoradoId);
      guardar(al);
      const v = leerVentas();
      anotar(v, activar ? "regalar_decorado" : "quitar_decorado", { arbol: arbolId, decorado: decoradoId });
      guardarVentas(v);
    },
    async pedidos(estado) {
      return leerVentas()
        .pedidos.filter((p) => !estado || p.estado === estado)
        .sort((a, b) => Number(b.estado === "pendiente") - Number(a.estado === "pendiente") || b.creadoEn.localeCompare(a.creadoEn))
        .map(conArbol);
    },
    async crearVenta(n) {
      const e = leer()[n.slug.trim().toLowerCase()];
      if (!e) throw new Error("arbol inexistente");
      const v = leerVentas();
      const plan = v.planes[n.plan];
      const p = nuevoPedido(e.arbol.id, plan, "admin");
      Object.assign(p, {
        monto: n.monto ?? plan.precio,
        moneda: n.moneda || plan.moneda,
        metodo: n.metodo || null,
        referencia: n.referencia || null,
        notas: n.notas || null,
      });
      if (n.pagado) {
        p.estado = "pagado";
        p.pagadoEn = new Date().toISOString();
        p.venceEn = finDePlan(plan, n.hasta);
        aplicarPlan(e.arbol.id, plan.id, p.venceEn);
      }
      v.pedidos.unshift(p);
      anotar(v, "crear_pedido", { pedido: p.codigo, arbol: n.slug, plan: plan.id, monto: p.monto, pagado: n.pagado });
      guardarVentas(v);
      return conArbol(p);
    },
    async marcarPedido(id, estado, extra = {}) {
      const v = leerVentas();
      const p = v.pedidos.find((x) => x.id === id);
      if (!p) throw new Error("pedido no encontrado");
      if (estado === "pagado" && p.estado !== "pendiente" && p.estado !== "cancelado") throw new Error(`el pedido ya esta ${p.estado}`);
      if (estado === "cancelado" && p.estado !== "pendiente") throw new Error("solo se cancelan pedidos pendientes");
      if (estado === "reembolsado" && p.estado !== "pagado") throw new Error("solo se reembolsan pedidos pagados");
      p.estado = estado;
      p.metodo = extra.metodo || p.metodo;
      p.referencia = extra.referencia || p.referencia;
      p.notas = extra.notas || p.notas;
      if (estado === "pagado") {
        p.pagadoEn = new Date().toISOString();
        p.venceEn = finDePlan(v.planes[p.planId], extra.hasta);
        if (p.arbolId) aplicarPlan(p.arbolId, p.planId, p.venceEn);
      } else if (estado === "reembolsado" && p.arbolId) {
        const e = buscar(leer(), (x) => x.arbol.id === p.arbolId);
        if (e && (e.arbol.planContratado ?? e.arbol.plan) === p.planId) aplicarPlan(p.arbolId, "gratis", null);
      }
      anotar(v, `pedido_${estado}`, { pedido: p.codigo, plan: p.planId, monto: p.monto });
      guardarVentas(v);
    },
    async guardarPlan(plan) {
      const v = leerVentas();
      if (plan.decorados && plan.decorados.length === 0) throw new Error("elige al menos un decorado");
      const todos = !plan.decorados || plan.decorados.length >= DECORADOS.length;
      const decorados = todos ? null : DECORADOS.filter((d) => plan.decorados!.includes(d.id)).map((d) => d.id);
      const especiales = todos || DECORADOS.some((d) => d.nivel === "premium" && decorados!.includes(d.id));
      const base = { ...plan, decorados, especiales, moneda: plan.moneda.toUpperCase() };
      v.planes[plan.id] = plan.id === "gratis" ? { ...base, precio: 0, diasVigencia: null, visible: true } : base;
      anotar(v, "guardar_plan", { plan: plan.id, precio: plan.precio, moneda: plan.moneda });
      guardarVentas(v);
    },
    async guardarAjustes(a) {
      const v = leerVentas();
      v.ajustes = { ...a, whatsapp: a.whatsapp.replace(/\D/g, "") };
      anotar(v, "guardar_ajustes_pago", {});
      guardarVentas(v);
    },
    async admins() {
      return [{ userId: DUENO.userId, correo: "demo (tú)", creadoEn: new Date().toISOString() }];
    },
    async agregarAdmin() {
      throw new Error("En la demo no se pueden agregar administradores.");
    },
    async quitarAdmin() {
      throw new Error("no puedes quitarte a ti mismo");
    },
    async registro() {
      return leerVentas().registro;
    },
  };

  const exigirDueno = (arbolId: string) => {
    const e = buscar(leer(), (x) => x.arbol.id === arbolId);
    if (!e || sesionActual()?.userId !== e.arbol.ownerId) throw new Error("no eres el dueno de este arbol");
    return e;
  };

  return {
    modo: "demo",
    admin,
    async regalosDe(arbolId) {
      return leerRegalos()
        .regalos.filter((g) => g.arbolId === arbolId)
        .map((g) => ({ ...g, monto: g.mostrarMonto ? g.monto : null }));
    },
    async regalosDueno(arbolId) {
      exigirDueno(arbolId);
      return leerRegalos().regalos.filter((g) => g.arbolId === arbolId);
    },
    async guardarRegalo(arbolId, n, id) {
      const e = exigirDueno(arbolId);
      const de = n.de.trim();
      if (!de) throw new Error("falta el nombre de quien regala");
      if (!FIGURA_POR_ID[n.figura]) throw new Error("figura de regalo invalida");
      const r = leerRegalos();
      const datos = { ...n, de, agradecimiento: n.agradecimiento.trim(), moneda: n.moneda.toUpperCase() };
      if (id) {
        const i = r.regalos.findIndex((g) => g.id === id);
        if (i < 0) throw new Error("regalo no encontrado");
        r.regalos[i] = { ...r.regalos[i], ...datos };
        guardarRegalos(r);
        return r.regalos[i];
      }
      const max = vivo(e.arbol).infoPlan.maxRegalos;
      if (max != null && r.regalos.filter((g) => g.arbolId === arbolId).length >= max) throw new Error("limite de regalos del paquete");
      const nuevo: Regalo = { id: crypto.randomUUID(), arbolId, ...datos, creadoEn: new Date().toISOString() };
      r.regalos.push(nuevo);
      guardarRegalos(r);
      return nuevo;
    },
    async eliminarRegalo(id) {
      const r = leerRegalos();
      const g = r.regalos.find((x) => x.id === id);
      if (!g) return;
      exigirDueno(g.arbolId);
      r.regalos = r.regalos.filter((x) => x.id !== id);
      guardarRegalos(r);
    },
    async configRegalos(arbolId) {
      exigirDueno(arbolId);
      return leerRegalos().config[arbolId] ?? { activo: false, whatsapp: "", nombre: "" };
    },
    async configurarRegalos(arbolId, c) {
      exigirDueno(arbolId);
      const numero = c.whatsapp.replace(/\D/g, "");
      if ((numero && !/^\d{8,15}$/.test(numero)) || (c.activo && !numero)) throw new Error("whatsapp invalido");
      const r = leerRegalos();
      r.config[arbolId] = { activo: c.activo, whatsapp: numero, nombre: c.nombre.trim().slice(0, 40) };
      guardarRegalos(r);
    },
    async whatsappRegalo(arbolId) {
      const c = leerRegalos().config[arbolId];
      return c?.activo && c.whatsapp ? c.whatsapp : null;
    },
    async planes() {
      const v = leerVentas();
      return IDS_PLANES.map((id) => v.planes[id]).sort((a, b) => a.orden - b.orden);
    },
    async ajustesPago() {
      return leerVentas().ajustes;
    },
    async pedidosDeArbol(arbolId) {
      return leerVentas()
        .pedidos.filter((p) => p.arbolId === arbolId)
        .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
    },
    async solicitarPlan(arbolId, planId) {
      const v = leerVentas();
      const plan = v.planes[planId];
      if (!plan || plan.id === "gratis" || !plan.visible || plan.precio === null) throw new Error("plan no disponible");
      const pendiente = v.pedidos.find((p) => p.arbolId === arbolId && p.estado === "pendiente");
      if (pendiente?.planId === planId) return pendiente;
      if (pendiente) pendiente.estado = "cancelado";
      const p = nuevoPedido(arbolId, plan, "dueno");
      v.pedidos.unshift(p);
      guardarVentas(v);
      return p;
    },
    async cancelarPedido(id) {
      const v = leerVentas();
      const p = v.pedidos.find((x) => x.id === id && x.estado === "pendiente");
      if (!p) throw new Error("pedido no encontrado");
      p.estado = "cancelado";
      guardarVentas(v);
    },
    async cargarArbol(slug) {
      const a = leer()[slug]?.arbol;
      return a ? vivo(a) : null;
    },
    async listarMensajes(arbolId) {
      const e = buscar(leer(), (x) => x.arbol.id === arbolId);
      if (!e) return [];
      const dueno = sesionActual()?.userId === e.arbol.ownerId;
      return dueno ? e.mensajes : e.mensajes.filter((m) => m.estado === "aprobado");
    },
    async crearMensaje(n) {
      const al = leer();
      const e = buscar(al, (x) => x.arbol.id === n.arbolId);
      if (!e) throw new Error("arbol inexistente");
      const max = vivo(e.arbol).infoPlan.maxMensajes;
      if (max !== null && e.mensajes.length >= max) throw new Error("arbol lleno");
      const m: Mensaje = {
        id: crypto.randomUUID(),
        arbolId: n.arbolId,
        decoradoId: n.decoradoId,
        slot: e.mensajes.length,
        nombre: n.nombre.trim(),
        avatarUrl: n.foto ? await blobADataUrl(n.foto) : (n.avatarUrl ?? null),
        texto: n.texto.trim(),
        estado: e.arbol.moderacion === "instantanea" ? "aprobado" : "pendiente",
        creadoEn: new Date().toISOString(),
        cerrado: !!n.cerrado,
        abreEn: n.cerrado ? (n.abreEn ?? proximaNavidad().toISOString()) : null,
      };
      e.mensajes.push(m);
      guardar(al);
      emitir({ tipo: "nuevo", mensaje: m });
      return m;
    },
    async textoCerrado(id) {
      const m = Object.values(leer()).flatMap((e) => e.mensajes).find((x) => x.id === id);
      if (!m || m.estado !== "aprobado") return null;
      return sigueCerrado(m, Date.now()) ? null : m.texto;
    },
    async cambiarEstado(id, estado) {
      const al = leer();
      const m = Object.values(al).flatMap((e) => e.mensajes).find((x) => x.id === id);
      if (!m) return;
      m.estado = estado;
      guardar(al);
      emitir({ tipo: "cambio", mensaje: m });
    },
    async eliminarMensaje(id) {
      const al = leer();
      for (const e of Object.values(al)) e.mensajes = e.mensajes.filter((x) => x.id !== id);
      guardar(al);
      emitir({ tipo: "borrado", id });
    },
    async actualizarArbol(id, cambios) {
      const al = leer();
      const e = buscar(al, (x) => x.arbol.id === id);
      if (e) Object.assign(e.arbol, cambios);
      guardar(al);
    },
    suscribir(_arbolId, cb) {
      oyentes.add(cb);
      return () => oyentes.delete(cb);
    },
    async sesion() {
      return sesionActual();
    },
    alCambiarSesion(cb) {
      oyentesSesion.add(cb);
      return () => oyentesSesion.delete(cb);
    },
    async entrarConGoogle() {
      entrar();
    },
    async entrarConCorreo() {
      return entrar();
    },
    async registrar() {
      entrar();
      return { confirmar: false };
    },
    async recuperarClave() {},
    async cambiarClave() {},
    async reenviarConfirmacion() {},
    async slugDisponible(slug) {
      return !SLUGS_RESERVADOS.has(slug) && !leer()[slug];
    },
    async crearArbol(slug, titulo) {
      const s = sesionActual();
      if (!s) throw new Error("inicia sesion para crear tu arbol");
      const al = leer();
      if (al[slug] || SLUGS_RESERVADOS.has(slug)) throw new Error("ese link ya esta en uso, prueba otro");
      al[slug] = {
        arbol: {
          id: crypto.randomUUID(),
          slug,
          titulo: titulo.trim(),
          ownerId: s.userId,
          nivel: 1,
          plan: "gratis",
          planContratado: "gratis",
          planHasta: null,
          infoPlan: PLANES.gratis,
          moderacion: "previa",
          regalosActivos: false,
          regalosNombre: "",
          desbloqueados: [],
        },
        mensajes: [],
      };
      guardar(al);
      return slug;
    },
    async misArboles() {
      const s = sesionActual();
      if (!s) return [];
      return Object.values(leer())
        .map((e) => vivo(e.arbol))
        .filter((a) => a.ownerId === s.userId);
    },
    async salir() {
      localStorage.removeItem(CLAVE_SESION);
      oyentesSesion.forEach((cb) => cb(null));
    },
  };
}
