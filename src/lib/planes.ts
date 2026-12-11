/**
 * Planes (paquetes) del producto. El dueno del arbol paga (pago unico por temporada).
 * La fuente de verdad es la tabla `planes` (la edita el superadmin en /admin; ver
 * supabase/migraciones/004_superadmin_ventas.sql). PLANES es solo el respaldo mientras
 * esa migracion no este aplicada, y los datos del modo demo.
 */
export type Plan = "gratis" | "plus" | "empresa";
export const IDS_PLANES: Plan[] = ["gratis", "plus", "empresa"];

export interface InfoPlan {
  id: Plan;
  nombre: string;
  /** null = aun sin precio ("Próximamente"); el plan gratis vale 0 */
  precio: number | null;
  moneda: string;
  resumen: string;
  ventajas: string[];
  /** null = sin limite */
  maxMensajes: number | null;
  /** decorados especiales incluidos */
  especiales: boolean;
  /** muestra "Hecho con NOVAMARK" en el arbol */
  marca: boolean;
  /** dias que dura el plan desde el pago; null = no vence */
  diasVigencia: number | null;
  /** se ofrece en la web */
  visible: boolean;
  orden: number;
}

export const PLANES: Record<Plan, InfoPlan> = {
  gratis: {
    id: "gratis",
    nombre: "Gratis",
    precio: 0,
    moneda: "USD",
    resumen: "Para probar y compartir con los tuyos.",
    ventajas: ["Árbol 3D animado", "12 decorados básicos", "Hasta 30 mensajes", "Revisas cada mensaje antes de publicarlo"],
    maxMensajes: 30,
    especiales: false,
    marca: true,
    diasVigencia: null,
    visible: true,
    orden: 1,
  },
  plus: {
    id: "plus",
    nombre: "Plus",
    precio: null,
    moneda: "USD",
    resumen: "Para familias, grupos de amigos y equipos.",
    ventajas: ["Todo lo del plan Gratis", "Los 20 decorados, incluidos los especiales", "Mensajes ilimitados", "Sin marca NOVAMARK"],
    maxMensajes: null,
    especiales: true,
    marca: false,
    diasVigencia: 365,
    visible: true,
    orden: 2,
  },
  empresa: {
    id: "empresa",
    nombre: "Empresa",
    precio: null,
    moneda: "USD",
    resumen: "Para marcas que saludan a clientes y colaboradores.",
    ventajas: ["Todo lo del plan Plus", "Logo y colores de tu marca", "Decorado con tu logo", "Varios administradores"],
    maxMensajes: null,
    especiales: true,
    marca: false,
    diasVigencia: 365,
    visible: true,
    orden: 3,
  },
};

/** Fila de la tabla `planes` -> InfoPlan */
export function aInfoPlan(f: {
  id: string;
  nombre: string;
  precio: number | string | null;
  moneda: string;
  resumen: string;
  ventajas: string[] | null;
  max_mensajes: number | null;
  especiales: boolean;
  marca: boolean;
  dias_vigencia: number | null;
  visible: boolean;
  orden: number;
}): InfoPlan {
  return {
    id: f.id as Plan,
    nombre: f.nombre,
    precio: f.precio === null ? null : Number(f.precio),
    moneda: f.moneda,
    resumen: f.resumen,
    ventajas: f.ventajas ?? [],
    maxMensajes: f.max_mensajes,
    especiales: f.especiales,
    marca: f.marca,
    diasVigencia: f.dias_vigencia,
    visible: f.visible,
    orden: f.orden,
  };
}

/** "Gratis", "Próximamente" o "US$ 9,99" */
export function precioTexto(p: Pick<InfoPlan, "id" | "precio" | "moneda">): string {
  if (p.id === "gratis" || p.precio === 0) return "Gratis";
  if (p.precio === null) return "Próximamente";
  return dinero(p.precio, p.moneda);
}

export function dinero(monto: number, moneda: string): string {
  try {
    return new Intl.NumberFormat("es", { style: "currency", currency: moneda, maximumFractionDigits: monto % 1 ? 2 : 0 }).format(monto);
  } catch {
    return `${moneda} ${monto}`; // moneda no estandar (p. ej. "Bs")
  }
}

/** Plan que rige hoy: si vencio, vuelve a gratis (igual que plan_vigente() en la base). */
export function planVigente(plan: Plan, hasta: string | null, ahora = Date.now()): Plan {
  return hasta && new Date(hasta).getTime() < ahora ? "gratis" : plan;
}

export const MAX_ARBOLES_POR_CUENTA = 3;

/** Links que no se pueden usar (deben coincidir con crear_arbol en la base). */
export const SLUGS_RESERVADOS = new Set([
  "crear", "a", "api", "admin", "login", "entrar", "registro", "planes", "precios",
  "ayuda", "soporte", "novamark", "demo", "ejemplo", "www", "app",
]);

/** "Familia Pérez 2026" -> "familia-perez-2026" */
export function aSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^(el-)?arbol-(de-)?(la-|los-|las-|el-)?(?=.{3,})/, "") // "el arbol de la familia perez" -> "familia-perez"
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function validarSlug(s: string): string | null {
  if (s.length < 3) return "El link debe tener al menos 3 caracteres.";
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(s)) return "Usa solo letras, números y guiones.";
  if (SLUGS_RESERVADOS.has(s)) return "Ese link está reservado, prueba otro.";
  return null;
}
