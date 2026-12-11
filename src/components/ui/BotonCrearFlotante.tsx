"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const CLAVE = "aviso-crear-cerrado";
const DESTINO = "/#planes";

/**
 * Boton flotante para visitantes: lleva a la portada, seccion de paquetes.
 * A los pocos segundos muestra una burbuja que se puede cerrar (se recuerda en la sesion).
 */
export function BotonCrearFlotante() {
  const [burbuja, setBurbuja] = useState(false);

  useEffect(() => {
    const mostrar = setTimeout(() => {
      if (sessionStorage.getItem(CLAVE) !== "1") setBurbuja(true);
    }, 4000);
    const ocultar = setTimeout(() => setBurbuja(false), 16000);
    return () => {
      clearTimeout(mostrar);
      clearTimeout(ocultar);
    };
  }, []);

  const cerrar = () => {
    setBurbuja(false);
    sessionStorage.setItem(CLAVE, "1");
  };

  return (
    <div className="pointer-events-none fixed bottom-32 right-3 z-30 flex flex-col items-end gap-2 md:bottom-8 md:right-6">
      {burbuja && (
        <div
          role="status"
          className="tarjeta-entrada pointer-events-auto relative max-w-[15rem] rounded-2xl border border-amber-200/30 bg-slate-950/90 py-3 pl-4 pr-8 text-sm text-slate-200 shadow-[0_0_30px_rgba(251,191,36,0.25)] backdrop-blur-md"
        >
          <p className="font-semibold text-amber-100">¿Quieres tu propio árbol?</p>
          <p className="mt-0.5 text-xs text-slate-300">Crea uno gratis y comparte el link con tu familia o equipo.</p>
          <Link href={DESTINO} className="mt-2 inline-block text-xs font-semibold text-amber-200 underline underline-offset-2">
            Ver paquetes →
          </Link>
          <button
            type="button"
            onClick={cerrar}
            aria-label="Cerrar aviso"
            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
          <span
            aria-hidden
            className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 border-b border-r border-amber-200/30 bg-slate-950/90"
          />
        </div>
      )}
      <Link
        href={DESTINO}
        title="Crea tu arbolito gratis"
        className="group pointer-events-auto flex items-center gap-2 rounded-full border border-amber-200/40 bg-slate-950/80 py-2 pl-2 pr-3 text-sm font-semibold text-amber-100 shadow-lg backdrop-blur-md transition hover:border-amber-200/80 hover:bg-slate-900"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-300 text-base text-slate-950" aria-hidden>
          🎄
        </span>
        <span>
          Crea tu arbolito <span className="text-amber-300">gratis</span>
        </span>
      </Link>
    </div>
  );
}
