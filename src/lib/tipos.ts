export type NivelDecorado = "basico" | "premium";
export type EstadoMensaje = "pendiente" | "aprobado" | "oculto";
export type Moderacion = "previa" | "instantanea";

export interface Decorado {
  id: string;
  nombre: string;
  nivel: NivelDecorado;
  miniatura: string;
}

import type { Plan } from "./planes";

export interface Arbol {
  id: string;
  slug: string;
  titulo: string;
  ownerId: string | null;
  nivel: number;
  plan: Plan;
  moderacion: Moderacion;
  /** ids de decorados premium desbloqueados para este arbol */
  desbloqueados: string[];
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
