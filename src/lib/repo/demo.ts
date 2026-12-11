/**
 * Repositorio de demostracion: guarda todo en localStorage del navegador.
 * Sirve para desarrollar y probar sin Supabase. "Entrar" crea una sesion de dueno.
 */
import { DECORADOS } from "../catalogo";
import { PLANES, SLUGS_RESERVADOS } from "../planes";
import type { Arbol, Mensaje, Sesion } from "../tipos";
import type { EventoMensaje, Repo } from "./tipos";
import { proximaNavidad, sigueCerrado } from "../navidad";

const CLAVE = "arbol-demo-v3";
const CLAVE_SESION = "arbol-demo-sesion";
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
  ["Camila", "Salud, amor y buenos clientes 😄"],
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
    moderacion: "previa",
    desbloqueados: DECORADOS.filter((d) => d.nivel === "premium").map((d) => d.id),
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

  return {
    modo: "demo",
    async cargarArbol(slug) {
      return leer()[slug]?.arbol ?? null;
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
      const max = PLANES[e.arbol.plan].maxMensajes;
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
          moderacion: "previa",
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
        .map((e) => e.arbol)
        .filter((a) => a.ownerId === s.userId);
    },
    async salir() {
      localStorage.removeItem(CLAVE_SESION);
      oyentesSesion.forEach((cb) => cb(null));
    },
  };
}
