/**
 * Repositorio con Supabase (Postgres + Storage + Auth Google + Realtime).
 * Las reglas de acceso viven en la base (RLS y triggers de supabase/schema.sql):
 * el cliente no puede aprobar, elegir slot ni usar decorados bloqueados.
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Plan } from "../planes";
import type { Arbol, Mensaje, Sesion } from "../tipos";
import type { EventoMensaje, Repo } from "./tipos";

interface FilaMensaje {
  id: string;
  arbol_id: string;
  decorado_id: string;
  slot: number;
  nombre: string;
  avatar_url: string | null;
  texto: string;
  estado: Mensaje["estado"];
  creado_en: string;
  cerrado: boolean | null;
  abre_en: string | null;
}

interface FilaArbol {
  id: string;
  slug: string;
  titulo: string;
  owner_id: string | null;
  nivel: number;
  plan: Plan;
  moderacion: Arbol["moderacion"];
  arbol_decorados: { decorado_id: string }[] | null;
}

const COLUMNAS_ARBOL = "id, slug, titulo, owner_id, nivel, plan, moderacion, arbol_decorados(decorado_id)";

function aArbol(f: FilaArbol): Arbol {
  return {
    id: f.id,
    slug: f.slug,
    titulo: f.titulo,
    ownerId: f.owner_id,
    nivel: f.nivel,
    plan: f.plan ?? "gratis",
    moderacion: f.moderacion,
    desbloqueados: (f.arbol_decorados ?? []).map((r) => r.decorado_id),
  };
}

const COLUMNAS_BASE = "id, arbol_id, decorado_id, slot, nombre, avatar_url, texto, estado, creado_en";
const COLUMNAS = `${COLUMNAS_BASE}, cerrado, abre_en`;

/** La base aun no tiene la migracion 003 (mensajes cerrados): se sigue funcionando sin ellos. */
function faltaMigracionCerrados(e: { code?: string; message?: string } | null): boolean {
  return !!e && (e.code === "42703" || /cerrado|abre_en/i.test(e.message ?? ""));
}

function aMensaje(f: FilaMensaje): Mensaje {
  return {
    id: f.id,
    arbolId: f.arbol_id,
    decoradoId: f.decorado_id,
    slot: f.slot,
    nombre: f.nombre,
    avatarUrl: f.avatar_url,
    texto: f.texto,
    estado: f.estado,
    creadoEn: f.creado_en,
    cerrado: !!f.cerrado,
    abreEn: f.abre_en ?? null,
  };
}

function aSesion(u: User | null | undefined): Sesion | null {
  if (!u) return null;
  const meta = u.user_metadata ?? {};
  return {
    userId: u.id,
    nombre: (meta.full_name || meta.name || u.email || "Invitado") as string,
    avatarUrl: (meta.avatar_url || meta.picture || null) as string | null,
    email: u.email ?? null,
  };
}

export function crearRepoSupabase(url: string, clave: string): Repo {
  const sb: SupabaseClient = createClient(url, clave, {
    auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true },
  });

  return {
    modo: "supabase",

    async cargarArbol(slug) {
      const { data, error } = await sb
        .from("arboles")
        .select(COLUMNAS_ARBOL)
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data ? aArbol(data as FilaArbol) : null;
    },

    async listarMensajes(arbolId) {
      const consulta = (cols: string) =>
        sb.from("mensajes").select(cols).eq("arbol_id", arbolId).order("creado_en", { ascending: true });
      let { data, error } = await consulta(COLUMNAS);
      if (faltaMigracionCerrados(error)) ({ data, error } = await consulta(COLUMNAS_BASE));
      if (error) throw error;
      return (data as unknown as FilaMensaje[]).map(aMensaje);
    },

    async crearMensaje(n) {
      let avatarUrl = n.avatarUrl ?? null;
      if (n.foto) {
        const ruta = `${n.arbolId}/${crypto.randomUUID()}.webp`;
        const { error: e1 } = await sb.storage
          .from("avatares")
          .upload(ruta, n.foto, { contentType: "image/webp", upsert: false });
        if (e1) throw e1;
        avatarUrl = sb.storage.from("avatares").getPublicUrl(ruta).data.publicUrl;
      }
      // Un visitante no puede leer mensajes pendientes (RLS), asi que se inserta sin
      // devolver la fila y solo se relee si quedo aprobado (moderacion instantanea).
      const id = crypto.randomUUID();
      const { error } = await sb.from("mensajes").insert({
        id,
        arbol_id: n.arbolId,
        decorado_id: n.decoradoId,
        nombre: n.nombre.trim(),
        texto: n.texto.trim(),
        avatar_url: avatarUrl,
        // el texto de un mensaje cerrado lo guarda la base aparte (ver migracion 003)
        ...(n.cerrado ? { cerrado: true, abre_en: n.abreEn } : {}),
      });
      if (error) throw error;
      const leida = await sb.from("mensajes").select(COLUMNAS).eq("id", id).maybeSingle();
      const data = faltaMigracionCerrados(leida.error)
        ? (await sb.from("mensajes").select(COLUMNAS_BASE).eq("id", id).maybeSingle()).data
        : leida.data;
      if (data) return aMensaje(data as unknown as FilaMensaje);
      return {
        id,
        arbolId: n.arbolId,
        decoradoId: n.decoradoId,
        slot: -1,
        nombre: n.nombre.trim(),
        avatarUrl,
        texto: n.texto.trim(),
        estado: "pendiente",
        creadoEn: new Date().toISOString(),
        cerrado: !!n.cerrado,
        abreEn: n.cerrado ? (n.abreEn ?? null) : null,
      };
    },

    async textoCerrado(id) {
      const { data, error } = await sb.from("mensajes_cerrados").select("texto").eq("mensaje_id", id).maybeSingle();
      if (error) throw error;
      return (data as { texto: string } | null)?.texto ?? null;
    },

    async cambiarEstado(id, estado) {
      const { error } = await sb.from("mensajes").update({ estado }).eq("id", id);
      if (error) throw error;
    },

    async eliminarMensaje(id) {
      const { error } = await sb.from("mensajes").delete().eq("id", id);
      if (error) throw error;
    },

    async actualizarArbol(id, cambios) {
      const { error } = await sb.from("arboles").update(cambios).eq("id", id);
      if (error) throw error;
    },

    suscribir(arbolId, cb) {
      const canal = sb
        .channel(`mensajes-${arbolId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "mensajes", filter: `arbol_id=eq.${arbolId}` },
          (p) => {
            const e: EventoMensaje =
              p.eventType === "DELETE"
                ? { tipo: "borrado", id: (p.old as { id: string }).id }
                : {
                    tipo: p.eventType === "INSERT" ? "nuevo" : "cambio",
                    mensaje: aMensaje(p.new as FilaMensaje),
                  };
            cb(e);
          },
        )
        .subscribe();
      return () => {
        sb.removeChannel(canal);
      };
    },

    async sesion() {
      const { data } = await sb.auth.getSession();
      return aSesion(data.session?.user);
    },

    alCambiarSesion(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, s) => cb(aSesion(s?.user)));
      return () => data.subscription.unsubscribe();
    },

    async entrarConCorreo(correo, clave) {
      const { data, error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
      if (error) throw error;
      return aSesion(data.user);
    },

    async entrarConGoogle(volverA) {
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: volverA ?? window.location.href.split("#")[0] },
      });
      if (error) throw error;
    },

    async registrar(correo, clave, volverA) {
      const { data, error } = await sb.auth.signUp({
        email: correo,
        password: clave,
        options: { emailRedirectTo: volverA },
      });
      if (error) throw error;
      // Si el correo ya existia, Supabase devuelve un usuario sin identidades (sin revelar si existe)
      if (data.user && data.user.identities?.length === 0) throw new Error("User already registered");
      return { confirmar: !data.session };
    },

    async recuperarClave(correo, volverA) {
      const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: volverA });
      if (error) throw error;
    },

    async cambiarClave(nueva) {
      const { error } = await sb.auth.updateUser({ password: nueva });
      if (error) throw error;
    },

    async reenviarConfirmacion(correo, volverA) {
      const { error } = await sb.auth.resend({ type: "signup", email: correo, options: { emailRedirectTo: volverA } });
      if (error) throw error;
    },

    async slugDisponible(slug) {
      const { count, error } = await sb.from("arboles").select("id", { count: "exact", head: true }).eq("slug", slug);
      if (error) throw error;
      return count === 0;
    },

    async crearArbol(slug, titulo) {
      const { data, error } = await sb.rpc("crear_arbol", { p_slug: slug, p_titulo: titulo });
      if (error) throw error;
      return data as string;
    },

    async misArboles() {
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return [];
      const { data, error } = await sb
        .from("arboles")
        .select(COLUMNAS_ARBOL)
        .eq("owner_id", u.user.id)
        .order("creado_en", { ascending: true });
      if (error) throw error;
      return (data as FilaArbol[]).map(aArbol);
    },

    async salir() {
      await sb.auth.signOut();
    },
  };
}
