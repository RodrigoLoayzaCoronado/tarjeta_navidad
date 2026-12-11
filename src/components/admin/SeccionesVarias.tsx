"use client";

import { useEffect, useState } from "react";
import { textoDeError } from "@/lib/errores";
import type { Administrador, RegistroAdmin } from "@/lib/repo/tipos";
import { Campo, campoChico, ErrorTexto, fecha, fechaHora, Tarjeta, Titulo, useAdmin } from "./comun";

/** Datos de pago que ve el dueno al pedir un plan. */
export function SeccionAjustes() {
  const { repo, aviso } = useAdmin();
  const [cargado, setCargado] = useState(false);
  const [instrucciones, setInstrucciones] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [correo, setCorreo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    repo.ajustesPago().then((a) => {
      if (!vivo) return;
      setInstrucciones(a.instrucciones);
      setWhatsapp(a.whatsapp);
      setCorreo(a.correo);
      setCargado(true);
    });
    return () => {
      vivo = false;
    };
  }, [repo]);

  if (!cargado) return <p className="text-slate-400">Cargando…</p>;

  return (
    <div>
      <Titulo>Datos de pago</Titulo>
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta className="flex flex-col gap-3">
          <Campo etiqueta="Instrucciones de pago" ayuda="Cuentas bancarias, QR, plazos… Las ve el dueño al pedir un plan.">
            <textarea rows={7} value={instrucciones} onChange={(e) => setInstrucciones(e.target.value.slice(0, 1500))} className={`${campoChico} resize-y`} />
          </Campo>
          <Campo etiqueta="WhatsApp de ventas" ayuda="Con código de país, p. ej. 591 70000000. Vacío = sin botón de WhatsApp.">
            <input inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={campoChico} />
          </Campo>
          <Campo etiqueta="Correo de ventas" ayuda="Vacío = sin botón de correo.">
            <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} className={campoChico} />
          </Campo>
          <ErrorTexto error={error} />
          <button
            type="button"
            disabled={guardando}
            className="boton-dorado py-2.5 text-sm"
            onClick={async () => {
              setGuardando(true);
              setError(null);
              try {
                await repo.admin.guardarAjustes({ instrucciones, whatsapp, correo });
                setWhatsapp(whatsapp.replace(/\D/g, ""));
                aviso("Datos de pago guardados");
              } catch (e) {
                setError(textoDeError(e));
              } finally {
                setGuardando(false);
              }
            }}
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </Tarjeta>

        <div>
          <p className="mb-2 text-sm text-slate-400">Así lo ve el dueño del árbol</p>
          <div className="rounded-2xl border border-amber-300/40 bg-amber-300/[0.06] p-4">
            <p className="font-semibold">
              Pedido AB12CD34 <span className="ml-1 rounded-full bg-amber-300/20 px-2 py-0.5 text-[11px] text-amber-100">Pendiente de pago</span>
            </p>
            <p className="mt-1 text-sm text-slate-300">Plan Trineo Mágico</p>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-200">{instrucciones || "(sin instrucciones)"}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              {whatsapp.replace(/\D/g, "") && <span className="boton-dorado flex-1 py-2.5 text-sm">Pagar por WhatsApp</span>}
              {correo && <span className="boton-cristal flex-1 justify-center py-2.5">Escribir por correo</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SeccionAdmins({ miId }: { miId: string }) {
  const { repo, aviso } = useAdmin();
  const [lista, setLista] = useState<Administrador[] | null>(null);
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivo = true;
    repo.admin
      .admins()
      .then((a) => vivo && setLista(a))
      .catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo, version]);

  const ejecutar = async (fn: () => Promise<void>, texto: string) => {
    setError(null);
    try {
      await fn();
      aviso(texto);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(textoDeError(e));
    }
  };

  return (
    <div className="max-w-2xl">
      <Titulo>Administradores</Titulo>
      <p className="mb-4 text-sm text-slate-400">
        Tienen acceso completo a este panel: ventas, planes y cuentas. La persona debe haber entrado al sitio al menos una vez.
      </p>
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ejecutar(async () => {
            await repo.admin.agregarAdmin(correo.trim());
            setCorreo("");
          }, "Administrador agregado");
        }}
      >
        <input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="correo@ejemplo.com" className={campoChico} />
        <button type="submit" className="boton-dorado shrink-0 px-4 py-2 text-sm">
          Agregar
        </button>
      </form>
      <ErrorTexto error={error} />
      <ul className="mt-3 flex flex-col gap-2">
        {(lista ?? []).map((a) => (
          <li key={a.userId}>
            <Tarjeta className="flex items-center gap-3 py-3">
              <span aria-hidden>🛡️</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{a.correo ?? a.userId}</p>
                <p className="text-xs text-slate-500">Desde {fecha(a.creadoEn)}</p>
              </div>
              {a.userId === miId ? (
                <span className="text-xs text-slate-500">Tú</span>
              ) : (
                <button
                  type="button"
                  className="chip-peligro text-xs"
                  onClick={() => window.confirm(`¿Quitar el acceso de ${a.correo}?`) && ejecutar(() => repo.admin.quitarAdmin(a.userId), "Acceso quitado")}
                >
                  Quitar
                </button>
              )}
            </Tarjeta>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ACCIONES: Record<string, string> = {
  cambiar_plan: "Cambió el plan de un árbol",
  regalar_decorado: "Regaló un decorado",
  quitar_decorado: "Quitó un decorado",
  crear_pedido: "Registró una venta",
  pedido_pagado: "Confirmó un pago",
  pedido_cancelado: "Canceló un pedido",
  pedido_reembolsado: "Reembolsó un pedido",
  guardar_plan: "Editó un plan",
  guardar_ajustes_pago: "Editó los datos de pago",
  agregar_admin: "Agregó un administrador",
  quitar_admin: "Quitó un administrador",
};

function detalleTexto(d: Record<string, unknown>): string {
  return Object.entries(d)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? fecha(v) : String(v)}`)
    .join(" · ");
}

export function SeccionActividad() {
  const { repo } = useAdmin();
  const [lista, setLista] = useState<RegistroAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    repo.admin
      .registro()
      .then((r) => vivo && setLista(r))
      .catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo]);

  return (
    <div>
      <Titulo>Actividad</Titulo>
      <p className="mb-4 text-sm text-slate-400">Últimos cambios hechos desde este panel.</p>
      <ErrorTexto error={error} />
      {!lista ? (
        <p className="text-slate-400">Cargando…</p>
      ) : lista.length === 0 ? (
        <Tarjeta className="py-10 text-center text-sm text-slate-400">Todavía no hay actividad.</Tarjeta>
      ) : (
        <ul className="flex flex-col divide-y divide-white/5 rounded-2xl border border-white/10">
          {lista.map((r) => (
            <li key={r.id} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
              <span className="w-32 shrink-0 text-xs text-slate-500">{fechaHora(r.creadoEn)}</span>
              <span className="text-sm">{ACCIONES[r.accion] ?? r.accion}</span>
              <span className="truncate text-xs text-slate-400 sm:flex-1">{detalleTexto(r.detalle)}</span>
              <span className="text-xs text-slate-500">{r.correo}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
