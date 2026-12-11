import { DECORADO_POR_ID } from "@/lib/catalogo";
import type { Mensaje } from "@/lib/tipos";
import { Avatar } from "./Avatar";

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

export function haceCuanto(iso: string): string {
  const seg = (new Date(iso).getTime() - Date.now()) / 1000;
  const tramos: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [u, s] of tramos) if (Math.abs(seg) >= s) return rtf.format(Math.round(seg / s), u);
  return "ahora";
}

/** Tarjeta que aparece al pasar el cursor (o tocar) un decorado. */
export function TarjetaMensaje({ mensaje, onCerrar }: { mensaje: Mensaje; onCerrar?: () => void }) {
  const deco = DECORADO_POR_ID[mensaje.decoradoId];
  return (
    <div className="tarjeta-entrada relative w-[min(78vw,280px)] select-none rounded-2xl border border-amber-200/25 bg-slate-950/80 p-4 text-left text-slate-100 shadow-2xl shadow-black/50 backdrop-blur-md">
      {onCerrar && (
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      )}
      <div className="flex items-center gap-3">
        <Avatar nombre={mensaje.nombre} url={mensaje.avatarUrl} tam={44} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-amber-100">{mensaje.nombre}</p>
          <p className="text-xs text-slate-400">
            {deco?.nombre ?? "Decorado"} · {haceCuanto(mensaje.creadoEn)}
          </p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-snug">{mensaje.texto}</p>
    </div>
  );
}
