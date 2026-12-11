"use client";

import { useEffect, useState } from "react";
import { textoDeError } from "@/lib/errores";
import type { Repo } from "@/lib/repo";
import { FIGURA_POR_ID, FIGURAS, figuraAlAzar, montoRegalo } from "@/lib/regalos";
import type { Arbol, ConfigRegalos, NuevoRegalo, Regalo } from "@/lib/tipos";

const VACIO: NuevoRegalo = { de: "", monto: null, moneda: "BOB", mostrarMonto: false, agradecimiento: "", figura: "" };

/** Pestana "Regalos" del panel del dueno: activar por WhatsApp, registrar y listar regalos. */
export function PanelRegalos({
  arbol,
  repo,
  onArbolCambiado,
  onRegalosCambiados,
  onMejorar,
}: {
  arbol: Arbol;
  repo: Repo;
  onArbolCambiado: (a: Arbol) => void;
  onRegalosCambiados: () => void;
  onMejorar: () => void;
}) {
  const [config, setConfig] = useState<ConfigRegalos | null>(null);
  const [regalos, setRegalos] = useState<Regalo[] | null>(null);
  const [form, setForm] = useState<NuevoRegalo>(VACIO);
  const [montoTexto, setMontoTexto] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([repo.configRegalos(arbol.id), repo.regalosDueno(arbol.id)])
      .then(([c, r]) => {
        if (!vivo) return;
        setConfig(c);
        setRegalos(r);
      })
      .catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo, arbol.id]);

  const accion = async (id: string, fn: () => Promise<void>, hecho?: string) => {
    setOcupado(id);
    setError(null);
    setOk(null);
    try {
      await fn();
      if (hecho) {
        setOk(hecho);
        setTimeout(() => setOk(null), 3000);
      }
    } catch (e) {
      setError(textoDeError(e));
    } finally {
      setOcupado(null);
    }
  };

  const guardarConfig = () =>
    config &&
    accion(
      "config",
      async () => {
        await repo.configurarRegalos(arbol.id, config);
        const numero = config.whatsapp.replace(/\D/g, "");
        setConfig({ ...config, whatsapp: numero, nombre: config.nombre.trim() });
        onArbolCambiado({ ...arbol, regalosActivos: config.activo, regalosNombre: config.nombre.trim() });
      },
      config.activo ? "¡Listo! Ya puedes recibir regalos 🎁" : "Regalos desactivados",
    );

  const limpiar = () => {
    setForm(VACIO);
    setMontoTexto("");
    setEditando(null);
  };

  const guardarRegalo = () =>
    accion(
      "regalo",
      async () => {
        const monto = montoTexto.trim() === "" ? null : Number(montoTexto.replace(",", "."));
        if (monto !== null && (!Number.isFinite(monto) || monto < 0)) throw new Error("Revisa el monto.");
        const datos = { ...form, monto, figura: form.figura || figuraAlAzar() };
        const guardado = await repo.guardarRegalo(arbol.id, datos, editando ?? undefined);
        setRegalos((l) => (editando ? (l ?? []).map((r) => (r.id === editando ? guardado : r)) : [...(l ?? []), guardado]));
        limpiar();
        onRegalosCambiados();
      },
      editando ? "Regalo actualizado" : "¡Regalo guardado! Ya aparece bajo tu árbol 🎄",
    );

  const editar = (r: Regalo) => {
    setEditando(r.id);
    setForm({ de: r.de, monto: r.monto, moneda: r.moneda, mostrarMonto: r.mostrarMonto, agradecimiento: r.agradecimiento, figura: r.figura });
    setMontoTexto(r.monto == null ? "" : String(r.monto));
  };

  const eliminar = (id: string) =>
    accion(
      id,
      async () => {
        await repo.eliminarRegalo(id);
        setRegalos((l) => (l ?? []).filter((r) => r.id !== id));
        setBorrar(null);
        if (editando === id) limpiar();
        onRegalosCambiados();
      },
      "Regalo eliminado",
    );

  if (!config || !regalos) {
    return error ? <p className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p> : <p className="py-8 text-center text-sm text-slate-400">Cargando…</p>;
  }

  const max = arbol.infoPlan.maxRegalos;
  const lleno = max != null && regalos.length >= max;
  const totales = Object.entries(
    regalos.reduce<Record<string, number>>((t, r) => {
      if (r.monto != null) t[r.moneda] = (t[r.moneda] ?? 0) + r.monto;
      return t;
    }, {}),
  )
    .map(([m, v]) => montoRegalo(v, m))
    .join(" · ");
  const campo = "campo w-full";

  return (
    <section className="flex flex-col gap-4 text-sm">
      {error && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-red-200">{error}</p>}
      {ok && (
        <p role="status" className="rounded-xl bg-emerald-500/15 px-3 py-2 text-emerald-100">
          {ok}
        </p>
      )}

      {/* 1. activar */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <label className="flex items-start justify-between gap-3">
          <span>
            <span className="block font-semibold text-slate-100">Recibir regalos por WhatsApp</span>
            <span className="text-xs text-slate-400">
              Tu árbol muestra {arbol.infoPlan.maxRegalos ?? "todos los"} regalos que tus visitantes pueden tocar. Con tu WhatsApp activo, al tocarlos te escriben para pedirte tu QR.
            </span>
          </span>
          <input
            type="checkbox"
            checked={config.activo}
            onChange={(e) => setConfig({ ...config, activo: e.target.checked })}
            className="mt-1 h-5 w-5 shrink-0 accent-amber-300"
          />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-slate-300">Tu nombre</span>
            <input
              value={config.nombre}
              maxLength={40}
              onChange={(e) => setConfig({ ...config, nombre: e.target.value })}
              placeholder={arbol.titulo}
              className={campo}
            />
            <span className="text-xs text-slate-500">“¿Quieres hacerle un regalo a {config.nombre.trim() || arbol.titulo}?”</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-slate-300">Tu WhatsApp</span>
            <input
              value={config.whatsapp}
              inputMode="tel"
              onChange={(e) => setConfig({ ...config, whatsapp: e.target.value })}
              placeholder="59171234567"
              className={campo}
            />
            <span className="text-xs text-slate-500">Con código de país. No se muestra en la página: solo abre el chat.</span>
          </label>
        </div>
        <button type="button" disabled={ocupado === "config"} onClick={guardarConfig} className="boton-dorado mt-3 w-full">
          {ocupado === "config" ? "Guardando…" : "Guardar"}
        </button>
      </div>

      {/* 2. registrar */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-semibold text-slate-100">{editando ? "Editar regalo" : "Registrar un regalo recibido"}</p>
          <p className="text-xs text-slate-400">
            {regalos.length}
            {max != null ? ` de ${max}` : ""} regalos
          </p>
        </div>
        <p className="mt-0.5 text-xs text-slate-400">Cuando confirmes en tu app del banco que llegó el dinero, regístralo aquí.</p>

        {lleno && !editando ? (
          <div className="mt-3 rounded-xl bg-amber-300/10 p-3 text-amber-100">
            <p>
              Llegaste a los {max} regalos de tu paquete <strong>{arbol.infoPlan.nombre}</strong>.
            </p>
            <button type="button" onClick={onMejorar} className="mt-2 font-semibold underline">
              Mejora tu paquete para mostrar más →
            </button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-slate-300">Monto recibido</span>
                <input value={montoTexto} inputMode="decimal" onChange={(e) => setMontoTexto(e.target.value)} placeholder="50" className={campo} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-slate-300">Moneda</span>
                <select value={form.moneda} onChange={(e) => setForm({ ...form, moneda: e.target.value })} className={campo}>
                  <option value="BOB">Bs</option>
                  <option value="USD">US$</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-slate-300">Nombre de quien regala</span>
              <input value={form.de} maxLength={40} onChange={(e) => setForm({ ...form, de: e.target.value })} placeholder="Tío Rodrigo" className={campo} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-300">Mensaje de agradecimiento</span>
              <textarea
                value={form.agradecimiento}
                maxLength={200}
                rows={2}
                onChange={(e) => setForm({ ...form, agradecimiento: e.target.value })}
                placeholder="¡Muchas gracias tío!"
                className={`${campo} resize-none`}
              />
            </label>
            <div>
              <p className="mb-1 text-slate-300">Figura bajo el árbol</p>
              <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(13,minmax(0,1fr))]">
                <BotonFigura activa={form.figura === ""} onClick={() => setForm({ ...form, figura: "" })} titulo="Sorpresa">
                  🎲
                </BotonFigura>
                {FIGURAS.map((f) => (
                  <BotonFigura key={f.id} activa={form.figura === f.id} onClick={() => setForm({ ...form, figura: f.id })} titulo={f.nombre}>
                    <span className="relative">
                      {f.emoji}
                      {f.id.startsWith("caja") && (
                        <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full ring-1 ring-slate-950" style={{ background: f.color }} />
                      )}
                    </span>
                  </BotonFigura>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">{form.figura ? FIGURA_POR_ID[form.figura]?.nombre : "Sorpresa: se elige una al azar"}</p>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.mostrarMonto}
                onChange={(e) => setForm({ ...form, mostrarMonto: e.target.checked })}
                className="accent-amber-300"
              />
              Mostrar el monto en el árbol
            </label>
            <div className="flex gap-2">
              {editando && (
                <button type="button" onClick={limpiar} className="boton-cristal flex-1 justify-center">
                  Cancelar
                </button>
              )}
              <button type="button" disabled={ocupado === "regalo" || !form.de.trim()} onClick={guardarRegalo} className="boton-dorado flex-1">
                {ocupado === "regalo" ? "Guardando…" : editando ? "Guardar cambios" : "Guardar regalo"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. lista */}
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <p className="font-semibold text-slate-100">Tus regalos</p>
          {totales && <p className="text-xs text-emerald-200">Total recibido: {totales}</p>}
        </div>
        {regalos.length === 0 ? (
          <p className="rounded-2xl bg-white/[0.03] py-6 text-center text-slate-400">Aún no registraste regalos.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {regalos
              .slice()
              .reverse()
              .map((r) => (
                <li key={r.id} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="text-2xl" aria-hidden>
                    {FIGURA_POR_ID[r.figura]?.emoji ?? "🎁"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-100">
                      {r.de}
                      {r.monto != null && (
                        <span className="ml-2 text-xs font-normal text-slate-400">
                          {montoRegalo(r.monto, r.moneda)} · {r.mostrarMonto ? "visible" : "oculto"}
                        </span>
                      )}
                    </p>
                    {r.agradecimiento && <p className="truncate text-slate-300">“{r.agradecimiento}”</p>}
                    {borrar === r.id ? (
                      <p className="mt-1 flex items-center gap-2 text-xs">
                        <span className="text-slate-300">¿Eliminar este regalo?</span>
                        <button type="button" disabled={ocupado === r.id} onClick={() => eliminar(r.id)} className="font-semibold text-red-300">
                          Sí, eliminar
                        </button>
                        <button type="button" onClick={() => setBorrar(null)} className="text-slate-400">
                          Cancelar
                        </button>
                      </p>
                    ) : (
                      <p className="mt-1 flex gap-3 text-xs">
                        <button type="button" onClick={() => editar(r)} className="text-amber-200">
                          Editar
                        </button>
                        <button type="button" onClick={() => setBorrar(r.id)} className="text-slate-400 hover:text-red-300">
                          Eliminar
                        </button>
                      </p>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function BotonFigura({ activa, onClick, titulo, children }: { activa: boolean; onClick: () => void; titulo: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={titulo}
      aria-label={titulo}
      aria-pressed={activa}
      onClick={onClick}
      className={`flex aspect-square items-center justify-center rounded-xl border text-xl transition ${
        activa ? "border-amber-300 bg-amber-300/15" : "border-white/10 hover:border-white/30"
      }`}
    >
      {children}
    </button>
  );
}
