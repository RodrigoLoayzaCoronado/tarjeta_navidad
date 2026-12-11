/** Convierte errores de Supabase/Auth y de la base en mensajes claros en espanol. */
export function textoDeError(e: unknown): string {
  const msj =
    e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
  const codigo = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  const m = `${codigo} ${msj}`;
  const reglas: [RegExp, string][] = [
    [/unable to exchange external code|error getting user (profile|email) from external provider/i, "Google no completó el inicio de sesión. Inténtalo de nuevo o entra con tu correo."],
    [/access_denied/i, "Se canceló el inicio de sesión con Google."],
    [/invalid_credentials|invalid login credentials/i, "Correo o contraseña incorrectos."],
    [/email_address_not_authorized|not authorized/i, "Por ahora no podemos enviar correos a esa dirección. Escríbenos para activarla."],
    [/over_email_send_rate_limit|email rate limit/i, "Se enviaron demasiados correos. Espera unos minutos e inténtalo de nuevo."],
    [/same_password|different from the old/i, "La contraseña nueva debe ser distinta de la anterior."],
    [/otp_expired|flow_state_expired|expired|invalid or has expired/i, "El enlace venció o ya se usó. Pide uno nuevo."],
    [/bad_code_verifier|code verifier|flow_state_not_found/i, "Abre el enlace en el mismo navegador donde lo pediste, o entra con tu contraseña."],
    [/session_not_found|auth session missing/i, "Tu sesión expiró. Vuelve a entrar."],
    [/email_not_confirmed|email not confirmed/i, "Confirma tu correo: te enviamos un enlace al registrarte."],
    [/user_already_exists|email_exists|already registered|already been registered/i, "Ya existe una cuenta con ese correo. Entra con tu contraseña."],
    [/weak_password|password should be at least|weak password/i, "La contraseña debe tener al menos 8 caracteres."],
    [/rate limit|too many/i, "Demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo."],
    [/unable to validate email|invalid email|email address .* is invalid/i, "Ese correo no parece válido."],
    [/signups not allowed|signup is disabled/i, "El registro está cerrado por ahora."],
    [/ya esta en uso/i, "Ese link ya está en uso. Prueba otro."],
    [/reservado/i, "Ese link está reservado. Prueba otro."],
    [/link invalido/i, "El link solo puede tener letras, números y guiones (de 3 a 40)."],
    [/3 arboles/i, "Ya tienes 3 árboles, el máximo por cuenta."],
    [/inicia sesion/i, "Tu sesión expiró. Vuelve a entrar."],
    [/solo superadmin/i, "No tienes permiso de superadmin."],
    [/plan no disponible/i, "Ese plan no está disponible todavía."],
    [/al menos un decorado/i, "Elige al menos un decorado para el paquete."],
    [/limite de regalos/i, "Llegaste al máximo de regalos de tu paquete. Mejóralo para mostrar más."],
    [/whatsapp invalido/i, "Escribe tu WhatsApp con código de país, solo números (ej. 59171234567)."],
    [/falta el nombre de quien regala/i, "Escribe el nombre de quien te hizo el regalo."],
    [/figura de regalo invalida/i, "Elige una figura para el regalo."],
    [/falta migracion de regalos/i, "Los regalos aún no están activos en este sitio. Avísale a NOVAMARK."],
    [/no eres el dueno/i, "Solo el dueño del árbol puede hacer esto."],
    [/pedido no encontrado/i, "No encontramos ese pedido."],
    [/el pedido ya esta (\w+)/i, "Ese pedido ya fue procesado."],
    [/solo se cancelan/i, "Solo se pueden cancelar pedidos pendientes."],
    [/solo se reembolsan/i, "Solo se pueden reembolsar pedidos pagados."],
    [/arbol inexistente/i, "No existe un árbol con ese link."],
    [/aun no tiene cuenta/i, "Esa persona todavía no tiene cuenta. Pídele que entre una vez al sitio."],
    [/quitarte a ti mismo/i, "No puedes quitarte a ti mismo."],
    [/no se pueden agregar administradores/i, "En la demo no se pueden agregar administradores."],
    [/failed to fetch|network/i, "Sin conexión. Revisa tu internet e inténtalo de nuevo."],
  ];
  if (/external code|external provider/i.test(m)) console.warn("[auth] Google:", msj); // pista para el dueno del sitio en la consola
  for (const [re, texto] of reglas) if (re.test(m)) return texto;
  console.error("[error sin traducir]", e);
  const detalle = m.trim().slice(0, 140);
  return detalle ? `Algo salió mal. Inténtalo de nuevo. (Detalle: ${detalle})` : "Algo salió mal. Inténtalo de nuevo.";
}
