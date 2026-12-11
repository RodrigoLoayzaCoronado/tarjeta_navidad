"use client";

import { useEffect, useState } from "react";
import { DECORADO_POR_ID } from "@/lib/catalogo";
import { cuentaRegresiva, fechaLarga, sigueCerrado } from "@/lib/navidad";
import { obtenerRepo } from "@/lib/repo";
import type { Mensaje } from "@/lib/tipos";
import { Avatar } from "./Avatar";

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

export function haceCuanto(iso: string): string {
  const seg = (new Date(iso).getTime() - Date.now()) / 1000;
  const tramos: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [u, s] of tramos) if (Math.abs(seg) >= s) return rtf.format(Math.round(seg / s), u);
  return "ahora";
}

/** Textos de mensajes cerrados ya abiertos (no se vuelven a pedir en cada hover). */
const abiertos = new Map<string, string>();

/** Hora actual que se actualiza cada segundo mientras `activo`. */
export function useAhora(activo: boolean): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (!activo) return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [activo]);
  return ahora;
}

/** Cuenta regresiva hasta que se abre un mensaje cerrado. */
export function CuentaRegresiva({ hasta, ahora, compacta = false }: { hasta: string; ahora: number; compacta?: boolean }) {
  const c = cuentaRegresiva(hasta, ahora);
  const partes: [number, string][] = [
    [c.dias, c.dias === 1 ? "día" : "días"],
    [c.horas, "horas"],
    [c.minutos, "min"],
    [c.segundos, "seg"],
  ];
  return (
    <div className={`grid grid-cols-4 ${compacta ? "gap-1" : "gap-1.5"}`} role="timer" aria-label={`Faltan ${c.dias} días, ${c.horas} horas y ${c.minutos} minutos`}>
      {partes.map(([n, et]) => (
        <div key={et} className="rounded-xl border border-amber-200/20 bg-amber-300/[0.07] px-1 py-1.5 text-center">
          <span className={`block font-semibold tabular-nums text-amber-100 ${compacta ? "text-base" : "text-xl"}`}>
            {String(n).padStart(2, "0")}
          </span>
          <span className="block text-[10px] uppercase tracking-wide text-slate-400">{et}</span>
        </div>
      ))}
    </div>
  );
}

/** Tarjeta que aparece al pasar el cursor (o tocar) un decorado. */
export function TarjetaMensaje({ mensaje, onCerrar }: { mensaje: Mensaje; onCerrar?: () => void }) {
  const deco = DECORADO_POR_ID[mensaje.decoradoId];
  const ahora = useAhora(mensaje.cerrado);
  const cerrado = sigueCerrado(mensaje, ahora);
  const [texto, setTexto] = useState<string | null>(() => (mensaje.cerrado ? (abiertos.get(mensaje.id) ?? null) : mensaje.texto));

  // Llego Navidad: se pide el texto a la base (que solo lo entrega desde esa fecha).
  // Si el reloj del equipo va adelantado se reintenta unas veces.
  useEffect(() => {
    if (!mensaje.cerrado || cerrado || abiertos.has(mensaje.id)) return;
    let vivo = true;
    let intentos = 0;
    let t: ReturnType<typeof setTimeout> | undefined;
    const pedir = async () => {
      const r = await obtenerRepo()
        .textoCerrado(mensaje.id)
        .catch(() => null);
      if (!vivo) return;
      if (r) {
        abiertos.set(mensaje.id, r);
        setTexto(r);
      } else if (++intentos < 12) {
        t = setTimeout(pedir, 5000);
      }
    };
    t = setTimeout(pedir, 0);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [mensaje.cerrado, mensaje.id, cerrado]);

  return (
    <div className="tarjeta-entrada relative w-[min(78vw,280px)] select-none rounded-2xl border border-amber-200/25 bg-slate-950/80 p-4 text-left text-slate-100 shadow-2xl shadow-black/50 backdrop-blur-md">
      {onCerrar && (
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      )}
      <div className="flex items-center gap-3">
        <Avatar nombre={mensaje.nombre} url={mensaje.avatarUrl} tam={44} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-amber-100">{mensaje.nombre}</p>
          <p className="text-xs text-slate-400">
            {deco?.nombre ?? "Decorado"} · {haceCuanto(mensaje.creadoEn)}
          </p>
        </div>
      </div>

      {cerrado && mensaje.abreEn ? (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden>
              🔒
            </span>
            <div>
              <p className="text-sm font-semibold text-amber-100">Mensaje cerrado</p>
              <p className="text-xs text-slate-400">Se abrirá en Navidad · {fechaLarga(mensaje.abreEn)}</p>
            </div>
          </div>
          <div className="mt-3">
            <CuentaRegresiva hasta={mensaje.abreEn} ahora={ahora} />
          </div>
        </div>
      ) : mensaje.cerrado ? (
        <div className="mt-3">
          <p className="text-xs font-medium text-amber-200">🎁 Abierto en Navidad</p>
          <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-snug">{texto ?? "Abriendo…"}</p>
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-snug">{mensaje.texto}</p>
      )}
    </div>
  );
}
