export type NivelDecorado = "basico" | "premium";
export type EstadoMensaje = "pendiente" | "aprobado" | "oculto";
export type Moderacion = "previa" | "instantanea";

export interface Decorado {
  id: string;
  nombre: string;
  nivel: NivelDecorado;
  miniatura: string;
}

import type { InfoPlan, Plan } from "./planes";

export interface Arbol {
  id: string;
  slug: string;
  titulo: string;
  ownerId: string | null;
  nivel: number;
  /** plan que rige hoy (si el pagado vencio, "gratis") */
  plan: Plan;
  /** plan contratado y hasta cuando (null = no vence) */
  planContratado: Plan;
  planHasta: string | null;
  /** limites y ventajas del plan vigente */
  infoPlan: InfoPlan;
  moderacion: Moderacion;
  /** ids de decorados premium desbloqueados para este arbol */
  desbloqueados: string[];
  /** el dueno recibe regalos por WhatsApp (migracion 006) */
  regalosActivos: boolean;
  /** nombre que ve el visitante: "¿Quieres hacerle un regalo a Melani?" ("" = titulo del arbol) */
  regalosNombre: string;
}

export interface Regalo {
  id: string;
  arbolId: string;
  de: string;
  /** null si el dueno no lo muestra (los visitantes nunca reciben el monto oculto) */
  monto: number | null;
  moneda: string;
  mostrarMonto: boolean;
  agradecimiento: string;
  figura: string;
  creadoEn: string;
}

export interface NuevoRegalo {
  de: string;
  monto: number | null;
  moneda: string;
  mostrarMonto: boolean;
  agradecimiento: string;
  figura: string;
}

export interface ConfigRegalos {
  activo: boolean;
  whatsapp: string;
  nombre: string;
}

export interface Mensaje {
  id: string;
  arbolId: string;
  decoradoId: string;
  slot: number;
  nombre: string;
  avatarUrl: string | null;
  texto: string;
  estado: EstadoMensaje;
  creadoEn: string;
  /** Mensaje cerrado: su texto no se puede leer hasta `abreEn` (Navidad). */
  cerrado: boolean;
  abreEn: string | null;
}

export interface Sesion {
  userId: string;
  nombre: string;
  avatarUrl: string | null;
  email: string | null;
}

export interface NuevoMensaje {
  arbolId: string;
  decoradoId: string;
  nombre: string;
  texto: string;
  /** foto subida por quien no usa Google (ya recortada y comprimida) */
  foto?: Blob | null;
  /** foto de Google u otra URL ya alojada */
  avatarUrl?: string | null;
  /** cerrado hasta Navidad: se abre en `abreEn` */
  cerrado?: boolean;
  abreEn?: string | null;
}

export type EstadoPedido = "pendiente" | "pagado" | "cancelado" | "reembolsado";

/** Compra de un plan: la pide el dueno (o la registra el superadmin) y se activa al confirmarse el pago. */
export interface Pedido {
  id: string;
  codigo: string;
  estado: EstadoPedido;
  planId: Plan;
  monto: number | null;
  moneda: string;
  metodo: string | null;
  referencia: string | null;
  notas: string | null;
  origen: "dueno" | "admin";
  creadoEn: string;
  pagadoEn: string | null;
  venceEn: string | null;
  arbolId: string | null;
  /** solo en el panel de admin */
  slug?: string | null;
  titulo?: string | null;
  correo?: string | null;
}

/** Como pagar: lo configura el superadmin y lo ve el dueno al pedir un plan. */
export interface AjustesPago {
  instrucciones: string;
  /** solo digitos, con codigo de pais */
  whatsapp: string;
  correo: string;
}
