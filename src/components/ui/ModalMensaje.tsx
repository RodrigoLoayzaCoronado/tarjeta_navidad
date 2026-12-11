"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { prepararFoto } from "@/lib/avatar";
import { DECORADOS, decoradoDisponible, LIMITE_NOMBRE, LIMITE_TEXTO } from "@/lib/catalogo";
import { fechaLarga, proximaNavidad } from "@/lib/navidad";
import type { Repo } from "@/lib/repo";
import type { Arbol, Mensaje, Sesion } from "@/lib/tipos";
import { Avatar } from "./Avatar";
import { Hoja } from "./Hoja";
import { BotonGoogle } from "./BotonGoogle";
import { CuentaRegresiva, useAhora } from "./TarjetaMensaje";

type Paso = "decorado" | "mensaje" | "listo";

/** Borrador guardado antes de ir a Google (la pagina se recarga al volver). */
export const CLAVE_BORRADOR = "arbol-borrador";

interface Props {
  abierta: boolean;
  onCerrar: () => void;
  arbol: Arbol;
  repo: Repo;
  sesion: Sesion | null;
  onEnviado: (m: Mensaje) => void;
  onCompartir: () => void;
}

/** Traduce los errores de la base a mensajes para el visitante. */
function errorAlEnviar(e: unknown): string {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "";
  if (/arbol lleno/i.test(m)) return "Este árbol ya está lleno de mensajes. ¡Gracias por querer participar!";
  if (/demasiados mensajes/i.test(m)) return "Hay muchos mensajes llegando a la vez. Intenta en un minuto.";
  if (/decorado bloqueado/i.test(m)) return "Ese decorado no está disponible en este árbol. Elige otro.";
  if (/fecha de apertura/i.test(m)) return "La fecha de tu equipo parece incorrecta. Revísala o envía el mensaje visible.";
  if (/cerrado|abre_en|mensajes_cerrados/i.test(m)) return "Este árbol aún no admite mensajes cerrados. Envíalo visible.";
  return "No se pudo enviar. Intenta de nuevo.";
}

function leerBorrador(): { decoradoId?: string; texto?: string; cerrado?: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CLAVE_BORRADOR);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function ModalMensaje({ abierta, onCerrar, arbol, repo, sesion, onEnviado, onCompartir }: Props) {
  const [borrador] = useState(leerBorrador);
  const [paso, setPaso] = useState<Paso>(borrador?.decoradoId ? "mensaje" : "decorado");
  const [decoradoId, setDecoradoId] = useState<string | null>(borrador?.decoradoId ?? null);
  const [nombre, setNombre] = useState("");
  const [texto, setTexto] = useState(borrador?.texto ?? "");
  const [cerrado, setCerrado] = useState(!!borrador?.cerrado);
  const [navidad] = useState(proximaNavidad);
  const [foto, setFoto] = useState<Blob | null>(null);
  const [vistaFoto, setVistaFoto] = useState<string | null>(null);
  const [otraIdentidad, setOtraIdentidad] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Mensaje | null>(null);
  const ahora = useAhora(abierta && paso === "listo" && !!resultado?.cerrado);
  const inputFoto = useRef<HTMLInputElement>(null);

  // Con sesion de Google se publica con su nombre y foto (salvo que elija otra identidad)
  const usarGoogle = !!sesion && repo.modo === "supabase" && !otraIdentidad;

  useEffect(() => () => {
    if (vistaFoto) URL.revokeObjectURL(vistaFoto);
  }, [vistaFoto]);

  // El borrador (si volvio de Google) ya se cargo como estado inicial: se descarta
  useEffect(() => {
    sessionStorage.removeItem(CLAVE_BORRADOR);
  }, []);

  const entrarConGoogle = () => {
    sessionStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ decoradoId, texto, cerrado }));
    repo.entrarConGoogle().catch((e) => {
      sessionStorage.removeItem(CLAVE_BORRADOR);
      setError(e instanceof Error ? e.message : "No se pudo iniciar sesión con Google");
    });
  };

  const cerrar = () => {
    onCerrar();
    if (paso === "listo") {
      setPaso("decorado");
      setDecoradoId(null);
      setTexto("");
      setCerrado(false);
      setResultado(null);
    }
  };

  const elegirFoto = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    try {
      const b = await prepararFoto(f);
      setFoto(b);
      setVistaFoto(URL.createObjectURL(b));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo usar esa imagen");
    }
  };

  const nombreFinal = usarGoogle && sesion ? sesion.nombre : nombre;
  const valido = !!decoradoId && nombreFinal.trim().length > 0 && texto.trim().length > 0;

  const enviar = async () => {
    if (!valido || !decoradoId) return;
    setEnviando(true);
    setError(null);
    try {
      const m = await repo.crearMensaje({
        arbolId: arbol.id,
        decoradoId,
        nombre: nombreFinal.slice(0, LIMITE_NOMBRE),
        texto: texto.slice(0, LIMITE_TEXTO),
        foto: usarGoogle ? null : foto,
        avatarUrl: usarGoogle && sesion ? sesion.avatarUrl : null,
        cerrado,
        abreEn: cerrado ? proximaNavidad().toISOString() : null,
      });
      setResultado(m);
      setPaso("listo");
      onEnviado(m);
    } catch (e) {
      setError(errorAlEnviar(e));
    } finally {
      setEnviando(false);
    }
  };

  const titulo = paso === "decorado" ? "Elige tu decorado" : paso === "mensaje" ? "Escribe tu mensaje" : "¡Gracias!";

  return (
    <Hoja abierta={abierta} onCerrar={cerrar} titulo={titulo}>
      {paso === "decorado" && (
        <>
          <p className="mb-4 text-sm text-slate-300">
            Elige un pequeño símbolo para colgar tu mensaje en el árbol.
          </p>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {DECORADOS.map((d) => {
              const libre = decoradoDisponible(d, arbol);
              const elegido = d.id === decoradoId;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    disabled={!libre}
                    onClick={() => setDecoradoId(d.id)}
                    aria-pressed={elegido}
                    className={`group relative flex w-full flex-col items-center rounded-2xl border p-1.5 pb-2 text-center transition ${
                      elegido
                        ? "border-amber-300 bg-amber-300/15"
                        : "border-white/10 bg-white/[0.03] hover:border-amber-200/50 hover:bg-white/[0.07]"
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    <Image src={d.miniatura} alt="" width={96} height={96} className="h-auto w-full max-w-20 transition group-hover:scale-105" />
                    <span className="mt-0.5 text-[11px] leading-tight text-slate-200">{d.nombre}</span>
                    {!libre && (
                      <span className="absolute right-1.5 top-1.5 text-xs" title="Decorado bloqueado">
                        🔒
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="sticky bottom-0 -mx-5 mt-4 bg-linear-to-t from-slate-950 via-slate-950 to-transparent px-5 pt-4">
            <button
              type="button"
              disabled={!decoradoId}
              onClick={() => setPaso("mensaje")}
              className="boton-dorado w-full"
            >
              Continuar
            </button>
          </div>
        </>
      )}

      {paso === "mensaje" && decoradoId && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <button
            type="button"
            onClick={() => setPaso("decorado")}
            className="flex items-center gap-3 self-start rounded-2xl border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-sm text-slate-300 hover:bg-white/[0.08]"
          >
            <Image src={`/decorados/${decoradoId}.png`} alt="" width={44} height={44} />
            Cambiar decorado
          </button>

          {usarGoogle && sesion ? (
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3">
              <Avatar nombre={sesion.nombre} url={sesion.avatarUrl} tam={44} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-400">Publicarás como</p>
                <p className="truncate font-semibold">{sesion.nombre}</p>
              </div>
              <button type="button" onClick={() => {
                  setOtraIdentidad(true);
                  setNombre(sesion.nombre);
                }} className="text-xs text-amber-200 underline">
                Usar otro nombre
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {repo.modo === "supabase" && !sesion && (
                <>
                  <BotonGoogle onClick={entrarConGoogle} />
                  <p className="text-center text-xs text-slate-400">o escribe tu nombre y sube una foto</p>
                </>
              )}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => inputFoto.current?.click()}
                  className="relative shrink-0 rounded-full"
                  aria-label="Subir foto de perfil"
                >
                  {vistaFoto ? (
                    <Avatar nombre={nombre || "?"} url={vistaFoto} tam={56} />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-amber-200/60 text-xl text-amber-100">
                      📷
                    </span>
                  )}
                </button>
                <input
                  ref={inputFoto}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => elegirFoto(e.target.files?.[0])}
                />
                <label className="flex-1">
                  <span className="sr-only">Tu nombre</span>
                  <input
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value.slice(0, LIMITE_NOMBRE))}
                    placeholder="Tu nombre"
                    autoComplete="name"
                    className="campo"
                    required
                  />
                </label>
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1">
            <span className="sr-only">Tu mensaje</span>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, LIMITE_TEXTO))}
              placeholder="Escribe tu mensaje navideño…"
              rows={4}
              className="campo resize-none"
              required
            />
            <span className="self-end text-xs text-slate-400">
              {texto.length}/{LIMITE_TEXTO}
            </span>
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm text-slate-300">¿Cuándo se podrá leer?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  [false, "✨", "Ahora", "Visible apenas se publique"],
                  [true, "🔒", "En Navidad", `Cerrado hasta el ${fechaLarga(navidad).replace(/ de \d{4}$/, "")}`],
                ] as const
              ).map(([valor, icono, titulo, detalle]) => (
                <label
                  key={titulo}
                  className={`flex cursor-pointer flex-col rounded-2xl border p-3 transition ${
                    cerrado === valor ? "border-amber-300 bg-amber-300/10" : "border-white/10 bg-white/[0.03] hover:border-amber-200/40"
                  }`}
                >
                  <input type="radio" name="entrega" className="sr-only" checked={cerrado === valor} onChange={() => setCerrado(valor)} />
                  <span className="text-sm font-semibold text-slate-100">
                    <span aria-hidden>{icono}</span> {titulo}
                  </span>
                  <span className="mt-0.5 text-xs leading-snug text-slate-400">{detalle}</span>
                </label>
              ))}
            </div>
            {cerrado && (
              <p className="rounded-xl bg-amber-300/[0.07] px-3 py-2 text-xs leading-snug text-amber-100/90">
                Tu decorado colgará en el árbol con un candado y una cuenta regresiva. Nadie, ni siquiera el dueño del árbol,
                podrá leerlo hasta la Navidad (25 de diciembre a las 00:00).
              </p>
            )}
          </fieldset>

          {error && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p>}

          <button type="submit" disabled={!valido || enviando} className="boton-dorado w-full">
            {enviando ? "Colgando…" : cerrado ? "Colgar mensaje cerrado 🔒" : "Colgar en el árbol"}
          </button>
          <p className="text-center text-[11px] leading-snug text-slate-500">
            {cerrado
              ? "Tu nombre y tu foto serán visibles; el mensaje, solo desde Navidad."
              : "Tu nombre, tu foto y tu mensaje serán visibles para quienes visiten este árbol."}
          </p>
        </form>
      )}

      {paso === "listo" && resultado && (
        <div className="flex flex-col items-center gap-4 py-2 text-center">
          <Image src={`/decorados/${resultado.decoradoId}.png`} alt="" width={120} height={120} className="drop-shadow-[0_0_24px_rgba(251,191,36,0.45)]" />
          {resultado.cerrado && resultado.abreEn && (
            <div className="w-full">
              <p className="mb-2 text-sm text-amber-100">🔒 Tu mensaje se abrirá en Navidad</p>
              <CuentaRegresiva hasta={resultado.abreEn} ahora={ahora} compacta />
            </div>
          )}
          {resultado.estado === "aprobado" ? (
            <p className="text-slate-200">¡Tu decorado ya brilla en el árbol! Pasa el cursor sobre él para ver tu mensaje.</p>
          ) : (
            <p className="text-slate-200">
              ¡Listo! Tu mensaje aparecerá en el árbol en cuanto el dueño lo apruebe.
            </p>
          )}
          <button type="button" onClick={onCompartir} className="boton-dorado w-full">
            Invitar a más personas
          </button>
          <button type="button" onClick={cerrar} className="text-sm text-slate-400 underline">
            Volver al árbol
          </button>
        </div>
      )}
    </Hoja>
  );
}
