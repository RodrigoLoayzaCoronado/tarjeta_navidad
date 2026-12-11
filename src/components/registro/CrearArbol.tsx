"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { aSlug, MAX_ARBOLES_POR_CUENTA, validarSlug } from "@/lib/planes";
import { obtenerRepo, type Repo } from "@/lib/repo";
import type { Arbol, Sesion } from "@/lib/tipos";
import { Avatar } from "@/components/ui/Avatar";
import { BotonGoogle } from "@/components/ui/BotonGoogle";

/** Arbol elegido antes de crear la cuenta: sobrevive a la confirmacion por correo y a Google. */
const CLAVE_PENDIENTE = "arbol-pendiente";
/** Si crear el arbol tarda mas que esto, se muestra un error en vez de cargar para siempre. */
const LIMITE_CREAR_MS = 25_000;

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

function conLimite<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, rechazar) => setTimeout(() => rechazar(new Error("tiempo agotado")), ms)),
  ]);
}

/**
 * nombre:    paso 1 al crear (o el panel "Mis arboles" si ya hay sesion)
 * cuenta:    paso 2 al crear: registrarse o entrar para quedarse con el arbol
 * entrar:    solo iniciar sesion (dueno que vuelve)
 * confirmar: esperando el enlace del correo
 * creando:   creando el arbol en la base
 */
type Paso = "nombre" | "cuenta" | "entrar" | "confirmar" | "creando";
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
  const host = typeof window !== "undefined" ? window.location.host : "";

  function limpiarMensajes() {
    setError(null);
    setErrorCrudo(null);
    setInfo(null);
  }

  function irA(p: Paso) {
    limpiarMensajes();
    setPaso(p);
  }

  async function crear(p: Pendiente) {
    if (creandoRef.current) return;
    creandoRef.current = true;
    setPaso("creando");
    setError(null);
    try {
      const final = await conLimite(repo.crearArbol(p.slug, p.titulo), LIMITE_CREAR_MS);
      localStorage.removeItem(CLAVE_PENDIENTE);
      router.push(`/a/${final}?nuevo=1`);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "tiempo agotado"
          ? "Tu árbol está tardando más de lo normal. Revisa tu conexión e inténtalo de nuevo."
          : textoDeError(e),
      );
      setPaso("nombre");
    } finally {
      creandoRef.current = false;
    }
  }

  // Next.js conserva esta pagina oculta al navegar (Activity): al irse, no dejarla
  // en "creando"/"confirmar" ni con el arbol recien creado escrito en el formulario.
  useLayoutEffect(() => {
    return () => {
      if (!leerPendiente()) {
        setTitulo("");
        setSlug("");
        setSlugEditado(false);
        setDisponible(null);
      }
      setPaso((p) => (p === "creando" || p === "confirmar" ? "nombre" : p));
    };
  }, []);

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
      const pendiente = leerPendiente();

      if (s) {
        const lista = await repo.misArboles().catch(() => []);
        if (!vivo) return;
        setMios(lista);
        if (pendiente && lista.length < MAX_ARBOLES_POR_CUENTA) void crear(pendiente);
        else setPaso((p) => (p === "creando" ? p : "nombre"));
      } else if (codigoError || descError) {
        setModoCuenta("entrar");
        setPaso(pendiente ? "cuenta" : "entrar");
        setError(textoDeError({ code: codigoError ?? "", message: descError ?? "" }));
      } else if (traiaCodigo) {
        // confirmo el correo en otro navegador: la cuenta ya existe, solo falta entrar
        setModoCuenta("entrar");
        setPaso(pendiente ? "cuenta" : "entrar");
        setInfo("Tu correo quedó confirmado. Entra con tu correo y contraseña.");
      } else if (pidioEntrar) {
        setPaso("entrar");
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
      setModoCuenta("registro");
      irA("cuenta");
    }
  }

  function google() {
    // desde "Ya tengo cuenta" no se crea ningun arbol al volver
    if (paso === "entrar") localStorage.removeItem(CLAVE_PENDIENTE);
    setError(null);
    repo.entrarConGoogle(volverA).catch((e) => setError(textoDeError(e)));
  }

  async function enviarCuenta(e: React.FormEvent) {
    e.preventDefault();
    const registrando = paso === "cuenta" && modoCuenta === "registro";
    setEnviando(true);
    limpiarMensajes();
    try {
      if (registrando) {
        if (clave.length < 8) throw new Error("Password should be at least 8 characters");
        const { confirmar } = await repo.registrar(correo.trim(), clave, volverA);
        if (confirmar) {
          setPaso("confirmar");
          return;
        }
      } else {
        await repo.entrarConCorreo(correo.trim(), clave);
      }
      setClave("");
      const s = await repo.sesion();
      setSesion(s);
      const lista = await repo.misArboles().catch(() => []);
      setMios(lista);
      const p = paso === "cuenta" ? leerPendiente() : null;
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

  async function salir() {
    await repo.salir();
    setSesion(null);
    setMios([]);
    irA("nombre");
  }

  const sinConfirmar = /email_not_confirmed|not confirmed/i.test(
    errorCrudo && typeof errorCrudo === "object"
      ? `${(errorCrudo as { code?: string }).code ?? ""} ${(errorCrudo as { message?: string }).message ?? ""}`
      : "",
  );
  const lleno = sesion && mios.length >= MAX_ARBOLES_POR_CUENTA;
  const mostrarPestanas = !sesion && (paso === "nombre" || paso === "entrar");

  const avisos = (
    <>
      {info && <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{info}</p>}
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
    </>
  );

  /** Google + correo/contrasena; se usa en "Ya tengo cuenta" y en el paso 2. */
  const formularioCuenta = (registro: boolean) => (
    <form onSubmit={enviarCuenta} className="flex flex-col gap-3">
      {repo.modo === "supabase" && (
        <>
          <BotonGoogle onClick={google} disabled={enviando} />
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
        <span className="flex items-center justify-between">
          Contraseña
          {!registro && (
            <Link
              href={correo ? `/recuperar?correo=${encodeURIComponent(correo.trim())}` : "/recuperar"}
              className="text-xs text-slate-400 underline hover:text-slate-200"
            >
              ¿La olvidaste?
            </Link>
          )}
        </span>
        <input
          type="password"
          required
          minLength={registro ? 8 : undefined}
          autoComplete={registro ? "new-password" : "current-password"}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="campo"
        />
        {registro && <span className="text-xs text-slate-500">Mínimo 8 caracteres.</span>}
      </label>
      {avisos}
      {sinConfirmar && (
        <button type="button" disabled={enviando} onClick={reenviar} className="self-start text-sm text-amber-200 underline">
          Reenviar correo de confirmación
        </button>
      )}
      <button type="submit" disabled={enviando} className="boton-dorado mt-1">
        {enviando
          ? "Un momento…"
          : paso === "entrar"
            ? "Entrar"
            : registro
              ? "Crear cuenta y mi árbol"
              : "Entrar y crear mi árbol"}
      </button>
      {repo.modo === "demo" && (
        <p className="text-center text-xs text-slate-500">Modo demo: cualquier correo y contraseña sirven.</p>
      )}
    </form>
  );

  function contenido() {
    if (cargando) return <p className="py-10 text-center text-slate-400">Cargando…</p>;

    if (paso === "creando") {
      return (
        <div className="py-10 text-center" role="status">
          <p className="text-4xl motion-safe:animate-bounce" aria-hidden>
            🎄
          </p>
          <p className="mt-3 text-slate-200">Plantando tu árbol…</p>
          <p className="mt-1 text-sm text-slate-500">Solo toma unos segundos.</p>
        </div>
      );
    }

    if (paso === "confirmar") {
      return (
        <div className="py-4 text-center">
          <p className="text-4xl" aria-hidden>
            📬
          </p>
          <h2 className="mt-3 font-display text-2xl text-amber-100">Revisa tu correo</h2>
          <p className="mt-2 text-sm text-slate-300">
            Te enviamos un enlace a <strong className="text-slate-100">{correo}</strong>. Ábrelo{" "}
            <strong className="text-slate-100">en este mismo navegador</strong> y tu árbol se creará solo.
          </p>
          <p className="mt-3 text-xs text-slate-500">¿No llega? Revisa la carpeta de spam o promociones.</p>
          <div className="mt-5 flex flex-col items-center gap-2 text-sm">
            <button type="button" className="text-amber-200 underline" disabled={enviando} onClick={reenviar}>
              Reenviar el correo
            </button>
            <button type="button" className="text-slate-400 underline" onClick={() => irA("cuenta")}>
              Usar otro correo
            </button>
          </div>
          {info && <p className="mt-3 text-sm text-emerald-200">{info}</p>}
        </div>
      );
    }

    if (paso === "entrar") {
      return (
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-2xl text-amber-100">Bienvenido de nuevo</h2>
            <p className="mt-1 text-sm text-slate-400">Entra para ver tus árboles y administrar sus mensajes.</p>
          </div>
          {formularioCuenta(false)}
        </div>
      );
    }

    if (paso === "cuenta") {
      const registro = modoCuenta === "registro";
      return (
        <div className="flex flex-col gap-4">
          <Pasos actual={2} />
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <span className="text-2xl" aria-hidden>
              🎄
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-100">{titulo}</p>
              <p className="truncate text-xs text-slate-400">
                {host}/a/{slug}
              </p>
            </div>
            <button type="button" className="text-xs text-amber-200 underline" onClick={() => irA("nombre")}>
              Cambiar
            </button>
          </div>
          <div>
            <h2 className="font-display text-2xl text-amber-100">{registro ? "Último paso: tu cuenta" : "Entra para crearlo"}</h2>
            <p className="mt-1 text-sm text-slate-400">
              Así solo tú podrás administrar el árbol y aprobar sus mensajes.
            </p>
          </div>
          {formularioCuenta(registro)}
          <p className="text-center text-sm text-slate-400">
            {registro ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
            <button
              type="button"
              className="text-amber-200 underline"
              onClick={() => {
                limpiarMensajes();
                setModoCuenta(registro ? "entrar" : "registro");
              }}
            >
              {registro ? "Entra con ella" : "Regístrate"}
            </button>
          </p>
        </div>
      );
    }

    // paso "nombre": con sesion es el panel "Mis arboles"; sin sesion, el paso 1
    return (
      <div className="flex flex-col gap-5">
        {sesion && (
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <Avatar nombre={sesion.nombre} url={sesion.avatarUrl} tam={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-100">{sesion.nombre}</p>
              {sesion.email && <p className="truncate text-xs text-slate-400">{sesion.email}</p>}
            </div>
            <button type="button" className="text-xs text-slate-400 underline hover:text-slate-200" onClick={salir}>
              Cerrar sesión
            </button>
          </div>
        )}

        {sesion && mios.length > 0 && (
          <div>
            <h2 className="font-display text-2xl text-amber-100">Tus árboles</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {mios.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/a/${a.slug}`}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 px-4 py-3 transition hover:border-amber-300/50 hover:bg-white/5"
                  >
                    <span aria-hidden>🎄</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-slate-100">{a.titulo}</span>
                      <span className="block truncate text-xs text-slate-500">/a/{a.slug}</span>
                    </span>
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
            {!sesion && <Pasos actual={1} />}
            <div>
              <h2 className={sesion && mios.length ? "text-lg font-semibold text-slate-100" : "font-display text-2xl text-amber-100"}>
                {sesion && mios.length ? "Crear otro árbol" : "Ponle nombre a tu árbol"}
              </h2>
              <p className="mt-1 text-sm text-slate-400">Es gratis y puedes cambiar el nombre después.</p>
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
              Link para compartir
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
            {avisos}
            <button
              type="submit"
              disabled={!titulo.trim() || !!errorSlug || disponible === "no" || disponible === "revisando"}
              className="boton-dorado"
            >
              {sesion ? "Crear mi árbol" : "Continuar →"}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <main className="fondo-noche min-h-dvh text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4 md:p-6">
        <Link href="/" className="font-display text-xl text-amber-100">
          🎄 Árbol de Mensajes
        </Link>
        <Link href="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Inicio
        </Link>
      </header>

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 md:grid-cols-2 md:px-6 md:pt-6">
        <section className="order-2 hidden md:order-1 md:block">
          <h1 className="font-display text-5xl leading-tight text-amber-50">Tu árbol, lleno de buenos deseos</h1>
          <ol className="mt-6 flex max-w-md flex-col gap-3 text-slate-300">
            <li>
              <span className="text-amber-200">1.</span> Ponle nombre y elige tu link.
            </li>
            <li>
              <span className="text-amber-200">2.</span> Crea tu cuenta con Google o tu correo.
            </li>
            <li>
              <span className="text-amber-200">3.</span> Comparte el link y mira cómo se llena de mensajes.
            </li>
          </ol>
          <div className="relative mt-6 aspect-square max-w-sm">
            <Image src="/landing/hero.webp" alt="" fill sizes="(min-width: 768px) 24rem, 0px" className="object-contain" priority />
          </div>
        </section>

        <section className="order-1 md:order-2">
          <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-slate-950/60 shadow-2xl backdrop-blur-md">
            {mostrarPestanas && !cargando && (
              <div role="tablist" className="grid grid-cols-2 border-b border-white/10 p-1.5 text-sm">
                {(
                  [
                    ["nombre", "Crear árbol nuevo"],
                    ["entrar", "Ya tengo cuenta"],
                  ] as const
                ).map(([p, texto]) => (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={paso === p}
                    onClick={() => irA(p)}
                    className={`rounded-2xl px-3 py-2.5 font-medium transition ${
                      paso === p ? "bg-white/10 text-amber-100" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            )}
            <div className="p-6 md:p-8">{contenido()}</div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Pasos({ actual }: { actual: 1 | 2 }) {
  const items = ["Tu árbol", "Tu cuenta"];
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label={`Paso ${actual} de 2`}>
      {items.map((t, i) => {
        const n = i + 1;
        const hecho = n < actual;
        const activo = n === actual;
        return (
          <li key={t} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full font-semibold ${
                activo ? "bg-amber-300 text-slate-950" : hecho ? "bg-emerald-400/80 text-slate-950" : "bg-white/10 text-slate-400"
              }`}
            >
              {hecho ? "✓" : n}
            </span>
            <span className={activo ? "text-slate-100" : "text-slate-500"}>{t}</span>
            {n < items.length && <span className="mx-1 h-px w-6 bg-white/15" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
