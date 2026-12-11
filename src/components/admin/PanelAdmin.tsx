"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { textoDeError } from "@/lib/errores";
import { obtenerRepo, type Repo } from "@/lib/repo";
import type { Sesion } from "@/lib/tipos";
import { BotonGoogle } from "@/components/ui/BotonGoogle";
import { ContextoAdmin, ErrorTexto } from "./comun";
import { SeccionResumen } from "./SeccionResumen";
import { SeccionPedidos } from "./SeccionPedidos";
import { SeccionArboles } from "./SeccionArboles";
import { SeccionPlanes } from "./SeccionPlanes";
import { SeccionAjustes, SeccionAdmins, SeccionActividad } from "./SeccionesVarias";

type Seccion = "resumen" | "pedidos" | "arboles" | "planes" | "pagos" | "admins" | "actividad";

const MENU: [Seccion, string, string][] = [
  ["resumen", "📊", "Resumen"],
  ["pedidos", "🧾", "Pedidos y ventas"],
  ["arboles", "🎄", "Árboles y cuentas"],
  ["planes", "⭐", "Planes y precios"],
  ["pagos", "💳", "Datos de pago"],
  ["admins", "🛡️", "Administradores"],
  ["actividad", "🕑", "Actividad"],
];

export default function PanelAdmin() {
  const repo = useMemo<Repo>(() => obtenerRepo(), []);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [acceso, setAcceso] = useState<"cargando" | "sin-sesion" | "denegado" | "ok">("cargando");
  const [seccion, setSeccion] = useState<Seccion>("resumen");
  const [aviso, setAviso] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const mostrarAviso = useCallback((t: string) => {
    setAviso(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAviso(null), 3000);
  }, []);

  const revisar = useCallback(async () => {
    const s = await repo.sesion();
    setSesion(s);
    if (!s) return setAcceso("sin-sesion");
    setAcceso((await repo.admin.esSuperadmin()) ? "ok" : "denegado");
  }, [repo]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const s = await repo.sesion();
      if (!vivo) return;
      setSesion(s);
      if (!s) return setAcceso("sin-sesion");
      const ok = await repo.admin.esSuperadmin();
      if (vivo) setAcceso(ok ? "ok" : "denegado");
    })();
    const quitar = repo.alCambiarSesion(() => void revisar());
    // la URL puede traer ?code= de Google: se limpia
    if (window.location.search.includes("code=")) window.history.replaceState(null, "", "/admin");
    return () => {
      vivo = false;
      quitar();
    };
  }, [repo, revisar]);

  const contexto = useMemo(() => ({ repo, aviso: mostrarAviso }), [repo, mostrarAviso]);

  if (acceso !== "ok") {
    return (
      <main className="fondo-noche flex min-h-dvh items-center justify-center p-4 text-slate-100">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-950/70 p-6 shadow-2xl backdrop-blur-md">
          <p className="text-3xl" aria-hidden>
            🛡️
          </p>
          <h1 className="mt-2 font-display text-2xl text-amber-100">Superadmin</h1>
          {acceso === "cargando" && <p className="mt-4 text-sm text-slate-400">Verificando acceso…</p>}
          {acceso === "sin-sesion" && <Acceso repo={repo} onListo={revisar} />}
          {acceso === "denegado" && (
            <>
              <p className="mt-3 text-sm text-slate-300">
                La cuenta <strong className="text-slate-100">{sesion?.email ?? sesion?.nombre}</strong> no tiene acceso a este panel.
              </p>
              <button
                type="button"
                className="boton-cristal mt-5 w-full justify-center py-3"
                onClick={async () => {
                  await repo.salir();
                  setAcceso("sin-sesion");
                }}
              >
                Entrar con otra cuenta
              </button>
            </>
          )}
          <Link href="/" className="mt-5 block text-center text-sm text-slate-400 underline">
            Volver al sitio
          </Link>
        </div>
      </main>
    );
  }

  return (
    <ContextoAdmin.Provider value={contexto}>
      <main className="min-h-dvh bg-[#060d20] text-slate-100">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/10 bg-[#060d20]/90 px-4 py-3 backdrop-blur-md md:px-6">
          <Link href="/" className="font-display text-lg text-amber-100">
            🎄<span className="hidden sm:inline"> Árbol de Mensajes</span>
          </Link>
          <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-slate-950">SUPERADMIN</span>
          {repo.modo === "demo" && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">demo</span>}
          <span className="ml-auto hidden truncate text-sm text-slate-400 sm:block">{sesion?.email ?? sesion?.nombre}</span>
          <button
            type="button"
            className="text-sm text-slate-400 hover:text-red-300"
            onClick={async () => {
              await repo.salir();
              setAcceso("sin-sesion");
            }}
          >
            Salir
          </button>
        </header>

        <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
          <nav
            aria-label="Secciones"
            className="flex gap-1 overflow-x-auto border-b border-white/10 p-2 md:sticky md:top-[57px] md:h-[calc(100dvh-57px)] md:w-60 md:shrink-0 md:flex-col md:border-r md:border-b-0 md:p-4"
          >
            {MENU.map(([id, icono, texto]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSeccion(id)}
                aria-current={seccion === id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                  seccion === id ? "bg-amber-300 font-semibold text-slate-950" : "text-slate-300 hover:bg-white/[0.06]"
                }`}
              >
                <span aria-hidden>{icono}</span>
                {texto}
              </button>
            ))}
          </nav>

          <section className="min-w-0 flex-1 p-4 md:p-8">
            {seccion === "resumen" && <SeccionResumen irA={(s) => setSeccion(s)} />}
            {seccion === "pedidos" && <SeccionPedidos />}
            {seccion === "arboles" && <SeccionArboles />}
            {seccion === "planes" && <SeccionPlanes />}
            {seccion === "pagos" && <SeccionAjustes />}
            {seccion === "admins" && <SeccionAdmins miId={sesion?.userId ?? ""} />}
            {seccion === "actividad" && <SeccionActividad />}
          </section>
        </div>

        {aviso && (
          <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-500 px-5 py-2 text-sm font-medium text-slate-950 shadow-xl">
            {aviso}
          </div>
        )}
      </main>
    </ContextoAdmin.Provider>
  );
}

/** Entrar con Google o correo, volviendo a /admin. */
function Acceso({ repo, onListo }: { repo: Repo; onListo: () => void }) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const volverA = typeof window !== "undefined" ? `${window.location.origin}/admin` : "/admin";

  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setEnviando(true);
        setError(null);
        try {
          await repo.entrarConCorreo(correo.trim(), clave);
          onListo();
        } catch (err) {
          setError(textoDeError(err));
        } finally {
          setEnviando(false);
        }
      }}
    >
      <p className="text-sm text-slate-400">Entra con tu cuenta de administrador.</p>
      {repo.modo === "supabase" && (
        <BotonGoogle onClick={() => repo.entrarConGoogle(volverA).catch((e) => setError(textoDeError(e)))} />
      )}
      <input type="email" required placeholder="Correo" autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} className="campo" />
      <input type="password" required placeholder="Contraseña" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} className="campo" />
      <ErrorTexto error={error} />
      <button type="submit" disabled={enviando} className="boton-dorado">
        {enviando ? "Un momento…" : "Entrar"}
      </button>
      {repo.modo === "demo" && <p className="text-center text-xs text-slate-500">Demo: cualquier correo y contraseña.</p>}
    </form>
  );
}
