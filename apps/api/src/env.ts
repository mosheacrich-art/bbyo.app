import { z } from 'zod';

/**
 * Variables de entorno de la API, validadas al arrancar.
 * En Google Cloud van en cloudbuild.yaml (las claves, en Secret Manager); en local, en apps/api/.env (no se sube al repositorio).
 */
const lista = z
  .string()
  .default('')
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  /** URL del dueño de la base de datos. La API NO la usa para datos: deriva de ella las de sus dos usuarios. */
  DATABASE_URL: z.string().url(),
  DB_API_PASSWORD: z.string().min(16),
  DB_AUTH_PASSWORD: z.string().min(16),
  /** Secreto de Better Auth: 32+ caracteres aleatorios. */
  BETTER_AUTH_SECRET: z.string().min(32),
  /** URL pública de la API, p. ej. https://api-<número de proyecto>.europe-southwest1.run.app */
  BETTER_AUTH_URL: z.string().url(),
  /** Orígenes permitidos además del propio (desarrollo), separados por comas. */
  CORS_ORIGINS: lista,
  /** Código de un solo uso para crear el primer staff desde el panel. En cuanto existe uno, deja de servir. */
  CODIGO_CONFIGURACION: z.string().min(24).optional(),
  /** Carpeta con el panel compilado (apps/admin/dist). Se sirve en /panel desde el mismo origen. */
  PANEL_DIR: z.string().optional(),
  /** App compilada para navegador (expo export --platform web), servida en /app. */
  APP_DIR: z.string().optional(),
  /** Bucket privado de Cloud Storage (Madrid). */
  STORAGE_BUCKET: z.string().optional(),
  /** Solo en local: carpeta donde guardar los archivos en lugar de Cloud Storage. */
  STORAGE_LOCAL: z.string().optional(),
});

export type Env = z.infer<typeof esquema>;

export function leerEnv(fuente: NodeJS.ProcessEnv = process.env): Env {
  const r = esquema.safeParse(fuente);
  if (!r.success) {
    const faltan = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
    throw new Error(`Configuración incorrecta:\n  ${faltan}`);
  }
  if (r.data.NODE_ENV === 'production' && r.data.STORAGE_LOCAL) throw new Error('STORAGE_LOCAL no se usa en producción: configura STORAGE_BUCKET');
  return r.data;
}
