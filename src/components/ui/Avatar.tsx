import { colorDeNombre, iniciales } from "@/lib/avatar";

export function Avatar({ nombre, url, tam = 40 }: { nombre: string; url: string | null; tam?: number }) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- fotos externas (Google/Storage) de tamano fijo
      <img
        src={url}
        alt={nombre}
        width={tam}
        height={tam}
        referrerPolicy="no-referrer"
        className="shrink-0 rounded-full object-cover ring-2 ring-amber-300/70"
        style={{ width: tam, height: tam }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-amber-300/70"
      style={{ width: tam, height: tam, background: colorDeNombre(nombre), fontSize: tam * 0.38 }}
    >
      {iniciales(nombre) || "?"}
    </span>
  );
}
