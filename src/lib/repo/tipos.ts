import type { Arbol, EstadoMensaje, Mensaje, Moderacion, NuevoMensaje, Sesion } from "../tipos";

export type EventoMensaje =
  | { tipo: "nuevo"; mensaje: Mensaje }
  | { tipo: "cambio"; mensaje: Mensaje }
  | { tipo: "borrado"; id: string };

/** Acceso a datos. La UI solo habla con esta interfaz (demo local o Supabase). */
export interface Repo {
  modo: "demo" | "supabase";
  /** null si no existe un arbol con ese link. */
  cargarArbol(slug: string): Promise<Arbol | null>;
  /** Visitantes reciben solo aprobados; el dueno recibe todos (lo decide el backend). */
  listarMensajes(arbolId: string): Promise<Mensaje[]>;
  crearMensaje(nuevo: NuevoMensaje): Promise<Mensaje>;
  /** Texto de un mensaje cerrado; null si aun no llega su fecha (lo decide el backend). */
  textoCerrado(id: string): Promise<string | null>;
  cambiarEstado(id: string, estado: EstadoMensaje): Promise<void>;
  eliminarMensaje(id: string): Promise<void>;
  actualizarArbol(id: string, cambios: { titulo?: string; moderacion?: Moderacion }): Promise<void>;
  suscribir(arbolId: string, cb: (e: EventoMensaje) => void): () => void;
  sesion(): Promise<Sesion | null>;
  alCambiarSesion(cb: (s: Sesion | null) => void): () => void;
  /** Redirige a Google; vuelve a `volverA` (por defecto la pagina actual). */
  entrarConGoogle(volverA?: string): Promise<void>;
  /** Crea la cuenta. Si el proyecto exige confirmar el correo, `confirmar` es true y no hay sesion aun. */
  registrar(correo: string, clave: string, volverA: string): Promise<{ confirmar: boolean }>;
  /** Envia el enlace para crear una contrasena nueva; el enlace vuelve a `volverA`. */
  recuperarClave(correo: string, volverA: string): Promise<void>;
  /** Cambia la contrasena del usuario con sesion (tras abrir el enlace de recuperacion). */
  cambiarClave(nueva: string): Promise<void>;
  reenviarConfirmacion(correo: string, volverA: string): Promise<void>;
  slugDisponible(slug: string): Promise<boolean>;
  /** Crea un arbol del usuario con sesion. Devuelve el slug final. */
  crearArbol(slug: string, titulo: string): Promise<string>;
  misArboles(): Promise<Arbol[]>;
  /** Acceso del dueno con correo y contrasena. Devuelve la sesion iniciada. */
  entrarConCorreo(correo: string, clave: string): Promise<Sesion | null>;
  salir(): Promise<void>;
}
