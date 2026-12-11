"use client";

import { useEffect, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { dinero, IDS_PLANES, PLANES } from "@/lib/planes";
import type { ResumenAdmin } from "@/lib/repo/tipos";
import { ErrorTexto, EtiquetaPlan, Tarjeta, Titulo, useAdmin } from "./comun";

const montos = (m: Record<string, number>) => {
  const e = Object.entries(m);
  return e.length ? e.map(([moneda, v]) => dinero(Number(v), moneda)).join(" + ") : dinero(0, "USD");
};

export function SeccionResumen({ irA }: { irA: (s: "pedidos" | "arboles") => void }) {
  const { repo } = useAdmin();
  const [r, setR] = useState<ResumenAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    repo.admin
      .resumen()
      .then((x) => vivo && setR(x))
      .catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo]);

  if (error) return <ErrorTexto error={error} />;
  if (!r) return <p className="text-slate-400">Cargando…</p>;

  const cifras: [string, string, string | null, (() => void) | null][] = [
    ["Ingresos del mes", montos(r.ingresosMes), `Total histórico: ${montos(r.ingresos)}`, null],
    ["Pedidos por cobrar", String(r.pedidosPendientes), r.pedidosPendientes ? "Revisar pedidos →" : "Todo al día", () => irA("pedidos")],
    ["Árboles", String(r.arboles), `${r.cuentas} ${r.cuentas === 1 ? "cuenta" : "cuentas"} con árbol`, () => irA("arboles")],
    ["Mensajes", String(r.mensajes), `${r.mensajesSemana} en los últimos 7 días`, null],
  ];

  return (
    <div>
      <Titulo>Resumen</Titulo>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cifras.map(([t, v, sub, ir]) => (
          <Tarjeta key={t} className={ir ? "cursor-pointer transition hover:border-amber-300/40" : ""}>
            <button type="button" disabled={!ir} onClick={ir ?? undefined} className="block w-full text-left disabled:cursor-default">
              <p className="text-sm text-slate-400">{t}</p>
              <p className="mt-1 font-display text-3xl text-amber-50">{v}</p>
              {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
            </button>
          </Tarjeta>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Tarjeta>
          <p className="text-sm text-slate-400">Árboles por plan vigente</p>
          <ul className="mt-3 flex flex-col gap-2">
            {IDS_PLANES.map((id) => (
              <li key={id} className="flex items-center justify-between text-sm">
                <EtiquetaPlan plan={id} nombre={PLANES[id].nombre} />
                <span className="font-semibold tabular-nums">{r.porPlan[id] ?? 0}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
        <Tarjeta>
          <p className="text-sm text-slate-400">Renovaciones</p>
          <p className="mt-1 font-display text-3xl text-amber-50">{r.vencenPronto}</p>
          <p className="mt-1 text-xs text-slate-400">planes de pago que vencen en los próximos 15 días</p>
          {r.vencenPronto > 0 && (
            <button type="button" className="mt-2 text-sm text-amber-200 underline" onClick={() => irA("arboles")}>
              Ver árboles →
            </button>
          )}
        </Tarjeta>
      </div>
    </div>
  );
}
