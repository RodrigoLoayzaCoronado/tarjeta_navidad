"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { DECORADOS } from "@/lib/catalogo";
import { textoDeError } from "@/lib/errores";
import { type InfoPlan, precioTexto } from "@/lib/planes";
import { Campo, campoChico, ErrorTexto, EtiquetaPlan, Tarjeta, Titulo, useAdmin } from "./comun";

export function SeccionPlanes() {
  const { repo } = useAdmin();
  const [planes, setPlanes] = useState<InfoPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    repo
      .planes()
      .then((p) => vivo && setPlanes(p))
      .catch((e) => vivo && setError(textoDeError(e)));
    return () => {
      vivo = false;
    };
  }, [repo]);

  return (
    <div>
      <Titulo>Planes y precios</Titulo>
      <p className="mb-5 max-w-2xl text-sm text-slate-400">
        Lo que cambies aquí se aplica de inmediato a los límites de los árboles y aparece en la portada en unos minutos. Un plan sin
        precio se muestra como “Próximamente” y no se puede comprar.
      </p>
      <ErrorTexto error={error} />
      {!planes ? (
        <p className="text-slate-400">Cargando…</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          {planes.map((p) => (
            <EditorPlan key={p.id} plan={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function EditorPlan({ plan }: { plan: InfoPlan }) {
  const { repo, aviso } = useAdmin();
  const gratis = plan.id === "gratis";
  const [nombre, setNombre] = useState(plan.nombre);
  const [precio, setPrecio] = useState(plan.precio === null ? "" : String(plan.precio));
  const [moneda, setMoneda] = useState(plan.moneda);
  const [resumen, setResumen] = useState(plan.resumen);
  const [ventajas, setVentajas] = useState(plan.ventajas.join("\n"));
  const [maxMensajes, setMaxMensajes] = useState(plan.maxMensajes === null ? "" : String(plan.maxMensajes));
  const [maxRegalos, setMaxRegalos] = useState(plan.maxRegalos === null ? "" : String(plan.maxRegalos));
  const [dias, setDias] = useState(plan.diasVigencia === null ? "" : String(plan.diasVigencia));
  const [decorados, setDecorados] = useState<string[]>(plan.decorados ?? DECORADOS.map((d) => d.id));
  const [marca, setMarca] = useState(plan.marca);
  const [visible, setVisible] = useState(plan.visible);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editado: InfoPlan = {
    ...plan,
    nombre: nombre.trim() || plan.nombre,
    precio: gratis ? 0 : precio === "" ? null : Math.max(0, Number(precio)),
    moneda: moneda.trim().toUpperCase() || "USD",
    resumen: resumen.trim(),
    ventajas: ventajas
      .split("\n")
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 12),
    maxMensajes: maxMensajes === "" ? null : Math.max(1, Math.floor(Number(maxMensajes))),
    maxRegalos: maxRegalos === "" ? null : Math.max(0, Math.floor(Number(maxRegalos))),
    diasVigencia: gratis || dias === "" ? null : Math.max(1, Math.floor(Number(dias))),
    decorados: decorados.length >= DECORADOS.length ? null : DECORADOS.filter((d) => decorados.includes(d.id)).map((d) => d.id),
    especiales: DECORADOS.some((d) => d.nivel === "premium" && decorados.includes(d.id)),
    marca,
    visible: gratis ? true : visible,
  };

  return (
    <Tarjeta className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <EtiquetaPlan plan={plan.id} nombre={plan.id.toUpperCase()} />
        <span className="font-display text-2xl text-amber-100">{precioTexto(editado)}</span>
      </div>
      <Campo etiqueta="Nombre">
        <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 40))} className={campoChico} />
      </Campo>
      {!gratis && (
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Campo etiqueta="Precio por temporada" ayuda="Vacío = Próximamente">
            <input type="number" min="0" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} className={campoChico} />
          </Campo>
          <Campo etiqueta="Moneda" ayuda="USD, BOB, EUR…">
            <input value={moneda} onChange={(e) => setMoneda(e.target.value.toUpperCase().slice(0, 8))} className={campoChico} />
          </Campo>
        </div>
      )}
      <Campo etiqueta="Descripción corta">
        <input value={resumen} onChange={(e) => setResumen(e.target.value.slice(0, 200))} className={campoChico} />
      </Campo>
      <Campo etiqueta="Ventajas" ayuda="Una por línea; se muestran en la portada y al comprar">
        <textarea rows={4} value={ventajas} onChange={(e) => setVentajas(e.target.value)} className={`${campoChico} resize-y`} />
      </Campo>
      <div className="grid grid-cols-2 gap-2">
        <Campo etiqueta="Máx. de mensajes" ayuda="Vacío = sin límite">
          <input type="number" min="1" value={maxMensajes} onChange={(e) => setMaxMensajes(e.target.value)} className={campoChico} />
        </Campo>
        {!gratis && (
          <Campo etiqueta="Días de vigencia" ayuda="Vacío = no vence">
            <input type="number" min="1" value={dias} onChange={(e) => setDias(e.target.value)} className={campoChico} />
          </Campo>
        )}
        <Campo etiqueta="Máx. de regalos" ayuda="Bajo el árbol · vacío = sin límite">
          <input type="number" min="0" value={maxRegalos} onChange={(e) => setMaxRegalos(e.target.value)} className={campoChico} />
        </Campo>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-slate-300">
            Decorados incluidos · <strong className="text-amber-100">{decorados.length}</strong> de {DECORADOS.length}
          </span>
          <span className="flex gap-2 text-xs">
            <button type="button" className="text-amber-200 underline" onClick={() => setDecorados(DECORADOS.map((d) => d.id))}>
              Todos
            </button>
            <button
              type="button"
              className="text-amber-200 underline"
              onClick={() => setDecorados(DECORADOS.filter((d) => d.nivel === "basico").map((d) => d.id))}
            >
              Clásicos
            </button>
          </span>
        </div>
        <ul className="grid grid-cols-5 gap-1">
          {DECORADOS.map((d) => {
            const dentro = decorados.includes(d.id);
            return (
              <li key={d.id}>
                <button
                  type="button"
                  title={d.nombre}
                  aria-pressed={dentro}
                  onClick={() => setDecorados((l) => (dentro ? l.filter((x) => x !== d.id) : [...l, d.id]))}
                  className={`relative flex w-full items-center justify-center rounded-lg border p-0.5 transition ${
                    dentro ? "border-amber-300/70 bg-amber-300/10" : "border-white/10 opacity-35 grayscale hover:opacity-70"
                  }`}
                >
                  <Image src={d.miniatura} alt={d.nombre} width={40} height={40} />
                  {d.nivel === "premium" && <span className="absolute right-0.5 top-0 text-[9px] text-amber-300">★</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-xs text-slate-500">Toca para incluir o quitar. ★ = especial.</p>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={marca} onChange={(e) => setMarca(e.target.checked)} className="accent-amber-300" />
          Muestra “Designed and developed by NOVAMARK” y el botón “Crea tu arbolito”
        </label>
        {!gratis && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="accent-amber-300" />
            Se ofrece en la web (portada y panel del dueño)
          </label>
        )}
      </div>
      <ErrorTexto error={error} />
      <button
        type="button"
        disabled={guardando}
        className="boton-dorado mt-auto py-2.5 text-sm"
        onClick={async () => {
          setGuardando(true);
          setError(null);
          try {
            await repo.admin.guardarPlan(editado);
            aviso(`Plan ${editado.nombre} guardado`);
          } catch (e) {
            setError(textoDeError(e));
          } finally {
            setGuardando(false);
          }
        }}
      >
        {guardando ? "Guardando…" : "Guardar cambios"}
      </button>
    </Tarjeta>
  );
}
