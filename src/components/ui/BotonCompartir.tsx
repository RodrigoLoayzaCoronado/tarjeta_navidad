"use client";

import { useState } from "react";
import { IconoWhatsApp } from "./IconoWhatsApp";

function IconoCompartir({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  );
}

function IconoEnlace({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}

function IconoFacebook({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9Z" />
    </svg>
  );
}

/** Boton "Compartir" del arbol: menu con WhatsApp, Facebook, copiar enlace y el menu del sistema. */
export function BotonCompartir({ titulo, texto, onAviso }: { titulo: string; texto: string; onAviso: (t: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const url = () => window.location.origin + window.location.pathname;
  const nativo = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const abrir = (destino: string) => {
    window.open(destino, "_blank", "noopener,noreferrer");
    setAbierto(false);
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url());
      onAviso("Enlace copiado. ¡Pégalo donde quieras!");
    } catch {
      onAviso(url());
    }
    setAbierto(false);
  };
  const sistema = async () => {
    setAbierto(false);
    try {
      await navigator.share({ title: titulo, text: texto, url: url() });
    } catch {
      /* cancelado */
    }
  };

  const opcion = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-100 transition hover:bg-white/10";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-amber-200 to-amber-400 px-3.5 py-2 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.4)] ring-1 ring-amber-100/60 transition hover:from-amber-100 hover:to-amber-300 active:scale-95"
      >
        <IconoCompartir />
        Compartir
      </button>
      {abierto && (
        <>
          <button type="button" aria-label="Cerrar menú" className="fixed inset-0 z-40 cursor-default" onClick={() => setAbierto(false)} />
          <div
            role="menu"
            className="tarjeta-entrada absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-slate-950/95 p-2 shadow-2xl backdrop-blur-md"
          >
            <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Comparte este árbol</p>
            <button
              type="button"
              role="menuitem"
              className={opcion}
              onClick={() => abrir(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url()}`)}`)}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-slate-950">
                <IconoWhatsApp className="h-4.5 w-4.5" />
              </span>
              WhatsApp
            </button>
            <button
              type="button"
              role="menuitem"
              className={opcion}
              onClick={() => abrir(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1877F2] text-white">
                <IconoFacebook className="h-4.5 w-4.5" />
              </span>
              Facebook
            </button>
            <button type="button" role="menuitem" className={opcion} onClick={copiar}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-amber-100">
                <IconoEnlace className="h-4 w-4" />
              </span>
              Copiar enlace
            </button>
            {nativo && (
              <button type="button" role="menuitem" className={opcion} onClick={sistema}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-amber-100">
                  <IconoCompartir className="h-4 w-4" />
                </span>
                Más opciones…
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
