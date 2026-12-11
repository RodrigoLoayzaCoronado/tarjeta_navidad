"use client";

import { useEffect, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { fechaLarga } from "@/lib/navidad";
import { dinero, type InfoPlan, type Plan, precioTexto } from "@/lib/planes";
import type { Repo } from "@/lib/repo";
import type { AjustesPago, Arbol, Pedido } from "@/lib/tipos";

const ESTADOS: Record<Pedido["estado"], [string, string]> = {
  pendiente: ["Pendiente de pago", "bg-amber-300/20 text-amber-100"],
  pagado: ["Pagado", "bg-emerald-500/20 text-emerald-100"],
  cancelado: ["Cancelado", "bg-white/10 text-slate-400"],
  reembolsado: ["Reembolsado", "bg-white/10 text-slate-400"],
};

export function EtiquetaEstado({ estado }: { estado: Pedido["estado"] }) {
  const [txt, clase] = ESTADOS[estado];
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${clase}`}>{txt}</span>;
}

/** Pestana "Mejorar" del panel del dueno: plan actual, pedir un plan y como pagarlo. */
export function MejorarPlan({ arbol, repo, mensajes }: { arbol: Arbol; repo: Repo; mensajes: number }) {
  const [planes, setPlanes] = useState<InfoPlan[] | null>(null);
  const [ajustes, setAjustes] = useState<AjustesPago | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const [p, a, ped] = await Promise.all([repo.planes(), repo.ajustesPago(), repo.pedidosDeArbol(arbol.id).catch(() => [])]);
      if (!vivo) return;
      setPlanes(p);
      setAjustes(a);
      setPedidos(ped);
    })().catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo, arbol.id]);

  const pendiente = pedidos.find((p) => p.estado === "pendiente") ?? null;
  const nombrePlan = (id: Plan) => planes?.find((p) => p.id === id)?.nombre ?? id;
  const ofertas = (planes ?? []).filter((p) => p.id !== "gratis" && p.visible);

  async function pedir(plan: Plan) {
    setOcupado(plan);
    setError(null);
    try {
      const p = await repo.solicitarPlan(arbol.id, plan);
      setPedidos((lista) => [p, ...lista.filter((x) => x.id !== p.id).map((x) => (x.estado === "pendiente" ? { ...x, estado: "cancelado" as const } : x))]);
    } catch (e) {
      setError(textoDeError(e));
    } finally {
      setOcupado(null);
    }
  }

  async function cancelar(p: Pedido) {
    setOcupado(p.id);
    setError(null);
    try {
      await repo.cancelarPedido(p.id);
      setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, estado: "cancelado" } : x)));
    } catch (e) {
      setError(textoDeError(e));
    } finally {
      setOcupado(null);
    }
  }

  if (!planes) return <p className="py-8 text-center text-sm text-slate-400">{error ?? "Cargando planes…"}</p>;

  const venceTexto =
    arbol.planHasta && arbol.planContratado !== "gratis"
      ? arbol.plan === "gratis"
        ? `Tu plan ${nombrePlan(arbol.planContratado)} venció el ${fechaLarga(arbol.planHasta)}.`
        : `Activo hasta el ${fechaLarga(arbol.planHasta)}.`
      : arbol.plan === "gratis"
        ? arbol.infoPlan.maxMensajes
          ? `${mensajes} de ${arbol.infoPlan.maxMensajes} mensajes usados.`
          : null
        : "Sin fecha de vencimiento.";

  const textoWhatsApp = pendiente
    ? `Hola, quiero pagar mi pedido ${pendiente.codigo}: plan ${nombrePlan(pendiente.planId)} para mi árbol "${arbol.titulo}" (${typeof window !== "undefined" ? window.location.origin : ""}/a/${arbol.slug}).`
    : "";

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <span className="text-2xl" aria-hidden>
          {arbol.plan === "gratis" ? "🌱" : "⭐"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">Tu plan</p>
          <p className="font-semibold text-amber-100">{arbol.infoPlan.nombre}</p>
          {venceTexto && <p className="text-xs text-slate-400">{venceTexto}</p>}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p>}

      {pendiente && (
        <div className="rounded-2xl border border-amber-300/40 bg-amber-300/[0.06] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">Pedido {pendiente.codigo}</p>
            <EtiquetaEstado estado="pendiente" />
          </div>
          <p className="mt-1 text-sm text-slate-300">
            Plan {nombrePlan(pendiente.planId)}
            {pendiente.monto !== null && ` · ${dinero(pendiente.monto, pendiente.moneda)}`}
          </p>
          {ajustes?.instrucciones && <p className="mt-3 whitespace-pre-line text-sm text-slate-200">{ajustes.instrucciones}</p>}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {ajustes?.whatsapp && (
              <a
                href={`https://wa.me/${ajustes.whatsapp}?text=${encodeURIComponent(textoWhatsApp)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="boton-dorado flex-1 py-2.5 text-sm"
              >
                Pagar por WhatsApp
              </a>
            )}
            {ajustes?.correo && (
              <a
                href={`mailto:${ajustes.correo}?subject=${encodeURIComponent(`Pedido ${pendiente.codigo}`)}&body=${encodeURIComponent(textoWhatsApp)}`}
                className="boton-cristal flex-1 justify-center py-2.5"
              >
                Escribir por correo
              </a>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Activaremos tu plan apenas confirmemos el pago. Menciona el código <strong className="text-slate-200">{pendiente.codigo}</strong>.
          </p>
          <button type="button" disabled={ocupado === pendiente.id} onClick={() => cancelar(pendiente)} className="mt-2 text-xs text-slate-400 underline hover:text-red-300">
            Cancelar pedido
          </button>
        </div>
      )}

      {ofertas.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-slate-400">{arbol.plan === "gratis" ? "Mejora tu árbol" : "Planes"}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {ofertas.map((p) => {
              const actual = arbol.plan === p.id;
              const pedido = pendiente?.planId === p.id;
              return (
                <li key={p.id} className={`flex flex-col rounded-2xl border p-4 ${actual ? "border-emerald-400/40" : "border-white/10 bg-white/[0.03]"}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">{p.nombre}</p>
                    <p className="font-display text-xl text-amber-100">{precioTexto(p)}</p>
                  </div>
                  <p className="text-xs text-slate-400">
                    {p.resumen}
                    {p.diasVigencia ? ` Válido por ${p.diasVigencia} días.` : ""}
                  </p>
                  <ul className="mt-3 flex flex-1 flex-col gap-1 text-sm text-slate-200">
                    {p.ventajas.map((v) => (
                      <li key={v} className="flex gap-2">
                        <span className="text-amber-300" aria-hidden>
                          ✓
                        </span>
                        {v}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={p.precio === null || pedido || !!ocupado || (actual && !arbol.planHasta)}
                    onClick={() => pedir(p.id)}
                    className="boton-dorado mt-4 py-2.5 text-sm"
                  >
                    {p.precio === null
                      ? "Próximamente"
                      : pedido
                        ? "Pedido en curso"
                        : actual
                          ? arbol.planHasta
                            ? "Renovar"
                            : "Tu plan actual"
                          : ocupado === p.id
                            ? "Un momento…"
                            : `Elegir ${p.nombre}`}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {pedidos.some((p) => p.estado !== "pendiente") && (
        <div>
          <p className="mb-2 text-sm text-slate-400">Historial</p>
          <ul className="flex flex-col gap-1 text-sm">
            {pedidos
              .filter((p) => p.estado !== "pendiente")
              .map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2">
                  <span className="font-mono text-xs text-slate-400">{p.codigo}</span>
                  <span>{nombrePlan(p.planId)}</span>
                  {p.monto !== null && <span className="text-slate-400">{dinero(p.monto, p.moneda)}</span>}
                  <span className="ml-auto">
                    <EtiquetaEstado estado={p.estado} />
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
