"use client";

import { type ReactNode, useEffect } from "react";

/** Panel modal: hoja inferior en movil, dialogo centrado en escritorio. */
export function Hoja({
  abierta,
  onCerrar,
  titulo,
  children,
  ancho = "max-w-xl",
}: {
  abierta: boolean;
  onCerrar: () => void;
  titulo: string;
  children: ReactNode;
  ancho?: string;
}) {
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierta, onCerrar]);

  if (!abierta) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal aria-label={titulo}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onCerrar} />
      <div
        className={`hoja-entrada relative flex max-h-[92dvh] w-full ${ancho} flex-col overflow-hidden rounded-t-3xl border border-amber-200/20 bg-slate-950/95 text-slate-100 shadow-2xl md:rounded-3xl`}
      >
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-xl text-amber-100">{titulo}</h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {children}
        </div>
      </div>
    </div>
  );
}
