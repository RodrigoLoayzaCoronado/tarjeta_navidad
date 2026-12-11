"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { obtenerRepo } from "@/lib/repo";

/**
 * Boton de la portada: "Entrar" o "Mis arboles" segun la sesion.
 * Ademas, si Supabase devolvio al usuario a la portada (enlace de confirmacion, Google o un
 * error) en vez de a /crear, termina el proceso alli: ahi se crea el arbol pendiente.
 */
export function BotonSesion() {
  const router = useRouter();
  const [conSesion, setConSesion] = useState<boolean | null>(null);

  useEffect(() => {
    let vivo = true;
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    const vieneDeAuth =
      url.searchParams.has("code") ||
      url.searchParams.has("error_description") ||
      hash.has("error_description") ||
      hash.has("access_token");
    const repo = obtenerRepo();
    // sesion() espera a que Supabase canjee el ?code= si lo hay
    repo
      .sesion()
      .then((s) => {
        if (!vivo) return;
        setConSesion(!!s);
        if (vieneDeAuth) {
          // el codigo ya se canjeo aqui: a /crear solo se pasan los errores
          const errores = new URLSearchParams();
          for (const k of ["error", "error_code", "error_description"]) {
            const v = url.searchParams.get(k) ?? hash.get(k);
            if (v) errores.set(k, v);
          }
          const q = errores.toString();
          router.replace(q ? `/crear?${q}` : "/crear");
        }
      })
      .catch(() => vivo && setConSesion(false));
    return () => {
      vivo = false;
    };
  }, [router]);

  return (
    <Link href={conSesion ? "/crear" : "/crear?modo=entrar"} className="boton-cristal">
      {conSesion ? "Mis árboles" : "Entrar"}
    </Link>
  );
}
