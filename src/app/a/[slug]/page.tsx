import type { Metadata } from "next";
import { Suspense } from "react";
import ArbolApp from "@/components/ArbolApp";
import { tituloPublico } from "@/lib/servidor";

export async function generateMetadata({ params }: PageProps<"/a/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const titulo = (await tituloPublico(slug)) ?? "Árbol de mensajes";
  const descripcion = "Elige un decorado y cuelga tu mensaje navideño en este árbol 🎄";
  return {
    title: `${titulo} · Cuelga tu mensaje`,
    description: descripcion,
    // al definir openGraph aqui se reemplaza el heredado: hay que repetir la imagen
    openGraph: {
      title: `${titulo} 🎄`,
      description: descripcion,
      type: "website",
      locale: "es",
      images: [{ url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "Árbol de Navidad 3D con decorados" }],
    },
    twitter: { card: "summary_large_image", images: ["/opengraph-image.jpg"] },
  };
}

function Cargando() {
  return (
    <main className="fondo-noche flex h-dvh items-center justify-center text-sm text-slate-300">
      Encendiendo las luces…
    </main>
  );
}

/** Arbol de un cliente: /a/familia-perez */
export default function PaginaArbol({ params }: PageProps<"/a/[slug]">) {
  return <Suspense fallback={<Cargando />}>{params.then(({ slug }) => <ArbolApp slug={slug} />)}</Suspense>;
}
