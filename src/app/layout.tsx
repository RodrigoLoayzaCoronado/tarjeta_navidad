import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["500", "600"] });

const sitio = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(sitio),
  title: "Árbol de Mensajes · Tu árbol de Navidad 3D que crece con cada mensaje",
  description:
    "Crea gratis tu árbol de Navidad en 3D, compártelo y recibe mensajes de tu familia, tu equipo o tus clientes.",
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
      <body className="min-h-full">{children}</body>
    </html>
  );
}
