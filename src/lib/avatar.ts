/** Recorta al centro en cuadrado y reduce a 256 px WebP (~10-25 KB). */
export async function prepararFoto(archivo: File, lado = 256): Promise<Blob> {
  if (!archivo.type.startsWith("image/")) throw new Error("El archivo no es una imagen");
  const bmp = await createImageBitmap(archivo);
  const corte = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen");
  ctx.drawImage(bmp, (bmp.width - corte) / 2, (bmp.height - corte) / 2, corte, corte, 0, 0, lado, lado);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.85));
  if (!blob) throw new Error("No se pudo comprimir la imagen");
  return blob;
}

export function iniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Color estable por nombre para el avatar de iniciales. */
export function colorDeNombre(nombre: string): string {
  const paleta = ["#b91c1c", "#15803d", "#b45309", "#1d4ed8", "#7e22ce", "#be185d", "#0f766e"];
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return paleta[h % paleta.length];
}
