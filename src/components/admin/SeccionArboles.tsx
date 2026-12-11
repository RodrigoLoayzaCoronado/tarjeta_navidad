"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { DECORADOS } from "@/lib/catalogo";
import { textoDeError } from "@/lib/errores";
import { IDS_PLANES, type InfoPlan, type Plan } from "@/lib/planes";
import type { ArbolAdmin } from "@/lib/repo/tipos";
import { Campo, campoChico, diaDeIso, diaEnDias, ErrorTexto, EtiquetaPlan, fecha, isoDeDia, Tarjeta, Titulo, useAdmin } from "./comun";

export function SeccionArboles() {
  const { repo } = useAdmin();
  const [buscar, setBuscar] = useState("");
  const [lista, setLista] = useState<ArbolAdmin[] | null>(null);
  const [planes, setPlanes] = useState<InfoPlan[]>([]);
  const [soloPago, setSoloPago] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivo = true;
    const t = setTimeout(async () => {
      try {
        const [a, p] = await Promise.all([repo.admin.arboles(buscar), repo.planes()]);
        if (!vivo) return;
        setLista(a);
        setPlanes(p);
        setError(null);
      } catch (e) {
        if (vivo) setError(textoDeError(e));
      }
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [repo, buscar, version]);

  const nombre = (id: Plan) => planes.find((p) => p.id === id)?.nombre ?? id;
  const visibles = (lista ?? []).filter((a) => !soloPago || a.plan !== "gratis");

  return (
    <div>
      <Titulo>Árboles y cuentas</Titulo>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar por link, nombre del árbol o correo del dueño…"
          className={`${campoChico} sm:max-w-md`}
        />
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={soloPago} onChange={(e) => setSoloPago(e.target.checked)} className="accent-amber-300" />
          Solo planes de pago
        </label>
        {lista && <span className="text-sm text-slate-500 sm:ml-auto">{visibles.length} árboles</span>}
      </div>

      <ErrorTexto error={error} />
      {!lista ? (
        <p className="text-slate-400">Cargando…</p>
      ) : visibles.length === 0 ? (
        <Tarjeta className="py-10 text-center text-sm text-slate-400">No hay árboles que coincidan.</Tarjeta>
      ) : (
        <ul className="flex flex-col gap-2">
          {visibles.map((a) => {
            const vencido = a.plan !== "gratis" && a.planVigente === "gratis";
            return (
              <li key={a.id}>
                <Tarjeta>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold">{a.titulo}</span>
                    <EtiquetaPlan plan={a.plan} nombre={nombre(a.plan)} vencido={vencido} />
                    <span className="ml-auto text-xs text-slate-500">{a.mensajes} mensajes</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-400">
                    <a href={`/a/${a.slug}`} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                      /a/{a.slug}
                    </a>
                    <span>{a.correo ?? "sin dueño"}</span>
                    {a.plan !== "gratis" && <span>{a.planHasta ? `${vencido ? "Venció" : "Vence"} ${fecha(a.planHasta)}` : "Sin vencimiento"}</span>}
                    {a.desbloqueados.length > 0 && <span>{a.desbloqueados.length} decorados de regalo</span>}
                  </div>
                  <button type="button" className="chip mt-3 text-xs" onClick={() => setAbierto(abierto === a.id ? null : a.id)}>
                    {abierto === a.id ? "Cerrar" : "Gestionar"}
                  </button>
                  {abierto === a.id && (
                    <Gestion
                      arbol={a}
                      planes={planes}
                      onCambio={() => setVersion((v) => v + 1)}
                    />
                  )}
                </Tarjeta>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Gestion({ arbol, planes, onCambio }: { arbol: ArbolAdmin; planes: InfoPlan[]; onCambio: () => void }) {
  const { repo, aviso } = useAdmin();
  const [plan, setPlan] = useState<Plan>(arbol.plan);
  const [hasta, setHasta] = useState(diaDeIso(arbol.planHasta));
  const [nota, setNota] = useState("");
  const [regalos, setRegalos] = useState(arbol.desbloqueados);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ejecutar = async (clave: string, fn: () => Promise<void>, texto: string) => {
    setOcupado(clave);
    setError(null);
    try {
      await fn();
      aviso(texto);
      onCambio();
    } catch (e) {
      setError(textoDeError(e));
    } finally {
      setOcupado(null);
    }
  };

  const incluidos = planes.find((p) => p.id === arbol.planVigente)?.decorados ?? null;
  const fueraDelPlan = DECORADOS.filter((d) => incluidos !== null && !incluidos.includes(d.id));

  const cambiarPlan = (id: Plan) => {
    setPlan(id);
    if (id === "gratis") setHasta("");
    else if (!hasta) setHasta(diaEnDias(planes.find((p) => p.id === id)?.diasVigencia ?? null));
  };

  return (
    <div className="mt-3 grid gap-4 rounded-xl bg-white/[0.03] p-3 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-slate-200">Plan del árbol</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Plan">
            <select value={plan} onChange={(e) => cambiarPlan(e.target.value as Plan)} className={campoChico}>
              {IDS_PLANES.map((id) => (
                <option key={id} value={id}>
                  {planes.find((p) => p.id === id)?.nombre ?? id}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Activo hasta" ayuda="Vacío = no vence">
            <input type="date" value={hasta} disabled={plan === "gratis"} onChange={(e) => setHasta(e.target.value)} className={campoChico} />
          </Campo>
        </div>
        <Campo etiqueta="Motivo (queda en la actividad)">
          <input value={nota} onChange={(e) => setNota(e.target.value.slice(0, 200))} placeholder="Cortesía, cliente corporativo, corrección…" className={campoChico} />
        </Campo>
        <p className="text-xs text-slate-500">Para ventas usa “Registrar venta” en Pedidos: así queda el ingreso registrado.</p>
        <button
          type="button"
          disabled={!!ocupado || (plan === arbol.plan && hasta === diaDeIso(arbol.planHasta))}
          className="boton-dorado py-2.5 text-sm"
          onClick={() => ejecutar("plan", () => repo.admin.cambiarPlan(arbol.id, plan, plan === "gratis" ? null : isoDeDia(hasta), nota), "Plan actualizado")}
        >
          {ocupado === "plan" ? "Guardando…" : "Guardar plan"}
        </button>
      </div>

      <div>
        <p className="text-sm font-semibold text-slate-200">Decorados de regalo</p>
        <p className="mb-2 text-xs text-slate-500">Se suman a los de su paquete aunque no lo cambie.</p>
        {fueraDelPlan.length === 0 && <p className="text-xs text-slate-400">Su paquete ya incluye todos los decorados.</p>}
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-4 xl:grid-cols-8">
          {fueraDelPlan.map((d) => {
            const activo = regalos.includes(d.id);
            return (
              <li key={d.id}>
                <button
                  type="button"
                  title={d.nombre}
                  aria-pressed={activo}
                  disabled={!!ocupado}
                  onClick={() =>
                    ejecutar(
                      d.id,
                      async () => {
                        await repo.admin.decorado(arbol.id, d.id, !activo);
                        setRegalos((r) => (activo ? r.filter((x) => x !== d.id) : [...r, d.id]));
                      },
                      activo ? `${d.nombre} quitado` : `${d.nombre} regalado`,
                    )
                  }
                  className={`flex w-full flex-col items-center rounded-xl border p-1 text-[10px] ${
                    activo ? "border-emerald-400/60 bg-emerald-400/10" : "border-white/10 opacity-60 hover:opacity-100"
                  }`}
                >
                  <Image src={d.miniatura} alt="" width={44} height={44} />
                  <span className="truncate">{activo ? "✓ " : ""}{d.nombre.split(" ")[0]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="lg:col-span-2">
        <ErrorTexto error={error} />
      </div>
    </div>
  );
}
