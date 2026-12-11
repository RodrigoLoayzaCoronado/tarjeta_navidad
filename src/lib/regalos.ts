/** Figuras de regalo bajo el arbol (deben coincidir con _figura_valida() de la migracion 006). */
export interface Figura {
  id: string;
  nombre: string;
  emoji: string;
  /** color principal (para la miniatura del selector) */
  color: string;
}

export const FIGURAS: Figura[] = [
  { id: "caja_roja", nombre: "Caja roja", emoji: "🎁", color: "#d83a3a" },
  { id: "caja_azul", nombre: "Caja azul", emoji: "🎁", color: "#3a6fd8" },
  { id: "caja_verde", nombre: "Caja verde", emoji: "🎁", color: "#2f9e5a" },
  { id: "caja_dorada", nombre: "Caja dorada", emoji: "🎁", color: "#e0a92e" },
  { id: "caja_morada", nombre: "Caja morada", emoji: "🎁", color: "#8a4fd0" },
  { id: "caja_rosa", nombre: "Caja rosa", emoji: "🎁", color: "#ec6fa8" },
  { id: "caja_alta", nombre: "Caja alta", emoji: "🎁", color: "#f3f0e8" },
  { id: "osito", nombre: "Osito", emoji: "🧸", color: "#a8703f" },
  { id: "duende", nombre: "Duende", emoji: "🧝", color: "#2f9e5a" },
  { id: "llama", nombre: "Llamita", emoji: "🦙", color: "#f1e4cf" },
  { id: "muneco", nombre: "Muñeco de nieve", emoji: "⛄", color: "#ffffff" },
  { id: "pinguino", nombre: "Pingüino", emoji: "🐧", color: "#1d2433" },
];

export const FIGURA_POR_ID: Record<string, Figura> = Object.fromEntries(FIGURAS.map((f) => [f.id, f]));

/** Limite por paquete si la base aun no tiene la migracion 006. */
export const REGALOS_POR_PLAN: Record<string, number> = { gratis: 2, plus: 12, empresa: 25 };

export function figuraAlAzar(): string {
  return FIGURAS[Math.floor(Math.random() * FIGURAS.length)].id;
}

/** Texto del monto: "Bs 50" / "50 US$". */
export function montoRegalo(monto: number | null, moneda: string): string | null {
  if (monto == null) return null;
  if (moneda === "BOB") return `Bs ${monto.toLocaleString("es-BO", { maximumFractionDigits: 2 })}`;
  try {
    return monto.toLocaleString("es-BO", { style: "currency", currency: moneda, maximumFractionDigits: 2 });
  } catch {
    return `${monto} ${moneda}`;
  }
}

/** Mensaje que el visitante envia por WhatsApp al dueno. */
export function textoWhatsAppRegalo(nombre: string, titulo: string): string {
  const a = nombre ? ` ${nombre}` : "";
  return `¡Hola${a}! 🎄 Vi tu árbol de Navidad «${titulo}» y quiero hacerte un regalito. ¿Me pasas tu QR?`;
}
