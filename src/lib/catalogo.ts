import type { Arbol, Decorado } from "./tipos";

/**
 * Catalogo de decorados. Debe coincidir con la tabla `decorados` de Supabase
 * (supabase/schema.sql) y con los nodos Deco_* de /modelos/decorados.glb.
 * Basicos: siempre disponibles. Premium: el dueno del arbol los desbloquea.
 */
const lista: [string, string, Decorado["nivel"]][] = [
  ["bola_roja", "Bola roja", "basico"],
  ["bola_azul", "Bola azul", "basico"],
  ["campana", "Campana", "basico"],
  ["baston", "Bastón de caramelo", "basico"],
  ["copo", "Copo de nieve", "basico"],
  ["galleta", "Galleta de jengibre", "premium"],
  ["muneco", "Muñeco de nieve", "premium"],
  ["papa_noel", "Papá Noel", "premium"],
  ["reno", "Reno", "premium"],
  ["pinguino", "Pingüino", "premium"],
  ["calcetin", "Calcetín", "basico"],
  ["regalo", "Regalo", "basico"],
  ["sobre", "Sobre", "basico"],
  ["guantes", "Guantes", "basico"],
  ["lazo", "Lazo", "basico"],
  ["acebo", "Acebo", "basico"],
  ["pina", "Piña", "basico"],
  ["casita", "Casita de jengibre", "premium"],
  ["chocolate", "Chocolate caliente", "premium"],
  ["caballito", "Caballito de madera", "premium"],
];

export const DECORADOS: Decorado[] = lista.map(([id, nombre, nivel]) => ({
  id,
  nombre,
  nivel,
  miniatura: `/decorados/${id}.png`,
}));

export const DECORADO_POR_ID = Object.fromEntries(DECORADOS.map((d) => [d.id, d]));

/** Nombre del nodo en decorados.glb: bola_roja -> Deco_BolaRoja */
export function nodoDecorado(id: string): string {
  return "Deco_" + id.split("_").map((p) => p[0].toUpperCase() + p.slice(1)).join("");
}

/** Incluido en el paquete del arbol, o regalado a ese arbol desde /admin. */
export function decoradoDisponible(d: Decorado, arbol: Pick<Arbol, "infoPlan" | "desbloqueados">): boolean {
  const lista = arbol.infoPlan.decorados;
  return lista === null || lista.includes(d.id) || arbol.desbloqueados.includes(d.id);
}

/** Mensajes aprobados necesarios para que el arbol llegue a su tamano completo. */
export const MENSAJES_ARBOL_COMPLETO = 60;
export const LIMITE_TEXTO = 280;
export const LIMITE_NOMBRE = 40;
