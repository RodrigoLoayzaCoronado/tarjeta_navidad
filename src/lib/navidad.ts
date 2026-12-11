import type { Mensaje } from "./tipos";

/** Proximo 25 de diciembre a las 00:00 (hora local). Desde el 25 en adelante, el del ano siguiente. */
export function proximaNavidad(desde: Date = new Date()): Date {
  const esteAno = new Date(desde.getFullYear(), 11, 25, 0, 0, 0, 0);
  return desde.getTime() < esteAno.getTime() ? esteAno : new Date(desde.getFullYear() + 1, 11, 25, 0, 0, 0, 0);
}

/** true mientras el mensaje siga cerrado (todavia no llega su fecha). */
export function sigueCerrado(m: Pick<Mensaje, "cerrado" | "abreEn">, ahora: number): boolean {
  return m.cerrado && !!m.abreEn && ahora < new Date(m.abreEn).getTime();
}

export interface Cuenta {
  dias: number;
  horas: number;
  minutos: number;
  segundos: number;
}

export function cuentaRegresiva(hasta: string | Date, ahora: number): Cuenta {
  const ms = Math.max(0, new Date(hasta).getTime() - ahora);
  const s = Math.floor(ms / 1000);
  return {
    dias: Math.floor(s / 86400),
    horas: Math.floor((s % 86400) / 3600),
    minutos: Math.floor((s % 3600) / 60),
    segundos: s % 60,
  };
}

const fmtFecha = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" });

/** "25 de diciembre de 2026" */
export function fechaLarga(d: string | Date): string {
  return fmtFecha.format(new Date(d));
}
