import { crearRepoDemo } from "./demo";
import { crearRepoSupabase } from "./supabase";
import type { Repo } from "./tipos";

let repo: Repo | null = null;

/** Supabase si hay claves en el entorno (y no se fuerza NEXT_PUBLIC_MODO_DEMO=1); si no, demo local. */
export function obtenerRepo(): Repo {
  if (repo) return repo;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; // la integracion de Vercel puede usar cualquiera de los dos nombres
  const forzarDemo = process.env.NEXT_PUBLIC_MODO_DEMO === "1";
  repo = url && clave && !forzarDemo ? crearRepoSupabase(url, clave) : crearRepoDemo();
  return repo;
}

export type { EventoMensaje, Repo } from "./tipos";
