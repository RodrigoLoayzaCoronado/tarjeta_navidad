"use client";

import { BotonCompartir } from "@/components/ui/BotonCompartir";
import { ModalRegalar, TarjetaRegalo } from "@/components/ui/Regalar";
import type { Pestana } from "@/components/ui/PanelDueno";
import { BotonCrearFlotante } from "@/components/ui/BotonCrearFlotante";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MENSAJES_ARBOL_COMPLETO } from "@/lib/catalogo";
import { infoNivel } from "@/lib/niveles";
import { type EventoMensaje, obtenerRepo, type Repo } from "@/lib/repo";
import type { Arbol, Mensaje, Regalo, Sesion } from "@/lib/tipos";
import { escalaCrecimiento } from "./escena/modeloArbol";
import { Avatar } from "./ui/Avatar";
import { ModalEntrar } from "./ui/ModalEntrar";
import { CLAVE_BORRADOR, ModalMensaje } from "./ui/ModalMensaje";
import { PanelDueno } from "./ui/PanelDueno";

const Escena = dynamic(() => import("./escena/Escena"), { ssr: false });

function aplicarEvento(lista: Mensaje[], e: EventoMensaje): Mensaje[] {
  if (e.tipo === "borrado") return lista.filter((m) => m.id !== e.id);
  const resto = lista.filter((m) => m.id !== e.mensaje.id);
  return [...resto, e.mensaje].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
}

export default function ArbolApp({ slug }: { slug: string }) {
  const repo = useMemo<Repo>(() => obtenerRepo(), []);
  const [arbol, setArbol] = useState<Arbol | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargado3d, setCargado3d] = useState(false);
  const [activo, setActivo] = useState<string | null>(null);
  const [fijado, setFijado] = useState(false);
  const [modal, setModal] = useState(false);
  const [panel, setPanel] = useState(false);
  const [entrar, setEntrar] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [bienvenida, setBienvenida] = useState(false);
  const [subida, setSubida] = useState(false);
  const [menuCuenta, setMenuCuenta] = useState(false);
  const [regalos, setRegalos] = useState<Regalo[]>([]);
  const [regaloAbierto, setRegaloAbierto] = useState<string | null>(null);
  const [regalar, setRegalar] = useState(false);
  const [pestanaPanel, setPestanaPanel] = useState<Pestana>("mensajes");

  // celebracion de subida de nivel (3 s)
  const temporizadorSubida = useRef<ReturnType<typeof setTimeout> | null>(null);
  const celebrar = useCallback(() => {
    setSubida(true);
    if (temporizadorSubida.current) clearTimeout(temporizadorSubida.current);
    temporizadorSubida.current = setTimeout(() => setSubida(false), 3000);
  }, []);

  // datos iniciales, sesion y tiempo real
  useEffect(() => {
    const r = repo;
    let quitar = () => {};
    let vivo = true;
    (async () => {
      try {
        const [a, s] = await Promise.all([r.cargarArbol(slug), r.sesion()]);
        if (!vivo) return;
        if (!a) {
          setNoExiste(true);
          return;
        }
        setArbol(a);
        // recien creado desde /crear: invita al dueno a compartir
        const url = new URL(window.location.href);
        if (url.searchParams.has("nuevo")) {
          setBienvenida(true);
          url.searchParams.delete("nuevo");
          window.history.replaceState(null, "", url.pathname + url.search);
        }
        setSesion(s);
        quitar = r.suscribir(a.id, (e) => {
          setMensajes((l) => aplicarEvento(l, e));
          // un mensaje que pasa a estar publicado sube un nivel
          if ((e.tipo === "nuevo" || e.tipo === "cambio") && e.mensaje.estado === "aprobado" && e.mensaje.slot >= 0) {
            celebrar();
          }
        });
        if (sessionStorage.getItem(CLAVE_BORRADOR)) setModal(true);
      } catch (e) {
        console.error(e);
        setError("No pudimos cargar el árbol. Recarga la página en un momento.");
      }
    })();
    const sinSesion = r.alCambiarSesion(setSesion);
    return () => {
      vivo = false;
      quitar();
      sinSesion();
    };
  }, [slug, repo, celebrar]);

  // la lista depende de la sesion: el dueno tambien ve pendientes y ocultos
  useEffect(() => {
    if (!repo || !arbol) return;
    repo.listarMensajes(arbol.id).then(setMensajes).catch(console.error);
  }, [repo, arbol, sesion]);

  // regalos bajo el arbol (se vuelven a leer cuando el dueno registra uno)
  const [versionRegalos, setVersionRegalos] = useState(0);
  const arbolId = arbol?.id;
  useEffect(() => {
    if (!arbolId) return;
    let vivo = true;
    repo
      .regalosDe(arbolId)
      .then((r) => vivo && setRegalos(r))
      .catch(console.error);
    return () => {
      vivo = false;
    };
  }, [repo, arbolId, versionRegalos]);
  const onRegalosCambiados = useCallback(() => setVersionRegalos((v) => v + 1), []);

  const esDueno = !!(sesion && arbol?.ownerId && sesion.userId === arbol.ownerId);
  const maxRegalos = arbol?.infoPlan.maxRegalos ?? null;
  const regalosVisibles = useMemo(() => (maxRegalos == null ? regalos : regalos.slice(0, maxRegalos)), [regalos, maxRegalos]);
  const regaloElegido = regalosVisibles.find((r) => r.id === regaloAbierto) ?? null;
  const abrirPanel = (p: Pestana) => {
    setPestanaPanel(p);
    setPanel(true);
  };
  // todos pueden tocar un regalo libre; el dueno que aun no lo configuro va a su panel
  const configurado = !!arbol?.regalosActivos;
  const onRegalar = useCallback(() => {
    if (esDueno && !configurado) {
      setPestanaPanel("regalos");
      setPanel(true);
    } else setRegalar(true);
  }, [esDueno, configurado]);
  const cuposRegalos = maxRegalos ?? Math.max(25, regalos.length);
  const onTocarRegalo = useCallback((id: string) => setRegaloAbierto(id), []);
  const visibles = useMemo(() => mensajes.filter((m) => m.estado === "aprobado" && m.slot >= 0), [mensajes]);
  const pendientes = mensajes.filter((m) => m.estado === "pendiente").length;
  const escala = escalaCrecimiento(visibles.length, MENSAJES_ARBOL_COMPLETO);
  const nivel = infoNivel(visibles.length);

  const onActivar = useCallback(
    (id: string | null, fijar = false) => {
      if (fijar) {
        setActivo(id);
        setFijado(id !== null);
      } else if (!fijado) {
        setActivo(id);
      }
    },
    [fijado],
  );

  const mostrarAviso = (t: string) => {
    setAviso(t);
    setTimeout(() => setAviso(null), 3500);
  };

  const compartir = async () => {
    const url = window.location.origin + window.location.pathname;
    const datos = {
      title: arbol?.titulo ?? "Árbol de mensajes",
      text: "Cuelga tu mensaje navideño en nuestro árbol 🎄",
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(datos);
        return;
      } catch {
        /* cancelado: se copia el enlace */
      }
    }
    await navigator.clipboard.writeText(url);
    mostrarAviso("Enlace copiado. ¡Compártelo en tus redes!");
  };

  const onListo = useCallback(() => setCargado3d(true), []);

  if (noExiste) {
    return (
      <main className="fondo-noche flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center text-slate-100">
        <span className="text-5xl" aria-hidden>
          🎄
        </span>
        <h1 className="font-display text-3xl text-amber-100">Este árbol no existe</h1>
        <p className="max-w-sm text-slate-300">Revisa el link. O crea el tuyo en un minuto y compártelo con quien quieras.</p>
        <Link href="/crear" className="boton-dorado">
          Crea tu árbol gratis
        </Link>
        <Link href="/" className="text-sm text-slate-400 underline">
          Conoce cómo funciona
        </Link>
      </main>
    );
  }

  return (
    <main className="fondo-noche relative h-dvh w-full overflow-hidden text-slate-100">
      <div className="absolute inset-0">
        <Escena
          mensajes={visibles}
          escala={escala}
          activoId={activo}
          fijado={fijado}
          onActivar={onActivar}
          onListo={onListo}
          pausado={modal || panel || entrar || regalar || !!regaloElegido}
          regalos={regalosVisibles}
          regaloActivoId={regaloAbierto}
          onTocarRegalo={onTocarRegalo}
          onRegalar={onRegalar}
          cuposRegalos={cuposRegalos}
        />
      </div>

      {!cargado3d && !error && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
          <span className="text-4xl motion-safe:animate-pulse" aria-hidden>
            🎄
          </span>
          <p className="text-sm text-slate-300">Encendiendo las luces…</p>
        </div>
      )}

      {/* barra superior */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 md:p-6">
        <div className="pointer-events-auto min-w-0">
          <h1 className="font-display text-2xl leading-tight text-amber-100 drop-shadow md:text-4xl">
            {arbol?.titulo ?? " "}
          </h1>
          <p className="mt-2 inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200/30 bg-slate-950/40 px-3 py-1 text-sm text-amber-100 backdrop-blur-sm">
            <span aria-hidden>{nivel.emoji}</span>
            <span className="font-semibold">Nivel {nivel.nivel}</span>
            <span className="hidden truncate text-amber-100/70 sm:inline">· {nivel.titulo}</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-300 md:text-sm">
            {visibles.length === 1 ? "1 mensaje colgado" : `${visibles.length} mensajes colgados`}
            {nivel.siguienteTitulo && (
              <span className="hidden text-slate-400 sm:inline">
                {" "}
                · {nivel.siguienteTitulo.titulo} en el nivel {nivel.siguienteTitulo.nivel}
              </span>
            )}
          </p>
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <BotonCompartir
            titulo={arbol?.titulo ?? "Árbol de mensajes"}
            texto={esDueno ? "Cuelga tu mensaje navideño en mi árbol 🎄" : "Mira este árbol navideño y cuelga tu mensaje 🎄"}
            onAviso={mostrarAviso}
          />
          {esDueno ? (
            <button type="button" onClick={() => abrirPanel("mensajes")} className="boton-cristal relative">
              <Avatar nombre={sesion!.nombre} url={sesion!.avatarUrl} tam={26} />
              <span className="hidden sm:inline">Mi panel</span>
              {pendientes > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold">
                  {pendientes}
                </span>
              )}
            </button>
          ) : sesion ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuCuenta((v) => !v)}
                className="boton-cristal"
                aria-expanded={menuCuenta}
                aria-haspopup="dialog"
                title="Tu cuenta"
              >
                <Avatar nombre={sesion.nombre} url={sesion.avatarUrl} tam={26} />
                <span className="hidden max-w-[8rem] truncate sm:inline">{sesion.nombre}</span>
              </button>
              {menuCuenta && (
                <>
                  <button
                    type="button"
                    aria-label="Cerrar menú"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setMenuCuenta(false)}
                  />
                  <div
                    role="dialog"
                    aria-label="Tu cuenta"
                    className="tarjeta-entrada absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-slate-950/95 p-4 text-sm shadow-2xl backdrop-blur-md"
                  >
                    <p className="truncate font-semibold text-slate-100">{sesion.nombre}</p>
                    {sesion.email && <p className="truncate text-xs text-slate-400">{sesion.email}</p>}
                    <p className="mt-3 text-slate-300">¿Quieres cerrar sesión?</p>
                    <p className="mt-1 text-xs text-slate-500">Podrás seguir viendo el árbol y dejar mensajes sin cuenta.</p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" className="boton-cristal flex-1 justify-center" onClick={() => setMenuCuenta(false)}>
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="flex-1 whitespace-nowrap rounded-full bg-red-500/80 px-3 py-2 font-semibold text-white hover:bg-red-500"
                        onClick={async () => {
                          setMenuCuenta(false);
                          await repo?.salir();
                          mostrarAviso("Sesión cerrada");
                        }}
                      >
                        Cerrar sesión
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button type="button" onClick={() => setEntrar(true)} className="boton-cristal">
              {repo?.modo === "demo" ? "Entrar (demo)" : "Entrar"}
            </button>
          )}
        </div>
      </header>

      {/* llamada a la accion */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] md:pb-9">
        <p className="text-center text-xs text-slate-300/80">
          <span className="hidden md:inline">Pasa el cursor sobre un decorado para leer su mensaje</span>
          <span className="md:hidden">Toca un decorado para leer su mensaje</span>
          {arbol && !esDueno && <span> · 🎁 Toca un regalo para hacerle uno</span>}
        </p>
        <button
          type="button"
          disabled={!arbol}
          onClick={() => setModal(true)}
          className="boton-dorado pointer-events-auto w-full max-w-sm text-lg shadow-[0_0_40px_rgba(251,191,36,0.35)]"
        >
          🎄 Cuelga tu mensaje
        </button>
      </div>

      {error && (
        <div className="absolute inset-x-4 top-24 mx-auto max-w-md rounded-2xl bg-red-500/20 p-4 text-center text-sm text-red-100">{error}</div>
      )}
      {subida && (
        <div
          role="status"
          className="tarjeta-entrada pointer-events-none fixed inset-x-4 top-1/3 z-[60] mx-auto max-w-xs rounded-3xl border border-amber-200/40 bg-slate-950/85 px-5 py-4 text-center shadow-[0_0_60px_rgba(251,191,36,0.35)] backdrop-blur-md"
        >
          <p className="text-3xl" aria-hidden>
            {nivel.emoji}
          </p>
          <p className="mt-1 font-display text-2xl text-amber-100">¡Nivel {nivel.nivel}!</p>
          <p className="text-sm text-slate-300">{nivel.titulo}</p>
        </div>
      )}
      {aviso && (
        <div role="status" className="absolute inset-x-4 bottom-32 mx-auto max-w-sm rounded-2xl bg-slate-900/90 px-4 py-3 text-center text-sm shadow-lg">
          {aviso}
        </div>
      )}
      {arbol && arbol.infoPlan.marca && (
        <>
          <a
            href="https://novamark.site/"
            target="_blank"
            rel="noopener"
            className="absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[11px] text-slate-300 backdrop-blur-sm hover:text-amber-100 md:bottom-2"
          >
            Designed and developed by <span className="font-semibold underline underline-offset-2">NOVAMARK</span>
          </a>
          {!esDueno && !modal && <BotonCrearFlotante />}
        </>
      )}
      {repo?.modo === "demo" && (
        <p className="absolute bottom-1 right-2 hidden text-[10px] text-slate-500 md:block">Modo demo · datos locales</p>
      )}

      {bienvenida && esDueno && (
        <div className="hoja-entrada absolute inset-x-4 top-24 mx-auto max-w-md rounded-3xl border border-amber-200/30 bg-slate-950/85 p-5 text-center shadow-2xl backdrop-blur-md md:top-28">
          <p className="font-display text-2xl text-amber-100">¡Tu árbol está listo! 🎉</p>
          <p className="mt-2 text-sm text-slate-300">Comparte el link para que empiecen a colgar sus mensajes. Tú los revisas desde “Mi panel”.</p>
          <p className="mt-3 truncate rounded-xl bg-white/5 px-3 py-2 text-sm text-amber-100">
            {typeof window !== "undefined" ? window.location.host : ""}/a/{arbol?.slug}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" className="boton-dorado" onClick={compartir}>
              Compartir mi árbol
            </button>
            <button type="button" className="boton-cristal" onClick={() => setBienvenida(false)}>
              Después
            </button>
          </div>
        </div>
      )}

      {arbol && repo && (
        <ModalEntrar
          abierta={entrar}
          onCerrar={() => setEntrar(false)}
          repo={repo}
          onEntrado={(s) => {
            setEntrar(false);
            if (s && s.userId === arbol.ownerId) {
              setPanel(true);
            } else {
              mostrarAviso("Entraste, pero esta cuenta no es la dueña de este árbol.");
            }
          }}
        />
      )}

      {arbol && repo && (
        <ModalMensaje
          abierta={modal}
          onCerrar={() => setModal(false)}
          arbol={arbol}
          repo={repo}
          sesion={sesion}
          onCompartir={compartir}
          onEnviado={(m) => {
            setMensajes((l) => aplicarEvento(l, { tipo: "nuevo", mensaje: m }));
            if (m.estado === "aprobado" && m.slot >= 0) celebrar();
          }}
        />
      )}
      {arbol && repo && esDueno && (
        <PanelDueno
          abierta={panel}
          onCerrar={() => setPanel(false)}
          arbol={arbol}
          mensajes={mensajes}
          repo={repo}
          onArbolCambiado={setArbol}
          onVerEnArbol={(id) => {
            setPanel(false);
            setActivo(id);
            setFijado(true);
          }}
          onSalir={async () => {
            setPanel(false);
            await repo.salir();
            mostrarAviso("Sesión cerrada");
          }}
          onRegalosCambiados={onRegalosCambiados}
          key={pestanaPanel}
          pestanaInicial={pestanaPanel}
        />
      )}
      {arbol && (
        <>
          <ModalRegalar abierta={regalar} onCerrar={() => setRegalar(false)} arbol={arbol} repo={repo} />
          <TarjetaRegalo
            regalo={regaloElegido}
            arbol={arbol}
            onCerrar={() => setRegaloAbierto(null)}
            onRegalar={() => {
              setRegaloAbierto(null);
              onRegalar();
            }}
          />
        </>
      )}
    </main>
  );
}
