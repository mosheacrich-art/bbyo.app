import { z } from 'zod';
import { t } from '@bbyo/i18n';

/**
 * Esquemas de acceso. Los usan la app y el panel (validación en pantalla) y la API (validación de cada petición),
 * así que las reglas son las mismas en todos los lados.
 */

export const PASSWORD_MIN = 10;

export const email = z.string().trim().toLowerCase().min(1, t.validacion.emailObligatorio).pipe(z.email(t.validacion.emailInvalido));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, t.validacion.passwordObligatoria),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const passwordNueva = z.string().min(PASSWORD_MIN, t.validacion.passwordCorta).max(128);

/** Cambio obligatorio de la contraseña provisional en el primer acceso (app y panel). */
export const cambiarPasswordSchema = z
  .object({
    actual: z.string().min(1, t.validacion.passwordObligatoria),
    nueva: passwordNueva,
    repetir: z.string(),
  })
  .refine((v) => v.nueva === v.repetir, { error: t.validacion.passwordsDistintas, path: ['repetir'] })
  .refine((v) => v.nueva !== v.actual, { error: t.validacion.passwordIgual, path: ['nueva'] });
export type CambiarPasswordInput = z.infer<typeof cambiarPasswordSchema>;

/** Edad que tiene que tener quien pide una cuenta (años cumplidos). */
export const EDAD_MIN = 12;
export const EDAD_MAX = 99;

/** «31/12/2010» → «2010-12-31», o null si no es una fecha real. */
export function fechaDeTexto(texto: string): string | null {
  const m = /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, mes - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== d) return null;
  return f.toISOString().slice(0, 10);
}

const edad = (iso: string) => {
  const hoy = new Date();
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number];
  return hoy.getFullYear() - a - (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d) ? 1 : 0);
};

/**
 * Pedir una cuenta desde la app. La cuenta nace «pendiente»: no ve nada hasta que el board de su chapter la acepta.
 * No se pide ningún documento: con el nombre, la edad y quién le conoce, el board decide.
 */
export const registroSchema = z
  .object({
    nombre: z.string().trim().min(3, t.validacion.nombreCompleto).max(120).refine((s) => s.includes(' '), t.validacion.nombreCompleto),
    /** AAAA-MM-DD */
    nacimiento: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, t.validacion.fechaNacimiento)
      .refine((s) => !Number.isNaN(Date.parse(s)) && edad(s) >= EDAD_MIN && edad(s) <= EDAD_MAX, t.validacion.fechaNacimiento),
    chapterId: z.string().uuid(t.validacion.chapter),
    referencia: z.string().trim().min(3, t.validacion.referencia).max(200),
    email,
    password: passwordNueva,
    repetir: z.string(),
  })
  .refine((v) => v.password === v.repetir, { error: t.validacion.passwordsDistintas, path: ['repetir'] });
export type RegistroInput = z.infer<typeof registroSchema>;

/** Contraseña provisional fácil de dictar: sin letras que se confundan (0/O, 1/l/I). */
export function generarPasswordProvisional(): string {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const azar = crypto.getRandomValues(new Uint32Array(12));
  const s = Array.from(azar, (n) => letras[n % letras.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

/** Cuentas de prueba: correo en example.com (dominio reservado, nunca es de una persona real). */
export const esCuentaDePrueba = (correo: string) => /@example\.(com|org|net)$/i.test(correo.trim());

/** Primer staff, con el código de un solo uso guardado en Secret Manager. */
export const configuracionInicialSchema = z.object({
  codigo: z.string().trim().min(1, t.validacion.obligatorio),
  nombre: z.string().trim().min(1, t.validacion.obligatorio).max(120),
  email,
  password: passwordNueva,
});

/** Convierte los errores de Zod en { campo: mensaje } para pintarlos bajo cada campo. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? '_');
    if (!out[campo]) out[campo] = issue.message;
  }
  return out;
}
