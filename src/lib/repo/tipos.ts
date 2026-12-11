import type { InfoPlan, Plan } from "../planes";
import type {
  AjustesPago,
  Arbol,
  ConfigRegalos,
  EstadoMensaje,
  EstadoPedido,
  Mensaje,
  Moderacion,
  NuevoMensaje,
  NuevoRegalo,
  Pedido,
  Regalo,
  Sesion,
} from "../tipos";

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

  // --- compra de planes (dueno)
  /** Planes desde la base (o los de respaldo), ordenados. */
  planes(): Promise<InfoPlan[]>;
  ajustesPago(): Promise<AjustesPago>;
  /** Pedidos del dueno para un arbol, mas recientes primero. */
  pedidosDeArbol(arbolId: string): Promise<Pedido[]>;
  solicitarPlan(arbolId: string, plan: Plan): Promise<Pedido>;
  cancelarPedido(id: string): Promise<void>;

  // --- regalos bajo el arbol (migracion 006)
  /** Regalos visibles; a los visitantes el monto oculto les llega como null. */
  regalosDe(arbolId: string): Promise<Regalo[]>;
  /** Todos los regalos con monto (solo el dueno). */
  regalosDueno(arbolId: string): Promise<Regalo[]>;
  guardarRegalo(arbolId: string, r: NuevoRegalo, id?: string): Promise<Regalo>;
  eliminarRegalo(id: string): Promise<void>;
  configRegalos(arbolId: string): Promise<ConfigRegalos>;
  configurarRegalos(arbolId: string, c: ConfigRegalos): Promise<void>;
  /** WhatsApp del dueno para regalar; null si no recibe regalos. */
  whatsappRegalo(arbolId: string): Promise<string | null>;

  /** Superadmin */
  admin: AdminApi;
}

/** Panel de superadmin (/admin). Todo lo valida la base con es_superadmin(). */
export interface ResumenAdmin {
  arboles: number;
  cuentas: number;
  mensajes: number;
  mensajesSemana: number;
  porPlan: Record<string, number>;
  pedidosPendientes: number;
  ingresos: Record<string, number>;
  ingresosMes: Record<string, number>;
  vencenPronto: number;
}

export interface ArbolAdmin {
  id: string;
  slug: string;
  titulo: string;
  ownerId: string | null;
  correo: string | null;
  plan: Plan;
  planVigente: Plan;
  planHasta: string | null;
  mensajes: number;
  desbloqueados: string[];
  creadoEn: string;
}

export interface RegistroAdmin {
  id: number;
  correo: string | null;
  accion: string;
  detalle: Record<string, unknown>;
  creadoEn: string;
}

export interface Administrador {
  userId: string;
  correo: string | null;
  creadoEn: string;
}

export interface NuevaVenta {
  slug: string;
  plan: Plan;
  monto: number | null;
  moneda: string;
  metodo?: string;
  referencia?: string;
  notas?: string;
  /** true: ya pagado, activa el plan ahora */
  pagado: boolean;
  /** fin del plan; null = segun los dias de vigencia del plan */
  hasta?: string | null;
}

export interface AdminApi {
  esSuperadmin(): Promise<boolean>;
  resumen(): Promise<ResumenAdmin>;
  arboles(buscar: string): Promise<ArbolAdmin[]>;
  cambiarPlan(arbolId: string, plan: Plan, hasta: string | null, nota?: string): Promise<void>;
  decorado(arbolId: string, decoradoId: string, activar: boolean): Promise<void>;
  pedidos(estado: EstadoPedido | null): Promise<Pedido[]>;
  crearVenta(v: NuevaVenta): Promise<Pedido>;
  marcarPedido(
    id: string,
    estado: Exclude<EstadoPedido, "pendiente">,
    extra?: { metodo?: string; referencia?: string; notas?: string; hasta?: string | null },
  ): Promise<void>;
  guardarPlan(p: InfoPlan): Promise<void>;
  guardarAjustes(a: AjustesPago): Promise<void>;
  admins(): Promise<Administrador[]>;
  agregarAdmin(correo: string): Promise<void>;
  quitarAdmin(userId: string): Promise<void>;
  registro(): Promise<RegistroAdmin[]>;
}
