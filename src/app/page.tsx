import { linkWhatsApp } from "@/lib/contacto";
import { IconoWhatsApp } from "@/components/ui/IconoWhatsApp";
import Image from "next/image";
import Link from "next/link";
import { BotonSesion } from "@/components/registro/BotonSesion";
import { DECORADOS } from "@/lib/catalogo";
import { precioTexto } from "@/lib/planes";
import { planesPublicos, whatsappVentas } from "@/lib/servidor";

const PASOS = [
  { n: "1", titulo: "Crea tu árbol", texto: "Ponle nombre y elige tu link. Es gratis y toma un minuto." },
  { n: "2", titulo: "Comparte el link", texto: "Envíalo por WhatsApp, redes o correo a quienes quieras." },
  { n: "3", titulo: "Mira cómo crece", texto: "Cada persona elige un decorado y cuelga su mensaje. El árbol crece con cada uno." },
];

const PARA_QUIEN = [
  {
    emoji: "💛",
    titulo: "Los tuyos",
    texto: "Para probar y compartir con los tuyos.",
    detalle: "Tu pareja, tu mejor amiga o tu grupo más cercano: arma tu árbol en un minuto y mándales el link.",
    plan: "gratis",
  },
  {
    emoji: "🤝",
    titulo: "Compañeros y amigos",
    texto: "Para compañeros y amigos.",
    detalle: "El curso, la oficina o el grupo de siempre: un mensaje de cada uno para cerrar el año juntos.",
    plan: "plus",
  },
  {
    emoji: "👨‍👩‍👧",
    titulo: "Familias",
    texto: "Para familias y grupos de amigos.",
    detalle: "Juntos aunque estén lejos: abuelos, primos y tíos en un mismo árbol, con todos los decorados.",
    plan: "empresa",
  },
] as const;

const PREGUNTAS = [
  {
    p: "¿Quiénes dejan mensajes tienen que pagar o registrarse?",
    r: "No. Dejar un mensaje es gratis: eligen un decorado, escriben su nombre y su mensaje, y pueden subir una foto o entrar con Google.",
  },
  {
    p: "¿Puedo revisar los mensajes antes de que se publiquen?",
    r: "Sí. Desde tu panel apruebas, ocultas o eliminas cada mensaje. También puedes elegir que se publiquen al instante.",
  },
  {
    p: "¿Funciona en el celular?",
    r: "Sí. El árbol se ve y se usa en celulares, tablets y computadoras, sin instalar nada.",
  },
  {
    p: "¿Cómo funcionan los regalos bajo el árbol?",
    r: "Bajo tu árbol hay regalos que tus visitantes pueden tocar (2, 12 o 25 según tu paquete). Si activas tu WhatsApp en el panel, quien quiera hacerte un regalo te escribe y tú le pasas tu QR. Cuando confirmas el pago en tu banco, lo registras y aparece una figura bajo tu árbol con su nombre y tu agradecimiento. NOVAMARK no recibe ni gestiona ese dinero.",
  },
  {
    p: "¿Qué pasa si quiero más decorados o más mensajes?",
    r: "Puedes mejorar tu árbol a un plan de pago en cualquier momento, sin perder los mensajes que ya tienes.",
  },
];


export default async function Inicio() {
  const planes = (await planesPublicos()).filter((p) => p.visible);
  const whatsapp = await whatsappVentas();
  const todos = await planesPublicos();
  const gratis = todos.find((p) => p.id === "gratis");
  const incluidosGratis = gratis?.decorados?.length ?? DECORADOS.length;
  const deGratis = new Set(gratis?.decorados ?? DECORADOS.map((d) => d.id));
  const pagos = planes.filter((p) => p.id !== "gratis").map((p) => p.nombre);

  return (
    <main className="fondo-noche min-h-dvh overflow-x-hidden text-slate-100">
      {/* navegacion */}
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-4 md:p-6">
        <Link href="/" className="font-display text-xl text-amber-100">
          🎄 Árbol de Mensajes
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          <a href="#planes" className="hidden px-3 py-2 text-slate-300 hover:text-white sm:inline">
            Planes
          </a>
          <Link href="/a/novamark" className="hidden px-3 py-2 text-slate-300 hover:text-white sm:inline">
            Ver ejemplo
          </Link>
          <BotonSesion />
        </nav>
      </header>

      {/* portada */}
      <section className="mx-auto grid max-w-6xl items-center gap-6 px-4 pb-10 pt-4 md:grid-cols-[1.05fr_1fr] md:px-6 md:pb-20 md:pt-10">
        <div className="text-center md:text-left">
          <p className="inline-block rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1 text-xs text-amber-100">
            Navidad 2026 · Tarjeta digital en 3D
          </p>
          <h1 className="mt-4 font-display text-4xl leading-[1.1] text-amber-50 sm:text-5xl md:text-6xl">
            Un árbol de Navidad que crece con cada mensaje
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-lg text-slate-300 md:mx-0">
            Crea tu árbol, compártelo y deja que tu familia, tus amigos y tus compañeros lo llenen de decorados con sus
            mejores deseos.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center md:justify-start">
            <Link href="/crear" className="boton-dorado w-full text-lg shadow-[0_0_40px_rgba(251,191,36,0.3)] sm:w-auto">
              Crea tu árbol gratis
            </Link>
            <Link href="/a/novamark" className="boton-cristal px-5 py-3 text-base">
              Ver un árbol de ejemplo →
            </Link>
          </div>
          <p className="mt-4 text-sm text-slate-400">Sin tarjeta de crédito. Listo en un minuto.</p>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-[34rem]">
          <div className="absolute inset-[12%] rounded-full bg-amber-300/10 blur-3xl" aria-hidden />
          <Image
            src="/landing/hero.webp"
            alt="Árbol de Navidad 3D con decorados colgados, luces y un tren alrededor"
            fill
            priority
            sizes="(min-width: 768px) 34rem, 100vw"
            className="object-contain"
          />
        </div>
      </section>

      {/* como funciona */}
      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
        <h2 className="text-center font-display text-3xl text-amber-50 md:text-4xl">Así de simple</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {PASOS.map((p) => (
            <li key={p.n} className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-300 font-bold text-slate-950">
                {p.n}
              </span>
              <h3 className="mt-4 text-xl font-semibold">{p.titulo}</h3>
              <p className="mt-2 text-slate-300">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* decorados */}
      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
        <div className="text-center">
          <h2 className="font-display text-3xl text-amber-50 md:text-4xl">{DECORADOS.length} decorados para elegir</h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-300">
            Cada mensaje se cuelga como un decorado. {incluidosGratis} vienen en el plan gratis
            {pagos.length ? ` y el resto se activan con ${pagos.join(" y ")}` : ""}. Los marcados con ★ son especiales.
          </p>
        </div>
        <ul className="mt-10 grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-10">
          {DECORADOS.map((d) => (
            <li key={d.id} className="relative flex flex-col items-center rounded-2xl bg-white/[0.03] p-2">
              <Image src={d.miniatura} alt={d.nombre} width={96} height={96} className="h-14 w-14 object-contain md:h-16 md:w-16" />
              <span className="mt-1 line-clamp-1 text-center text-[11px] text-slate-400">{d.nombre}</span>
              {deGratis.has(d.id) && (
                <span className="absolute left-1 top-1 rounded-full bg-emerald-400/90 px-1.5 text-[9px] font-bold text-slate-950">
                  Gratis
                </span>
              )}
              {d.nivel === "premium" && (
                <span className="absolute right-1 top-1 rounded-full bg-amber-300 px-1.5 text-[9px] font-bold text-slate-950">
                  ★
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* para quien */}
      <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
        <h2 className="text-center font-display text-3xl text-amber-50 md:text-4xl">Para todos los que quieres saludar</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {PARA_QUIEN.map((c) => {
            const paquete = todos.find((p) => p.id === c.plan);
            return (
              <div key={c.titulo} className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-6">
                <span className="text-3xl" aria-hidden>
                  {c.emoji}
                </span>
                <h3 className="mt-3 text-xl font-semibold">{c.titulo}</h3>
                <p className="mt-2 font-medium text-amber-100">{c.texto}</p>
                <p className="mt-1 flex-1 text-sm text-slate-400">{c.detalle}</p>
                {paquete && (
                  <a
                    href="#planes"
                    className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200/30 px-3 py-1 text-xs font-semibold text-amber-200 transition hover:border-amber-200/70 hover:bg-amber-200/10"
                  >
                    {paquete.nombre} · {precioTexto(paquete)} →
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* planes */}
      <section id="planes" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-14 md:px-6">
        <div className="text-center">
          <h2 className="font-display text-3xl text-amber-50 md:text-4xl">Planes</h2>
          <p className="mt-3 text-slate-300">Pago único por temporada. Empieza gratis y mejora cuando quieras.</p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {planes.map((p) => {
            const id = p.id;
            const destacado = id === "plus";
            return (
              <div
                key={id}
                className={`flex flex-col rounded-3xl border p-6 ${destacado ? "border-amber-300/60 bg-amber-200/[0.06]" : "border-white/10 bg-white/[0.03]"}`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-semibold">{p.nombre}</h3>
                  {destacado && <span className="rounded-full bg-amber-300 px-2 py-0.5 text-xs font-bold text-slate-950">Popular</span>}
                </div>
                <p className="mt-1 text-sm text-slate-400">{p.resumen}</p>
                <p className="mt-4 font-display text-3xl text-amber-100">
                  {precioTexto(p)}
                  {p.precio && p.id !== "gratis" ? <span className="ml-1 font-sans text-sm text-slate-400">/ temporada</span> : null}
                </p>
                <ul className="mt-5 flex flex-1 flex-col gap-2 text-sm text-slate-200">
                  {p.ventajas.map((v) => (
                    <li key={v} className="flex gap-2">
                      <span className="text-amber-300" aria-hidden>
                        ✓
                      </span>
                      {v}
                    </li>
                  ))}
                </ul>
                {id === "gratis" ? (
                  <Link href="/crear" className="boton-dorado mt-6">
                    Crear mi árbol
                  </Link>
                ) : (
                  <div className="mt-6 flex flex-col gap-2">
                    <a
                      href={linkWhatsApp(
                        whatsapp,
                        p.precio
                          ? `¡Hola NOVAMARK! 🎄 Quiero el paquete ${p.nombre} (${precioTexto(p)}) para mi árbol de mensajes navideño.`
                          : `¡Hola NOVAMARK! 🎄 Quiero información del paquete ${p.nombre} para mi árbol de mensajes navideño.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-base font-semibold text-slate-950 shadow-[0_0_24px_rgba(37,211,102,0.25)] transition hover:bg-[#3be07a]"
                    >
                      <IconoWhatsApp />
                      {p.precio ? "Comprar por WhatsApp" : "Consultar por WhatsApp"}
                    </a>
                    <Link href="/crear" className="text-center text-sm text-slate-400 underline-offset-2 hover:text-amber-100 hover:underline">
                      o empieza gratis y mejora después
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* preguntas */}
      <section className="mx-auto max-w-3xl px-4 py-14 md:px-6">
        <h2 className="text-center font-display text-3xl text-amber-50 md:text-4xl">Preguntas frecuentes</h2>
        <div className="mt-8 flex flex-col gap-3">
          {PREGUNTAS.map((q) => (
            <details key={q.p} className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {q.p}
                <span className="text-amber-300 transition group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-3 text-slate-300">{q.r}</p>
            </details>
          ))}
        </div>
      </section>

      {/* cierre */}
      <section className="mx-auto max-w-6xl px-4 pb-20 pt-6 md:px-6">
        <div className="rounded-[2rem] border border-amber-200/20 bg-linear-to-b from-amber-200/10 to-transparent px-6 py-12 text-center">
          <h2 className="font-display text-3xl text-amber-50 md:text-4xl">Planta tu árbol hoy</h2>
          <p className="mx-auto mt-3 max-w-md text-slate-300">Mientras antes lo compartas, más mensajes recibirás antes de Nochebuena.</p>
          <Link href="/crear" className="boton-dorado mt-7 text-lg">
            Crea tu árbol gratis
          </Link>
        </div>
      </section>

      <footer className="border-t border-white/10 py-8 text-center text-sm text-slate-500">
        Designed and developed by{" "}
        <a href="https://novamark.site/" target="_blank" rel="noopener" className="font-semibold text-slate-300 underline-offset-2 hover:text-amber-100 hover:underline">
          NOVAMARK
        </a>
      </footer>
    </main>
  );
}
