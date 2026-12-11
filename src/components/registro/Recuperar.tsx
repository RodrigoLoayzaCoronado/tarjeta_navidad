"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { obtenerRepo, type Repo } from "@/lib/repo";

type Paso = "cargando" | "pedir" | "enviado" | "nueva" | "listo";

/** Recuperar contrasena: pide el enlace por correo y, al volver con el enlace, fija una nueva. */
export default function Recuperar() {
  const repo = useMemo<Repo>(() => obtenerRepo(), []);
  const [paso, setPaso] = useState<Paso>("cargando");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [clave2, setClave2] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      const traiaCodigo = url.searchParams.has("code");
      const codigoError = url.searchParams.get("error_code") ?? hash.get("error_code");
      const descError = url.searchParams.get("error_description") ?? hash.get("error_description");
      const correoUrl = url.searchParams.get("correo") ?? "";
      // getSession espera a que Supabase canjee el ?code= del enlace
      const s = await repo.sesion();
      if (!vivo) return;
      if (traiaCodigo || codigoError || descError || correoUrl) window.history.replaceState(null, "", url.pathname);
      setCorreo(correoUrl);
      if (s && traiaCodigo) {
        setPaso("nueva");
      } else {
        if (codigoError || descError) setError(textoDeError({ code: codigoError ?? "", message: descError ?? "" }));
        else if (traiaCodigo) setError(textoDeError({ code: "bad_code_verifier", message: "" }));
        setPaso("pedir");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [repo]);

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await repo.recuperarClave(correo.trim(), `${window.location.origin}/recuperar`);
      setPaso("enviado");
    } catch (err) {
      setError(textoDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (clave.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (clave !== clave2) return setError("Las contraseñas no coinciden.");
    setEnviando(true);
    try {
      await repo.cambiarClave(clave);
      setPaso("listo");
    } catch (err) {
      setError(textoDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const errorUi = error && (
    <p role="alert" className="text-sm text-red-300">
      {error}
    </p>
  );

  return (
    <main className="fondo-noche min-h-dvh text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4 md:p-6">
        <Link href="/" className="font-display text-xl text-amber-100">
          🎄 Árbol de Mensajes
        </Link>
      </header>
      <div className="mx-auto w-full max-w-md px-4 pb-16 pt-6">
        <div className="rounded-3xl border border-white/10 bg-slate-950/60 p-6 shadow-2xl backdrop-blur-md md:p-8">
          {paso === "cargando" && <p className="py-8 text-center text-slate-400">Cargando…</p>}

          {paso === "pedir" && (
            <form onSubmit={pedir} className="flex flex-col gap-3">
              <h1 className="font-display text-2xl text-amber-100">Recupera tu contraseña</h1>
              <p className="text-sm text-slate-400">Te enviaremos un enlace para crear una contraseña nueva.</p>
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                Correo
                <input type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} className="campo" />
              </label>
              {errorUi}
              <button type="submit" disabled={enviando} className="boton-dorado mt-1">
                {enviando ? "Enviando…" : "Enviar enlace"}
              </button>
              <Link href="/crear?modo=entrar" className="text-center text-sm text-slate-400 underline">
                Volver a entrar
              </Link>
            </form>
          )}

          {paso === "enviado" && (
            <div className="py-4 text-center">
              <p className="text-4xl" aria-hidden>
                📬
              </p>
              <h1 className="mt-3 font-display text-2xl text-amber-100">Revisa tu correo</h1>
              <p className="mt-2 text-sm text-slate-300">
                Si existe una cuenta con <strong className="text-slate-100">{correo}</strong>, te llegará un enlace. Ábrelo en
                este mismo navegador. Revisa también la carpeta de spam.
              </p>
            </div>
          )}

          {paso === "nueva" && (
            <form onSubmit={guardar} className="flex flex-col gap-3">
              <h1 className="font-display text-2xl text-amber-100">Crea tu contraseña nueva</h1>
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                Contraseña nueva
                <input type="password" required minLength={8} autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} className="campo" />
              </label>
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                Repite la contraseña
                <input type="password" required minLength={8} autoComplete="new-password" value={clave2} onChange={(e) => setClave2(e.target.value)} className="campo" />
              </label>
              {errorUi}
              <button type="submit" disabled={enviando} className="boton-dorado mt-1">
                {enviando ? "Guardando…" : "Guardar contraseña"}
              </button>
            </form>
          )}

          {paso === "listo" && (
            <div className="py-4 text-center">
              <p className="text-4xl" aria-hidden>
                ✅
              </p>
              <h1 className="mt-3 font-display text-2xl text-amber-100">Contraseña actualizada</h1>
              <p className="mt-2 text-sm text-slate-300">Ya tienes la sesión iniciada.</p>
              <Link href="/crear" className="boton-dorado mt-5">
                Ir a mis árboles
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
