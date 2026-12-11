/**
 * Nivel del arbol: empieza en 1 y sube 1 por cada mensaje publicado.
 * Cada tramo de niveles tiene un titulo.
 */
export interface InfoNivel {
  nivel: number;
  titulo: string;
  emoji: string;
  /** Nivel en que empieza el siguiente titulo (null si es el ultimo). */
  siguienteTitulo: { nivel: number; titulo: string } | null;
}

/** [desde el nivel, titulo, emoji] en orden creciente. */
const TITULOS: [number, string, string][] = [
  [1, "Semillita", "🌱"],
  [2, "Brote navideño", "🌿"],
  [6, "Arbolito", "🎄"],
  [11, "Pino alegre", "✨"],
  [21, "Abeto brillante", "🌟"],
  [36, "Gran árbol", "🏆"],
  [61, "Árbol legendario", "👑"],
];

export function infoNivel(mensajesPublicados: number): InfoNivel {
  const nivel = 1 + Math.max(0, mensajesPublicados);
  let i = 0;
  while (i + 1 < TITULOS.length && nivel >= TITULOS[i + 1][0]) i++;
  const [, titulo, emoji] = TITULOS[i];
  const sig = TITULOS[i + 1];
  return { nivel, titulo, emoji, siguienteTitulo: sig ? { nivel: sig[0], titulo: sig[1] } : null };
}
