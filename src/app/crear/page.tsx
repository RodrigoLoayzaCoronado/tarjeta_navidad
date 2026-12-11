import type { Metadata } from "next";
import CrearArbol from "@/components/registro/CrearArbol";

export const metadata: Metadata = {
  title: "Crea tu árbol de Navidad · NOVAMARK",
  description: "Crea gratis tu árbol de Navidad 3D, compártelo y recibe mensajes de quienes quieres.",
};

export default function PaginaCrear() {
  return <CrearArbol />;
}
