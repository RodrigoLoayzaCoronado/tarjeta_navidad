/**
 * Planes del producto. El dueno del arbol paga (pago unico por temporada).
 * Los limites reales se aplican en la base (supabase/migraciones/002_multi_arbol.sql);
 * aqui solo se describen para mostrarlos en la web. Si cambias un limite, cambia ambos.
 */
export type Plan = "gratis" | "plus" | "empresa";

export interface InfoPlan {
  id: Plan;
  nombre: string;
  /** Precio a mostrar, p. ej. "US$ 7". null = aun sin precio ("Próximamente"). */
  precio: string | null;
  resumen: string;
  /** null = sin limite */
  maxMensajes: number | null;
  especiales: boolean;
  marcaNovamark: boolean;
  ventajas: string[];
}

export const PLANES: Record<Plan, InfoPlan> = {
  gratis: {
    id: "gratis",
    nombre: "Gratis",
    precio: "Gratis",
    resumen: "Para probar y compartir con los tuyos.",
    maxMensajes: 30,
    especiales: false,
    marcaNovamark: true,
    ventajas: ["Árbol 3D animado", "12 decorados básicos", "Hasta 30 mensajes", "Revisas cada mensaje antes de publicarlo"],
  },
  plus: {
    id: "plus",
    nombre: "Plus",
    precio: null,
    resumen: "Para familias, grupos de amigos y equipos.",
    maxMensajes: null,
    especiales: true,
    marcaNovamark: false,
    ventajas: ["Todo lo del plan Gratis", "Los 20 decorados, incluidos los especiales", "Mensajes ilimitados", "Sin marca NOVAMARK"],
  },
  empresa: {
    id: "empresa",
    nombre: "Empresa",
    precio: null,
    resumen: "Para marcas que saludan a clientes y colaboradores.",
    maxMensajes: null,
    especiales: true,
    marcaNovamark: false,
    ventajas: ["Todo lo del plan Plus", "Logo y colores de tu marca", "Decorado con tu logo", "Varios administradores"],
  },
};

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
