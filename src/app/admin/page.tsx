import type { Metadata } from "next";
import PanelAdmin from "@/components/admin/PanelAdmin";

export const metadata: Metadata = {
  title: "Superadmin · Árbol de Mensajes",
  robots: { index: false, follow: false },
};

export default function PaginaAdmin() {
  return <PanelAdmin />;
}
