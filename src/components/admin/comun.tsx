"use client";

import { createContext, useContext } from "react";
import type { Plan } from "@/lib/planes";
import type { Repo } from "@/lib/repo";

/** Repo y aviso compartidos por todas las secciones del panel. */
export const ContextoAdmin = createContext<{ repo: Repo; aviso: (t: string) => void } | null>(null);

export function useAdmin() {
  const c = useContext(ContextoAdmin);
  if (!c) throw new Error("fuera del panel de admin");
  return c;
}

export function Tarjeta({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/[0.03] p-4 ${className}`}>{children}</div>;
}

export function Titulo({ children, accion }: { children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl text-amber-100">{children}</h2>
      {accion}
    </div>
  );
}

const COLORES_PLAN: Record<Plan, string> = {
  gratis: "bg-white/10 text-slate-300",
  plus: "bg-amber-300/20 text-amber-100",
  empresa: "bg-sky-400/20 text-sky-100",
};

export function EtiquetaPlan({ plan, nombre, vencido }: { plan: Plan; nombre?: string; vencido?: boolean }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${vencido ? "bg-red-500/15 text-red-200" : COLORES_PLAN[plan]}`}>
      {nombre ?? plan}
      {vencido ? " · vencido" : ""}
    </span>
  );
}

export function ErrorTexto({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
      {error}
    </p>
  );
}

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-slate-300">{etiqueta}</span>
      {children}
      {ayuda && <span className="text-xs text-slate-500">{ayuda}</span>}
    </label>
  );
}

export const campoChico = "w-full rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none";

const fmtFecha = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });
const fmtFechaHora = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const fecha = (iso: string | null | undefined) => (iso ? fmtFecha.format(new Date(iso)) : "—");
export const fechaHora = (iso: string | null | undefined) => (iso ? fmtFechaHora.format(new Date(iso)) : "—");

/** "2027-01-31" (input date) <-> ISO al final de ese dia en hora local */
export const isoDeDia = (dia: string) => (dia ? new Date(`${dia}T23:59:59`).toISOString() : null);
export function diaDeIso(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function diaEnDias(dias: number | null): string {
  return dias ? diaDeIso(new Date(Date.now() + dias * 86400_000).toISOString()) : "";
}
