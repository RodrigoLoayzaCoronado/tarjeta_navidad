import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["500", "600"] });

const sitio = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Datos estructurados: Google usa `logo` para la marca en los resultados de busqueda. */
const datosEstructurados = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "NOVAMARK",
  url: sitio,
  logo: new URL("/landing/logo.png", sitio).toString(),
};

export const metadata: Metadata = {
  metadataBase: new URL(sitio),
  applicationName: "Árbol de Mensajes",
  title: "Árbol de Mensajes · Tu árbol de Navidad 3D que crece con cada mensaje",
  description:
    "Crea gratis tu árbol de Navidad en 3D, compártelo y recibe mensajes de tu familia, tus amigos y tus compañeros.",
  openGraph: {
    title: "Crea tu árbol de Navidad 🎄",
    description: "Un árbol 3D que crece con cada mensaje. Créalo gratis y compártelo.",
    type: "website",
    locale: "es",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0a1530",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geist.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full">
        <script
          type="application/ld+json"
          // contenido fijo generado aqui (no viene del usuario)
          dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
