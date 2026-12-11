"use client";

import { useState } from "react";
import { textoDeError } from "@/lib/errores";
import type { Repo } from "@/lib/repo";
import type { Sesion } from "@/lib/tipos";
import { Hoja } from "./Hoja";

/** Acceso del dueno del arbol: correo y contrasena, o Google. */
export function ModalEntrar({
  abierta,
  onCerrar,
  repo,
  onEntrado,
}: {
  abierta: boolean;
  onCerrar: () => void;
  repo: Repo;
  onEntrado: (s: Sesion | null) => void;
}) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const s = await repo.entrarConCorreo(correo.trim(), clave);
      setClave("");
      onEntrado(s);
    } catch (err) {
      setError(textoDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Entrar a tu árbol" ancho="max-w-md">
      <form onSubmit={entrar} className="flex flex-col gap-3">
        <p className="text-sm text-slate-300">Acceso para el dueño del árbol: revisa y gestiona los mensajes.</p>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Correo
          <input
            type="email"
            required
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className="campo"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Contraseña
          <input
            type="password"
            required
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="campo"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        <button type="submit" disabled={enviando} className="boton-dorado mt-1">
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        {repo.modo === "supabase" && (
          <a
            href={correo ? `/recuperar?correo=${encodeURIComponent(correo.trim())}` : "/recuperar"}
            className="text-center text-sm text-slate-400 underline"
          >
            ¿Olvidaste tu contraseña?
          </a>
        )}
        {repo.modo === "supabase" && (
          <>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-white/10" /> o <span className="h-px flex-1 bg-white/10" />
            </div>
            <button type="button" onClick={() => repo.entrarConGoogle()} className="boton-claro">
              Continuar con Google
            </button>
          </>
        )}
        {repo.modo === "demo" && (
          <p className="text-xs text-slate-500">Modo demo: cualquier correo y contraseña entran como dueño.</p>
        )}
      </form>
    </Hoja>
  );
}
