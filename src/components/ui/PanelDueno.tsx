"use client";

import Image from "next/image";
import { useState } from "react";
import { DECORADO_POR_ID, DECORADOS, decoradoDisponible, MENSAJES_ARBOL_COMPLETO } from "@/lib/catalogo";
import type { Repo } from "@/lib/repo";
import type { Arbol, EstadoMensaje, Mensaje, Moderacion } from "@/lib/tipos";
import { Avatar } from "./Avatar";
import { Hoja } from "./Hoja";
import { fechaLarga, sigueCerrado } from "@/lib/navidad";
import { haceCuanto, useAhora } from "./TarjetaMensaje";
import { MejorarPlan } from "./MejorarPlan";
import { PanelRegalos } from "./PanelRegalos";

export type Pestana = "mensajes" | "decorados" | "regalos" | "plan" | "arbol";

interface Props {
  abierta: boolean;
  onCerrar: () => void;
  arbol: Arbol;
  mensajes: Mensaje[];
  repo: Repo;
  onArbolCambiado: (a: Arbol) => void;
  onVerEnArbol: (id: string) => void;
  onSalir: () => void;
  /** La escena vuelve a leer los regalos tras registrar o borrar uno. */
  onRegalosCambiados: () => void;
  pestanaInicial?: Pestana;
}

const FILTROS: { id: EstadoMensaje; etiqueta: string }[] = [
  { id: "pendiente", etiqueta: "Pendientes" },
  { id: "aprobado", etiqueta: "Publicados" },
  { id: "oculto", etiqueta: "Ocultos" },
];

export function PanelDueno({
  abierta,
  onCerrar,
  arbol,
  mensajes,
  repo,
  onArbolCambiado,
  onVerEnArbol,
  onSalir,
  onRegalosCambiados,
  pestanaInicial = "mensajes",
}: Props) {
  const [pestana, setPestana] = useState<Pestana>(pestanaInicial);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const [filtro, setFiltro] = useState<EstadoMensaje>("pendiente");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [titulo, setTitulo] = useState(arbol.titulo);
  const ahora = useAhora(false);

  const cuenta = (e: EstadoMensaje) => mensajes.filter((m) => m.estado === e).length;
  const lista = mensajes.filter((m) => m.estado === filtro).slice().reverse();
  const publicados = cuenta("aprobado");

  const accion = async (id: string, fn: () => Promise<void>) => {
    setOcupado(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo completar la acción");
    } finally {
      setOcupado(null);
    }
  };

  const guardarArbol = (cambios: { titulo?: string; moderacion?: Moderacion }) =>
    accion("arbol", async () => {
      await repo.actualizarArbol(arbol.id, cambios);
      onArbolCambiado({ ...arbol, ...cambios });
    });

  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Panel de tu árbol" ancho="max-w-2xl">
      <nav className="-mx-1 mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-white/[0.04] p-1 text-sm [scrollbar-width:none]" aria-label="Secciones del panel">
        {(
          [
            ["mensajes", `Mensajes${cuenta("pendiente") ? ` (${cuenta("pendiente")})` : ""}`],
            ["decorados", "Decorados"],
            ["regalos", "Regalos 🎁"],
            ["plan", arbol.plan === "gratis" ? "Mejorar ⭐" : "Mi plan"],
            ["arbol", "Mi árbol"],
          ] as [Pestana, string][]
        ).map(([id, txt]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPestana(id)}
            aria-current={pestana === id}
            className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2 transition ${
              pestana === id ? "bg-amber-300 font-semibold text-slate-950" : "text-slate-300 hover:bg-white/[0.06]"
            }`}
          >
            {txt}
          </button>
        ))}
      </nav>

      {error && <p className="mb-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p>}

      {pestana === "mensajes" && (
        <section>
          <div className="mb-3 flex flex-wrap gap-2">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  filtro === f.id ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-white/15 text-slate-300"
                }`}
              >
                {f.etiqueta} · {cuenta(f.id)}
              </button>
            ))}
          </div>
          {lista.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No hay mensajes en esta sección.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {lista.map((m) => (
                <li key={m.id} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  <Avatar nombre={m.nombre} url={m.avatarUrl} tam={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{m.nombre}</p>
                      <Image src={`/decorados/${m.decoradoId}.png`} alt={DECORADO_POR_ID[m.decoradoId]?.nombre ?? ""} width={22} height={22} />
                      <span className="ml-auto shrink-0 text-xs text-slate-500">{haceCuanto(m.creadoEn)}</span>
                    </div>
                    {sigueCerrado(m, ahora) && m.abreEn ? (
                      <p className="mt-1 text-sm text-amber-100/90">
                        🔒 Mensaje cerrado · se abre el {fechaLarga(m.abreEn)}
                        <span className="block text-xs text-slate-400">Ni tú puedes leerlo antes. Decide por el nombre de quien lo envía.</span>
                      </p>
                    ) : m.cerrado ? (
                      <p className="mt-1 text-sm text-amber-100/90">🎁 Mensaje de Navidad · ábrelo en el árbol para leerlo</p>
                    ) : (
                      <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-200">{m.texto}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {m.estado !== "aprobado" && (
                        <button type="button" disabled={ocupado === m.id} onClick={() => accion(m.id, () => repo.cambiarEstado(m.id, "aprobado"))} className="chip-ok">
                          Publicar
                        </button>
                      )}
                      {m.estado === "aprobado" && (
                        <button type="button" onClick={() => onVerEnArbol(m.id)} className="chip">
                          Ver en el árbol
                        </button>
                      )}
                      {m.estado !== "oculto" && (
                        <button type="button" disabled={ocupado === m.id} onClick={() => accion(m.id, () => repo.cambiarEstado(m.id, "oculto"))} className="chip">
                          Ocultar
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={ocupado === m.id}
                        onClick={() => {
                          if (confirm(`¿Eliminar definitivamente el mensaje de ${m.nombre}?`)) {
                            accion(m.id, () => repo.eliminarMensaje(m.id));
                          }
                        }}
                        className="chip-peligro"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {pestana === "decorados" && (
        <section>
          <p className="mb-3 text-sm text-slate-300">
            Tus invitados eligen entre los decorados de tu paquete <strong className="text-amber-100">{arbol.infoPlan.nombre}</strong>. Mejora tu
            paquete para darles más opciones.
          </p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {DECORADOS.map((d) => {
              const libre = decoradoDisponible(d, arbol);
              return (
                <li key={d.id} className="relative flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] p-2 text-center">
                  <Image src={d.miniatura} alt="" width={72} height={72} className={libre ? "" : "opacity-40 grayscale"} />
                  <span className="text-xs">{d.nombre}</span>
                  <span className={`mt-1 rounded-full px-2 py-0.5 text-[10px] ${libre ? "bg-emerald-400/20 text-emerald-100" : "bg-white/10 text-slate-400"}`}>
                    {libre ? (d.nivel === "premium" ? "★ Incluido" : "Incluido") : d.nivel === "premium" ? "★ Bloqueado" : "Bloqueado"}
                  </span>
                </li>
              );
            })}
          </ul>
          {DECORADOS.some((d) => !decoradoDisponible(d, arbol)) && (
            <button type="button" onClick={() => setPestana("plan")} className="boton-dorado mt-4 w-full">
              Desbloquear más decorados
            </button>
          )}
        </section>
      )}

      {pestana === "regalos" && (
        <PanelRegalos
          arbol={arbol}
          repo={repo}
          onArbolCambiado={onArbolCambiado}
          onRegalosCambiados={onRegalosCambiados}
          onMejorar={() => setPestana("plan")}
        />
      )}

      {pestana === "plan" && <MejorarPlan arbol={arbol} repo={repo} mensajes={mensajes.length} />}

      {pestana === "arbol" && (
        <section className="flex flex-col gap-5">
          <div>
            <p className="text-sm text-slate-400">Crecimiento</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-linear-to-r from-amber-500 to-amber-200" style={{ width: `${Math.min(100, (publicados / MENSAJES_ARBOL_COMPLETO) * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {publicados} de {MENSAJES_ARBOL_COMPLETO} mensajes publicados para llegar al tamaño completo.
            </p>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-400">Nombre del árbol</span>
            <div className="flex gap-2">
              <input value={titulo} onChange={(e) => setTitulo(e.target.value.slice(0, 80))} className="campo flex-1" />
              <button type="button" disabled={titulo.trim() === arbol.titulo || !titulo.trim() || ocupado === "arbol"} onClick={() => guardarArbol({ titulo: titulo.trim() })} className="chip-ok px-4">
                Guardar
              </button>
            </div>
          </label>

          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 text-slate-400">Publicación de mensajes</legend>
            {(
              [
                ["previa", "Revisar antes de publicar", "Los mensajes esperan tu aprobación."],
                ["instantanea", "Publicar al instante", "Aparecen de inmediato; puedes ocultarlos después."],
              ] as [Moderacion, string, string][]
            ).map(([id, txt, ayuda]) => (
              <label key={id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 ${arbol.moderacion === id ? "border-amber-300 bg-amber-300/10" : "border-white/10"}`}>
                <input type="radio" name="moderacion" checked={arbol.moderacion === id} onChange={() => guardarArbol({ moderacion: id })} className="mt-1 accent-amber-300" />
                <span>
                  <span className="block font-medium">{txt}</span>
                  <span className="text-xs text-slate-400">{ayuda}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div>
            <p className="mb-2 text-sm text-slate-400">Próximamente</p>
            <ul className="grid gap-2 sm:grid-cols-3">
              {[
                ["✨", "Luces de colores", "Guirnaldas y efectos de brillo"],
                ["🌲", "Árbol más grande", "Más espacio para decorados"],
                ["🎁", "Escenarios", "Nuevas bases y figuras"],
              ].map(([icono, txt, ayuda]) => (
                <li key={txt} className="rounded-2xl border border-dashed border-white/15 p-3 text-sm opacity-70">
                  <span aria-hidden className="text-xl">{icono}</span>
                  <p className="font-medium">{txt}</p>
                  <p className="text-xs text-slate-400">{ayuda}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-sm">
        <a href="/crear" className="text-slate-300 underline hover:text-white">
          Mis árboles
        </a>
        {confirmarSalir ? (
          <span className="flex items-center gap-2">
            <span className="text-slate-300">¿Cerrar sesión?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmarSalir(false);
                onSalir();
              }}
              className="rounded-full bg-red-500/80 px-3 py-1 font-semibold text-white hover:bg-red-500"
            >
              Sí, salir
            </button>
            <button type="button" onClick={() => setConfirmarSalir(false)} className="text-slate-400 hover:text-white">
              Cancelar
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmarSalir(true)} className="text-slate-400 hover:text-red-300">
            Cerrar sesión
          </button>
        )}
      </div>
    </Hoja>
  );
}
