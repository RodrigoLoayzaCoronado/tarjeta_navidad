"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const DESTINO = "/#planes";
const SEGUNDOS_ABIERTO = 5;

/**
 * Boton flotante para visitantes: lleva a la portada, seccion de paquetes.
 * Se muestra completo unos segundos y luego se comprime a un circulo;
 * con el cursor encima (o al enfocarlo con el teclado) vuelve a abrirse.
 */
export function BotonCrearFlotante() {
  const [abierto, setAbierto] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setAbierto(false), SEGUNDOS_ABIERTO * 1000);
    return () => clearTimeout(t);
  }, []);

  return (
    <Link
      href={DESTINO}
      title="Crea tu arbolito gratis"
      aria-label="Crea tu arbolito gratis"
      data-abierto={abierto}
      className="group fixed bottom-32 right-3 z-30 flex items-center rounded-full border border-amber-200/40 bg-slate-950/80 p-1.5 text-sm font-semibold text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.25)] backdrop-blur-md transition-colors hover:border-amber-200/80 hover:bg-slate-900 md:bottom-8 md:right-6"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-300 text-lg text-slate-950 ${
          abierto ? "" : "animate-[latido_2.4s_ease-in-out_3]"
        }`}
        aria-hidden
      >
        🎄
      </span>
      <span
        className={`overflow-hidden whitespace-nowrap transition-all duration-500 ease-out group-hover:ml-2 group-hover:mr-2 group-hover:max-w-[14rem] group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:mr-2 group-focus-visible:max-w-[14rem] group-focus-visible:opacity-100 ${
          abierto ? "ml-2 mr-2 max-w-[14rem] opacity-100" : "ml-0 mr-0 max-w-0 opacity-0"
        }`}
      >
        Crea tu arbolito <span className="text-amber-300">gratis</span>
      </span>
    </Link>
  );
}
