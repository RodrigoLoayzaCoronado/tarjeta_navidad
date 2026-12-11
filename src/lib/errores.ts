/** Convierte errores de Supabase/Auth y de la base en mensajes claros en espanol. */
export function textoDeError(e: unknown): string {
  const m =
    e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
  const reglas: [RegExp, string][] = [
    [/invalid login credentials/i, "Correo o contraseña incorrectos."],
    [/email not confirmed/i, "Confirma tu correo: te enviamos un enlace al registrarte."],
    [/already registered|already been registered/i, "Ya existe una cuenta con ese correo. Entra con tu contraseña."],
    [/password should be at least|weak password/i, "La contraseña debe tener al menos 8 caracteres."],
    [/rate limit|too many/i, "Demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo."],
    [/unable to validate email|invalid email|email address .* is invalid/i, "Ese correo no parece válido."],
    [/signups not allowed|signup is disabled/i, "El registro está cerrado por ahora."],
    [/ya esta en uso/i, "Ese link ya está en uso. Prueba otro."],
    [/reservado/i, "Ese link está reservado. Prueba otro."],
    [/link invalido/i, "El link solo puede tener letras, números y guiones (de 3 a 40)."],
    [/3 arboles/i, "Ya tienes 3 árboles, el máximo por cuenta."],
    [/inicia sesion/i, "Tu sesión expiró. Vuelve a entrar."],
    [/failed to fetch|network/i, "Sin conexión. Revisa tu internet e inténtalo de nuevo."],
  ];
  for (const [re, texto] of reglas) if (re.test(m)) return texto;
  return "Algo salió mal. Inténtalo de nuevo.";
}
