import { WHATSAPP_VENTAS } from "./contacto";
import { cacheLife } from "next/cache";
import { aInfoPlan, IDS_PLANES, type InfoPlan, PLANES } from "./planes";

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

/** Planes para la portada (precios editables desde /admin). Sin la migracion 004, los de respaldo. */
/** WhatsApp de ventas: el de Admin > Datos de pago o, si no hay, el de NOVAMARK. */
export async function whatsappVentas(): Promise<string> {
  "use cache";
  cacheLife("minutes");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave || process.env.NEXT_PUBLIC_MODO_DEMO === "1") return WHATSAPP_VENTAS;
  try {
    const r = await fetch(`${url.replace(/\/$/, "")}/rest/v1/ajustes_pago?select=whatsapp&limit=1`, {
      headers: { apikey: clave, Authorization: `Bearer ${clave}` },
    });
    if (!r.ok) return WHATSAPP_VENTAS;
    const [fila] = (await r.json()) as { whatsapp: string | null }[];
    return fila?.whatsapp?.replace(/\D/g, "") || WHATSAPP_VENTAS;
  } catch {
    return WHATSAPP_VENTAS;
  }
}

export async function planesPublicos(): Promise<InfoPlan[]> {
  "use cache";
  cacheLife("minutes");
  const respaldo = IDS_PLANES.map((id) => PLANES[id]);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave || process.env.NEXT_PUBLIC_MODO_DEMO === "1") return respaldo;
  try {
    const r = await fetch(`${url.replace(/\/$/, "")}/rest/v1/planes?select=*&order=orden`, {
      headers: { apikey: clave, Authorization: `Bearer ${clave}` },
    });
    if (!r.ok) return respaldo;
    const filas = (await r.json()) as Parameters<typeof aInfoPlan>[0][];
    return filas.length ? filas.map(aInfoPlan) : respaldo;
  } catch {
    return respaldo;
  }
}
