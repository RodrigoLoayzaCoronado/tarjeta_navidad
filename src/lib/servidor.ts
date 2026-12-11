import { cacheLife } from "next/cache";

/** Titulo publico de un arbol para las vistas previas al compartir (cache de minutos). */
export async function tituloPublico(slug: string): Promise<string | null> {
  "use cache";
  cacheLife("minutes");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; // la integracion de Vercel puede usar cualquiera de los dos nombres
  if (!url || !clave) return slug === "novamark" ? "El árbol de NOVAMARK" : null;
  try {
    const r = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/arboles?slug=eq.${encodeURIComponent(slug)}&select=titulo`,
      { headers: { apikey: clave, Authorization: `Bearer ${clave}` } },
    );
    if (!r.ok) return null;
    const filas = (await r.json()) as { titulo: string }[];
    return filas[0]?.titulo ?? null;
  } catch {
    return null;
  }
}
