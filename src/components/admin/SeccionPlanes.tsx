"use client";

import { useEffect, useState } from "react";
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
  const [dias, setDias] = useState(plan.diasVigencia === null ? "" : String(plan.diasVigencia));
  const [especiales, setEspeciales] = useState(plan.especiales);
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
    diasVigencia: gratis || dias === "" ? null : Math.max(1, Math.floor(Number(dias))),
    especiales,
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
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={especiales} onChange={(e) => setEspeciales(e.target.checked)} className="accent-amber-300" />
          Incluye los decorados especiales
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={marca} onChange={(e) => setMarca(e.target.checked)} className="accent-amber-300" />
          Muestra “Hecho con NOVAMARK”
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
