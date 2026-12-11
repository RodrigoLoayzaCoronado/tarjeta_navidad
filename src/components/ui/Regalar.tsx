"use client";

import { useEffect, useState } from "react";
import { linkWhatsApp } from "@/lib/contacto";
import type { Repo } from "@/lib/repo";
import { FIGURA_POR_ID, montoRegalo, textoWhatsAppRegalo } from "@/lib/regalos";
import type { Arbol, Regalo } from "@/lib/tipos";
import { Hoja } from "./Hoja";
import { IconoWhatsApp } from "./IconoWhatsApp";

export function nombreParaRegalos(arbol: Arbol): string {
  return arbol.regalosNombre.trim() || arbol.titulo;
}

/** "¿Quieres hacerle un regalo a Melani?": abre WhatsApp con un mensaje ya escrito. */
export function ModalRegalar({
  abierta,
  onCerrar,
  arbol,
  repo,
}: {
  abierta: boolean;
  onCerrar: () => void;
  arbol: Arbol;
  repo: Repo;
}) {
  // el numero se pide al abrir: no viene con el arbol ni se muestra en la pagina
  const [numero, setNumero] = useState<{ arbol: string; valor: string | null } | null>(null);
  useEffect(() => {
    if (!abierta) return;
    let vivo = true;
    repo
      .whatsappRegalo(arbol.id)
      .then((n) => vivo && setNumero({ arbol: arbol.id, valor: n }))
      .catch(() => vivo && setNumero({ arbol: arbol.id, valor: null }));
    return () => {
      vivo = false;
    };
  }, [abierta, repo, arbol.id]);

  const nombre = nombreParaRegalos(arbol);
  const listo = numero?.arbol === arbol.id;
  const valor = listo ? numero.valor : null;

  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Hacer un regalo" ancho="max-w-md">
      <div className="text-center">
        <p className="text-5xl" aria-hidden>
          🎁
        </p>
        <h3 className="mt-2 font-display text-2xl text-amber-100">¿Quieres hacerle un regalo a {nombre}?</h3>
        <p className="mt-1 text-sm text-slate-300">Un detalle de Navidad que quedará bajo su árbol con tu nombre.</p>
      </div>

      <ol className="mt-5 flex flex-col gap-3 text-sm">
        {[
          ["💬", `Escríbele por WhatsApp: ${nombre} te enviará su QR.`],
          ["📲", "Haz tu transferencia y mándale la captura por el mismo chat."],
          ["🎄", "Cuando lo confirme, tu regalo aparecerá bajo este árbol."],
        ].map(([e, t], i) => (
          <li key={t} className="flex items-start gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-xs font-bold text-amber-200">
              {i + 1}
            </span>
            <span className="pt-1 text-slate-200">
              <span aria-hidden>{e} </span>
              {t}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-5">
        {!listo ? (
          <p className="rounded-full bg-white/5 py-3 text-center text-sm text-slate-400">Preparando…</p>
        ) : valor ? (
          <a
            href={linkWhatsApp(valor, textoWhatsAppRegalo(arbol.regalosNombre.trim(), arbol.titulo))}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onCerrar}
            className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-base font-semibold text-slate-950 shadow-[0_0_24px_rgba(37,211,102,0.25)] transition hover:bg-[#3be07a]"
          >
            <IconoWhatsApp />
            Escribirle por WhatsApp
          </a>
        ) : (
          <p className="rounded-2xl bg-white/5 px-4 py-3 text-center text-sm text-slate-300">
            Por ahora {nombre} no está recibiendo regalos. ¡Déjale un mensaje en su árbol! 🎄
          </p>
        )}
      </div>

      <p className="mt-4 rounded-2xl border border-white/10 px-3 py-2 text-center text-xs text-slate-400">
        🔒 NOVAMARK no recibe ni gestiona pagos: el regalo va directo a {nombre}. Regala solo a personas que conoces.
      </p>
    </Hoja>
  );
}

/** Lo que ve quien toca una figura bajo el arbol. */
export function TarjetaRegalo({
  regalo,
  arbol,
  onCerrar,
  onRegalar,
}: {
  regalo: Regalo | null;
  arbol: Arbol;
  onCerrar: () => void;
  onRegalar: (() => void) | null;
}) {
  const figura = regalo ? FIGURA_POR_ID[regalo.figura] : null;
  const monto = regalo && regalo.mostrarMonto ? montoRegalo(regalo.monto, regalo.moneda) : null;
  return (
    <Hoja abierta={!!regalo} onCerrar={onCerrar} titulo="Un regalo bajo el árbol" ancho="max-w-sm">
      {regalo && (
        <div className="text-center">
          <p className="text-5xl" aria-hidden>
            {figura?.emoji ?? "🎁"}
          </p>
          <p className="mt-3 text-sm uppercase tracking-widest text-slate-400">De</p>
          <p className="font-display text-3xl text-amber-100">{regalo.de}</p>
          {monto && (
            <span className="mt-2 inline-block rounded-full bg-emerald-400/15 px-3 py-1 text-sm font-semibold text-emerald-100">{monto}</span>
          )}
          {regalo.agradecimiento && (
            <figure className="mt-5 rounded-2xl bg-white/[0.05] px-4 py-4">
              <blockquote className="text-lg text-slate-100">“{regalo.agradecimiento}”</blockquote>
              <figcaption className="mt-2 text-sm text-slate-400">— {nombreParaRegalos(arbol)}</figcaption>
            </figure>
          )}
          {onRegalar && (
            <button type="button" onClick={onRegalar} className="boton-dorado mt-5 w-full">
              🎁 Yo también quiero hacerle un regalo
            </button>
          )}
        </div>
      )}
    </Hoja>
  );
}
