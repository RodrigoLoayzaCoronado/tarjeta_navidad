"use client";

import { useCallback, useEffect, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { dinero, IDS_PLANES, type InfoPlan, type Plan } from "@/lib/planes";
import type { EstadoPedido, Pedido } from "@/lib/tipos";
import { EtiquetaEstado } from "@/components/ui/MejorarPlan";
import { Campo, campoChico, diaEnDias, ErrorTexto, EtiquetaPlan, fecha, fechaHora, isoDeDia, Tarjeta, Titulo, useAdmin } from "./comun";

const FILTROS: [EstadoPedido | null, string][] = [
  ["pendiente", "Por cobrar"],
  ["pagado", "Pagados"],
  ["cancelado", "Cancelados"],
  ["reembolsado", "Reembolsados"],
  [null, "Todos"],
];

const METODOS = ["Transferencia", "QR", "Efectivo", "Tarjeta", "Otro"];

export function SeccionPedidos() {
  const { repo, aviso } = useAdmin();
  const [filtro, setFiltro] = useState<EstadoPedido | null>("pendiente");
  const [lista, setLista] = useState<Pedido[] | null>(null);
  const [planes, setPlanes] = useState<InfoPlan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [nuevaVenta, setNuevaVenta] = useState(false);
  const [version, setVersion] = useState(0);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let vivo = true;
    Promise.all([repo.admin.pedidos(filtro), repo.planes()])
      .then(([p, pl]) => {
        if (!vivo) return;
        setLista(p);
        setPlanes(pl);
        setError(null);
      })
      .catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo, filtro, version]);

  const nombre = (id: Plan) => planes.find((p) => p.id === id)?.nombre ?? id;

  return (
    <div>
      <Titulo
        accion={
          <button type="button" className="boton-dorado px-4 py-2 text-sm" onClick={() => setNuevaVenta((v) => !v)}>
            {nuevaVenta ? "Cerrar" : "+ Registrar venta"}
          </button>
        }
      >
        Pedidos y ventas
      </Titulo>

      {nuevaVenta && (
        <FormularioVenta
          planes={planes}
          onListo={(p) => {
            setNuevaVenta(false);
            aviso(`Venta ${p.codigo} registrada`);
            setFiltro(p.estado === "pagado" ? "pagado" : "pendiente");
            recargar();
          }}
        />
      )}

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {FILTROS.map(([id, txt]) => (
          <button
            key={txt}
            type="button"
            onClick={() => setFiltro(id)}
            className={`rounded-full border px-3 py-1 ${filtro === id ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-white/15 text-slate-300"}`}
          >
            {txt}
          </button>
        ))}
      </div>

      <ErrorTexto error={error} />
      {!lista ? (
        <p className="text-slate-400">Cargando…</p>
      ) : lista.length === 0 ? (
        <Tarjeta className="py-10 text-center text-sm text-slate-400">
          {filtro === "pendiente" ? "No hay pedidos por cobrar. 🎉" : "No hay pedidos en esta sección."}
        </Tarjeta>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map((p) => (
            <li key={p.id}>
              <Tarjeta className={p.estado === "pendiente" ? "border-amber-300/30" : ""}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-mono text-sm font-semibold">{p.codigo}</span>
                  <EtiquetaEstado estado={p.estado} />
                  <EtiquetaPlan plan={p.planId} nombre={nombre(p.planId)} />
                  <span className="font-semibold text-amber-100">{p.monto !== null ? dinero(p.monto, p.moneda) : "—"}</span>
                  <span className="ml-auto text-xs text-slate-500">
                    {p.origen === "admin" ? "Registrada por admin" : "Pedido del dueño"} · {fechaHora(p.creadoEn)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">
                  {p.slug ? (
                    <a href={`/a/${p.slug}`} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                      {p.titulo} · /a/{p.slug}
                    </a>
                  ) : (
                    <span className="text-slate-500">Árbol eliminado</span>
                  )}
                  {p.correo && <span className="text-slate-400">{p.correo}</span>}
                </div>
                {(p.metodo || p.referencia || p.notas || p.pagadoEn) && (
                  <p className="mt-1 text-xs text-slate-400">
                    {[
                      p.metodo,
                      p.referencia && `Ref. ${p.referencia}`,
                      p.pagadoEn && `Pagado ${fecha(p.pagadoEn)}`,
                      p.venceEn && `vence ${fecha(p.venceEn)}`,
                      p.notas,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}

                <AccionesPedido
                  pedido={p}
                  plan={planes.find((x) => x.id === p.planId)}
                  abierto={abierto === p.id}
                  onAbrir={() => setAbierto(abierto === p.id ? null : p.id)}
                  onListo={(t) => {
                    setAbierto(null);
                    aviso(t);
                    recargar();
                  }}
                />
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AccionesPedido({
  pedido,
  plan,
  abierto,
  onAbrir,
  onListo,
}: {
  pedido: Pedido;
  plan: InfoPlan | undefined;
  abierto: boolean;
  onAbrir: () => void;
  onListo: (t: string) => void;
}) {
  const { repo } = useAdmin();
  const [metodo, setMetodo] = useState(pedido.metodo ?? "Transferencia");
  const [referencia, setReferencia] = useState(pedido.referencia ?? "");
  const [notas, setNotas] = useState("");
  const [hasta, setHasta] = useState(diaEnDias(plan?.diasVigencia ?? null));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hacer = async (estado: Exclude<EstadoPedido, "pendiente">, texto: string, confirmar?: string) => {
    if (confirmar && !window.confirm(confirmar)) return;
    setOcupado(true);
    setError(null);
    try {
      await repo.admin.marcarPedido(pedido.id, estado, { metodo, referencia, notas, hasta: isoDeDia(hasta) });
      onListo(texto);
    } catch (e) {
      setError(textoDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const puedePagar = pedido.estado === "pendiente" || pedido.estado === "cancelado";

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2 text-xs">
        {puedePagar && (
          <button type="button" className="chip-ok" onClick={onAbrir}>
            {abierto ? "Cerrar" : pedido.estado === "pendiente" ? "Confirmar pago" : "Reactivar como pagado"}
          </button>
        )}
        {pedido.estado === "pendiente" && (
          <button type="button" className="chip" disabled={ocupado} onClick={() => hacer("cancelado", `Pedido ${pedido.codigo} cancelado`, "¿Cancelar este pedido?")}>
            Cancelar
          </button>
        )}
        {pedido.estado === "pagado" && (
          <button
            type="button"
            className="chip-peligro"
            disabled={ocupado}
            onClick={() =>
              hacer("reembolsado", `Pedido ${pedido.codigo} reembolsado`, "¿Marcar como reembolsado? Si el árbol tiene este plan, volverá a Gratis.")
            }
          >
            Reembolsar
          </button>
        )}
      </div>

      {abierto && puedePagar && (
        <div className="mt-3 grid gap-3 rounded-xl bg-white/[0.03] p-3 sm:grid-cols-2">
          <Campo etiqueta="Método de pago">
            <select value={metodo} onChange={(e) => setMetodo(e.target.value)} className={campoChico}>
              {METODOS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Referencia / comprobante">
            <input value={referencia} onChange={(e) => setReferencia(e.target.value.slice(0, 120))} className={campoChico} placeholder="N.º de operación" />
          </Campo>
          <Campo etiqueta="Plan activo hasta" ayuda="Vacío = según los días de vigencia del plan">
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={campoChico} />
          </Campo>
          <Campo etiqueta="Nota (opcional)">
            <input value={notas} onChange={(e) => setNotas(e.target.value.slice(0, 500))} className={campoChico} />
          </Campo>
          <div className="sm:col-span-2">
            <ErrorTexto error={error} />
            <button type="button" disabled={ocupado} className="boton-dorado mt-2 w-full py-2.5 text-sm" onClick={() => hacer("pagado", `Pago confirmado: plan activado`)}>
              {ocupado ? "Guardando…" : "Confirmar pago y activar plan"}
            </button>
          </div>
        </div>
      )}
      {!abierto && <ErrorTexto error={error} />}
    </div>
  );
}

function FormularioVenta({ planes, onListo }: { planes: InfoPlan[]; onListo: (p: Pedido) => void }) {
  const { repo } = useAdmin();
  const pagables = planes.filter((p) => p.id !== "gratis");
  const [slug, setSlug] = useState("");
  const [plan, setPlan] = useState<Plan>(pagables[0]?.id ?? "plus");
  const elegido = planes.find((p) => p.id === plan);
  const [monto, setMonto] = useState(elegido?.precio != null ? String(elegido.precio) : "");
  const [moneda, setMoneda] = useState(elegido?.moneda ?? "USD");
  const [metodo, setMetodo] = useState("Transferencia");
  const [referencia, setReferencia] = useState("");
  const [notas, setNotas] = useState("");
  const [pagado, setPagado] = useState(true);
  const [hasta, setHasta] = useState(diaEnDias(elegido?.diasVigencia ?? null));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiarPlan = (id: Plan) => {
    setPlan(id);
    const p = planes.find((x) => x.id === id);
    setMonto(p?.precio != null ? String(p.precio) : "");
    setMoneda(p?.moneda ?? "USD");
    setHasta(diaEnDias(p?.diasVigencia ?? null));
  };

  return (
    <Tarjeta className="mb-5 border-amber-300/30">
      <form
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setOcupado(true);
          setError(null);
          try {
            const p = await repo.admin.crearVenta({
              slug: slug.replace(/^.*\/a\//, "").replace(/[/?#].*$/, ""),
              plan,
              monto: monto === "" ? null : Number(monto),
              moneda,
              metodo,
              referencia,
              notas,
              pagado,
              hasta: isoDeDia(hasta),
            });
            onListo(p);
          } catch (err) {
            setError(textoDeError(err));
          } finally {
            setOcupado(false);
          }
        }}
      >
        <p className="text-sm text-slate-300 sm:col-span-2 lg:col-span-3">
          Para ventas cerradas por fuera del sitio (WhatsApp, efectivo, cortesías). Si marcas &quot;ya pagado&quot;, el plan se activa al guardar.
        </p>
        <Campo etiqueta="Link del árbol" ayuda="Ej.: familia-perez o el link completo">
          <input required value={slug} onChange={(e) => setSlug(e.target.value.trim())} className={campoChico} placeholder="familia-perez" />
        </Campo>
        <Campo etiqueta="Plan">
          <select value={plan} onChange={(e) => cambiarPlan(e.target.value as Plan)} className={campoChico}>
            {IDS_PLANES.filter((id) => id !== "gratis").map((id) => (
              <option key={id} value={id}>
                {planes.find((p) => p.id === id)?.nombre ?? id}
              </option>
            ))}
          </select>
        </Campo>
        <div className="grid grid-cols-[1fr_5rem] gap-2">
          <Campo etiqueta="Monto">
            <input type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} className={campoChico} />
          </Campo>
          <Campo etiqueta="Moneda">
            <input value={moneda} onChange={(e) => setMoneda(e.target.value.toUpperCase().slice(0, 8))} className={campoChico} />
          </Campo>
        </div>
        <Campo etiqueta="Método">
          <select value={metodo} onChange={(e) => setMetodo(e.target.value)} className={campoChico}>
            {METODOS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Referencia">
          <input value={referencia} onChange={(e) => setReferencia(e.target.value.slice(0, 120))} className={campoChico} />
        </Campo>
        <Campo etiqueta="Plan activo hasta" ayuda="Vacío = según los días de vigencia del plan">
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className={campoChico} />
        </Campo>
        <Campo etiqueta="Nota">
          <input value={notas} onChange={(e) => setNotas(e.target.value.slice(0, 500))} className={campoChico} placeholder="Opcional" />
        </Campo>
        <label className="flex items-center gap-2 self-end text-sm">
          <input type="checkbox" checked={pagado} onChange={(e) => setPagado(e.target.checked)} className="accent-amber-300" />
          Ya pagado: activar el plan ahora
        </label>
        <div className="sm:col-span-2 lg:col-span-3">
          <ErrorTexto error={error} />
          <button type="submit" disabled={ocupado || !slug} className="boton-dorado mt-2 w-full py-2.5 text-sm sm:w-auto">
            {ocupado ? "Guardando…" : pagado ? "Registrar venta y activar" : "Registrar como pendiente"}
          </button>
        </div>
      </form>
    </Tarjeta>
  );
}
