import type { Metadata } from "next";
import Recuperar from "@/components/registro/Recuperar";

export const metadata: Metadata = {
  title: "Recuperar contraseña · Árbol de Mensajes",
  robots: { index: false },
};

export default function PaginaRecuperar() {
  return <Recuperar />;
}
