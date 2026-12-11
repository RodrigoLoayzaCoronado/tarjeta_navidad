/** WhatsApp de ventas de NOVAMARK (solo digitos, con codigo de pais). Se usa si no hay uno en Admin > Datos de pago. */
export const WHATSAPP_VENTAS = "59168645946";

/** Link de WhatsApp con un mensaje ya escrito. */
export function linkWhatsApp(numero: string, texto: string) {
  return `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
}
