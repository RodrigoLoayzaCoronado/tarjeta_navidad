"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { aSlug, MAX_ARBOLES_POR_CUENTA, validarSlug } from "@/lib/planes";
import { obtenerRepo, type Repo } from "@/lib/repo";
import type { Arbol, Sesion } from "@/lib/tipos";

/** Arbol elegido antes de crear la cuenta: sobrevive a la confirmacion por correo y a Google. */
const CLAVE_PENDIENTE = "arbol-pendiente";

interface Pendiente {
  titulo: string;
  slug: string;
}

function leerPendiente(): Pendiente | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CLAVE_PENDIENTE);
    return raw ? (JSON.parse(raw) as Pendiente) : null;
  } catch {
    return null;
  }
}

type Paso = "nombre" | "cuenta" | "confirmar" | "creando";
type Disponible = "revisando" | "si" | "no" | null;

export default function CrearArbol() {
  const router = useRouter();
  const repo = useMemo<Repo>(() => obtenerRepo(), []);
  const [pendienteInicial] = useState(leerPendiente);

  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [mios, setMios] = useState<Arbol[]>([]);

  const [paso, setPaso] = useState<Paso>("nombre");
  const [titulo, setTitulo] = useState(pendienteInicial?.titulo ?? "");
  const [slug, setSlug] = useState(pendienteInicial?.slug ?? "");
  const [slugEditado, setSlugEditado] = useState(!!pendienteInicial);
  const [disponible, setDisponible] = useState<Disponible>(null);

  const [modoCuenta, setModoCuenta] = useState<"registro" | "entrar">("registro");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [errorCrudo, setErrorCrudo] = useState<unknown>(null);
  const creandoRef = useRef(false);

  const errorSlug = slug ? validarSlug(slug) : null;
  const volverA = typeof window !== "undefined" ? `${window.location.origin}/crear` : "/crear";

  async function crear(p: Pendiente) {
    if (creandoRef.current) return;
    creandoRef.current = true;
    setPaso("creando");
    setError(null);
    try {
      const final = await repo.crearArbol(p.slug, p.titulo);
      localStorage.removeItem(CLAVE_PENDIENTE);
      router.push(`/a/${final}?nuevo=1`);
    } catch (e) {
      creandoRef.current = false;
      setError(textoDeError(e));
      setPaso("nombre");
    }
  }

  // sesion inicial (incluye volver de Google o del enlace de confirmacion)
  useEffect(() => {
    let vivo = true;
    (async () => {
      const s = await repo.sesion();
      if (!vivo) return;
      setSesion(s);
      // Lo que dejo Supabase en la URL: ?code=, ?modo=entrar o un error (?error= o #error=)
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      const codigoError = url.searchParams.get("error_code") ?? hash.get("error_code");
      const descError = url.searchParams.get("error_description") ?? hash.get("error_description");
      const traiaCodigo = url.searchParams.has("code");
      const pidioEntrar = url.searchParams.get("modo") === "entrar";
      if (traiaCodigo || codigoError || descError || pidioEntrar) {
        window.history.replaceState(null, "", url.pathname);
      }

      if (s) {
        const lista = await repo.misArboles().catch(() => []);
        if (!vivo) return;
        setMios(lista);
        const p = leerPendiente();
        if (p && lista.length < MAX_ARBOLES_POR_CUENTA) void crear(p);
      } else if (codigoError || descError) {
        setModoCuenta("entrar");
        setPaso("cuenta");
        setError(textoDeError({ code: codigoError ?? "", message: descError ?? "" }));
      } else if (traiaCodigo) {
        // confirmo el correo en otro navegador: la cuenta ya existe, solo falta entrar
        setModoCuenta("entrar");
        setPaso("cuenta");
        setInfo("Tu correo quedó confirmado. Entra con tu correo y contraseña.");
      } else if (pidioEntrar) {
        setModoCuenta("entrar");
        setPaso("cuenta");
      }
      setCargando(false);
    })();
    const quitar = repo.alCambiarSesion((s) => setSesion(s));
    return () => {
      vivo = false;
      quitar();
    };
    // crear() es estable para este efecto inicial
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  // disponibilidad del link (con pausa mientras escribe)
  useEffect(() => {
    if (!slug || errorSlug) return;
    let vivo = true;
    const t = setTimeout(async () => {
      setDisponible("revisando");
      const ok = await repo.slugDisponible(slug).catch(() => true);
      if (vivo) setDisponible(ok ? "si" : "no");
    }, 400);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [slug, errorSlug, repo]);

  function cambiarTitulo(v: string) {
    setTitulo(v);
    if (!slugEditado) {
      setSlug(aSlug(v));
      setDisponible(null);
    }
  }

  function continuar(e: React.FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || errorSlug || disponible === "no") return;
    const p = { titulo: titulo.trim(), slug };
    if (sesion) {
      void crear(p);
    } else {
      localStorage.setItem(CLAVE_PENDIENTE, JSON.stringify(p));
      setPaso("cuenta");
    }
  }

  async function enviarCuenta(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    setErrorCrudo(null);
    setInfo(null);
    try {
      if (modoCuenta === "registro") {
        if (clave.length < 8) throw new Error("Password should be at least 8 characters");
        const { confirmar } = await repo.registrar(correo.trim(), clave, volverA);
        if (confirmar) {
          setPaso("confirmar");
          return;
        }
      } else {
        await repo.entrarConCorreo(correo.trim(), clave);
      }
      const p = leerPendiente();
      const lista = await repo.misArboles().catch(() => []);
      setMios(lista);
      if (p && lista.length < MAX_ARBOLES_POR_CUENTA) await crear(p);
      else setPaso("nombre");
    } catch (err) {
      setError(textoDeError(err));
      setErrorCrudo(err);
    } finally {
      setEnviando(false);
    }
  }

  async function reenviar() {
    setEnviando(true);
    try {
      await repo.reenviarConfirmacion(correo.trim(), volverA);
      setError(null);
      setErrorCrudo(null);
      setInfo("Te reenviamos el correo de confirmación. Revisa también la carpeta de spam.");
    } catch (err) {
      setError(textoDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const sinConfirmar = /email_not_confirmed|not confirmed/i.test(
    errorCrudo && typeof errorCrudo === "object" ? `${(errorCrudo as { code?: string }).code ?? ""} ${(errorCrudo as { message?: string }).message ?? ""}` : "",
  );

  const lleno = sesion && mios.length >= MAX_ARBOLES_POR_CUENTA;
  const host = typeof window !== "undefined" ? window.location.host : "";

  return (
    <main className="fondo-noche min-h-dvh text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4 md:p-6">
        <Link href="/" className="font-display text-xl text-amber-100">
          🎄 Árbol de Mensajes
        </Link>
        {sesion && (
          <button
            type="button"
            className="text-sm text-slate-400 hover:text-slate-200"
            onClick={async () => {
              await repo.salir();
              setMios([]);
            }}
          >
            Cerrar sesión
          </button>
        )}
      </header>

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 md:grid-cols-2 md:px-6 md:pt-6">
        <section className="order-2 hidden md:order-1 md:block">
          <h1 className="font-display text-5xl leading-tight text-amber-50">Tu árbol, lleno de buenos deseos</h1>
          <p className="mt-4 max-w-md text-lg text-slate-300">
            Crea tu árbol en un minuto, compártelo y mira cómo crece con cada mensaje.
          </p>
          <div className="relative mt-6 aspect-square max-w-md">
            <Image src="/landing/hero.webp" alt="" fill sizes="(min-width: 768px) 28rem, 0px" className="object-contain" priority />
          </div>
        </section>

        <section className="order-1 md:order-2">
          <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-slate-950/60 p-6 shadow-2xl backdrop-blur-md md:p-8">
            {cargando ? (
              <p className="py-10 text-center text-slate-400">Cargando…</p>
            ) : paso === "creando" ? (
              <div className="py-10 text-center">
                <p className="text-4xl motion-safe:animate-bounce" aria-hidden>
                  🎄
                </p>
                <p className="mt-3 text-slate-300">Plantando tu árbol…</p>
              </div>
            ) : paso === "confirmar" ? (
              <div className="py-4 text-center">
                <p className="text-4xl" aria-hidden>
                  📬
                </p>
                <h2 className="mt-3 font-display text-2xl text-amber-100">Revisa tu correo</h2>
                <p className="mt-2 text-sm text-slate-300">
                  Te enviamos un enlace a <strong className="text-slate-100">{correo}</strong>. Ábrelo en este mismo
                  navegador y tu árbol se creará automáticamente.
                </p>
                <button type="button" className="mt-5 text-sm text-slate-400 underline" onClick={() => setPaso("cuenta")}>
                  Usar otro correo
                </button>
              </div>
            ) : paso === "cuenta" ? (
              <form onSubmit={enviarCuenta} className="flex flex-col gap-3">
                <button type="button" className="self-start text-sm text-slate-400" onClick={() => setPaso("nombre")}>
                  ← {titulo ? titulo : "Crear un árbol nuevo"}
                </button>
                <h2 className="font-display text-2xl text-amber-100">
                  {modoCuenta === "registro" ? "Crea tu cuenta" : "Entra a tu cuenta"}
                </h2>
                <p className="text-sm text-slate-400">Con ella administras tu árbol y sus mensajes.</p>
                {repo.modo === "supabase" && (
                  <>
                    <button type="button" className="boton-claro" onClick={() => repo.entrarConGoogle(volverA).catch((e) => setError(textoDeError(e)))}>
                      Continuar con Google
                    </button>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="h-px flex-1 bg-white/10" /> o con tu correo <span className="h-px flex-1 bg-white/10" />
                    </div>
                  </>
                )}
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Correo
                  <input type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} className="campo" />
                </label>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Contraseña
                  <input
                    type="password"
                    required
                    minLength={modoCuenta === "registro" ? 8 : undefined}
                    autoComplete={modoCuenta === "registro" ? "new-password" : "current-password"}
                    value={clave}
                    onChange={(e) => setClave(e.target.value)}
                    className="campo"
                  />
                  {modoCuenta === "registro" && <span className="text-xs text-slate-500">Mínimo 8 caracteres.</span>}
                </label>
                {info && <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{info}</p>}
                {error && (
                  <p role="alert" className="text-sm text-red-300">
                    {error}
                  </p>
                )}
                {sinConfirmar && (
                  <button type="button" disabled={enviando} onClick={reenviar} className="self-start text-sm text-amber-200 underline">
                    Reenviar correo de confirmación
                  </button>
                )}
                <button type="submit" disabled={enviando} className="boton-dorado mt-1">
                  {enviando
                    ? "Un momento…"
                    : modoCuenta === "registro"
                      ? "Crear cuenta y mi árbol"
                      : leerPendiente()
                        ? "Entrar y crear mi árbol"
                        : "Entrar"}
                </button>
                {modoCuenta === "entrar" && (
                  <Link
                    href={correo ? `/recuperar?correo=${encodeURIComponent(correo.trim())}` : "/recuperar"}
                    className="text-center text-sm text-slate-400 underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </Link>
                )}
                <button
                  type="button"
                  className="text-sm text-slate-400"
                  onClick={() => {
                    setModoCuenta(modoCuenta === "registro" ? "entrar" : "registro");
                    setError(null);
                    setErrorCrudo(null);
                    setInfo(null);
                  }}
                >
                  {modoCuenta === "registro" ? "¿Ya tienes cuenta? Entra" : "¿No tienes cuenta? Regístrate"}
                </button>
              </form>
            ) : (
              <>
                {mios.length > 0 && (
                  <div className="mb-6">
                    <h2 className="text-sm font-medium text-slate-400">Tus árboles</h2>
                    <ul className="mt-2 flex flex-col gap-2">
                      {mios.map((a) => (
                        <li key={a.id}>
                          <Link
                            href={`/a/${a.slug}`}
                            className="flex items-center justify-between rounded-2xl border border-white/10 px-4 py-3 hover:bg-white/5"
                          >
                            <span className="truncate">{a.titulo}</span>
                            <span className="text-sm text-amber-200">Abrir →</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {lleno ? (
                  <p className="text-sm text-slate-400">Llegaste al máximo de {MAX_ARBOLES_POR_CUENTA} árboles por cuenta.</p>
                ) : (
                  <form onSubmit={continuar} className="flex flex-col gap-4">
                    <div>
                      <h2 className="font-display text-2xl text-amber-100">{mios.length ? "Crea otro árbol" : "Crea tu árbol"}</h2>
                      <p className="mt-1 text-sm text-slate-400">Gratis. Puedes mejorarlo cuando quieras.</p>
                    </div>
                    <label className="flex flex-col gap-1 text-sm text-slate-300">
                      Nombre del árbol
                      <input
                        required
                        maxLength={80}
                        placeholder="El árbol de la familia Pérez"
                        value={titulo}
                        onChange={(e) => cambiarTitulo(e.target.value)}
                        className="campo"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-sm text-slate-300">
                      Tu link
                      <div className="flex items-center rounded-2xl border border-white/15 bg-white/[0.05] focus-within:border-amber-300">
                        <span className="shrink-0 pl-4 text-slate-500">{host}/a/</span>
                        <input
                          required
                          maxLength={40}
                          value={slug}
                          onChange={(e) => {
                            setSlugEditado(true);
                            setSlug(aSlug(e.target.value) || e.target.value.toLowerCase());
                            setDisponible(null);
                          }}
                          className="w-full min-w-0 bg-transparent py-3 pr-4 text-base text-slate-100 focus:outline-none"
                          aria-describedby="estado-link"
                        />
                      </div>
                      <span id="estado-link" className="min-h-5 text-xs">
                        {errorSlug ? (
                          <span className="text-red-300">{errorSlug}</span>
                        ) : disponible === "revisando" ? (
                          <span className="text-slate-500">Revisando…</span>
                        ) : disponible === "si" ? (
                          <span className="text-emerald-300">✓ Disponible</span>
                        ) : disponible === "no" ? (
                          <span className="text-red-300">Ese link ya está en uso. Prueba otro.</span>
                        ) : null}
                      </span>
                    </label>
                    {error && (
                      <p role="alert" className="text-sm text-red-300">
                        {error}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={!titulo.trim() || !!errorSlug || disponible === "no" || disponible === "revisando"}
                      className="boton-dorado"
                    >
                      {sesion ? "Crear mi árbol" : "Continuar"}
                    </button>
                    {!sesion && (
                      <p className="text-center text-sm text-slate-400">
                        ¿Ya tienes un árbol?{" "}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => {
                            localStorage.removeItem(CLAVE_PENDIENTE);
                            setModoCuenta("entrar");
                            setPaso("cuenta");
                          }}
                        >
                          Entra
                        </button>
                      </p>
                    )}
                  </form>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
