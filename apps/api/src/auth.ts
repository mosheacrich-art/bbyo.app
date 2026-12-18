import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { admin } from 'better-auth/plugins/admin';
import { bearer } from 'better-auth/plugins/bearer';
import { esquemaAuth, type Db } from '@bbyo/db';
import { PASSWORD_MIN } from '@bbyo/shared';
import type { Env } from './env';

/**
 * Better Auth sobre la conexión `bbyo_auth` (solo tablas de login).
 * - El registro directo de Better Auth está cerrado. Una cuenta nace de dos formas: la pide la persona desde la app
 *   (queda pendiente hasta que su board la acepta) o la crea un jefe en el panel con una contraseña provisional.
 *   Una contraseña olvidada la resuelve un jefe con otra provisional. No hay enlaces por correo.
 * - `bearer` permite a la app móvil autenticarse con token (guardado en SecureStore).
 * - Rol de la cuenta: `miembro` o `admin` (staff). El chapter y el cargo van en la tabla `miembros`.
 */
export function crearAuth(env: Env, dbAuth: Db) {
  return betterAuth({
    appName: 'BBYO España',
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(dbAuth, { provider: 'pg', schema: esquemaAuth }),
    trustedOrigins: env.CORS_ORIGINS,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: 128,
    },
    user: {
      // input: false → nadie puede cambiarlos desde /update-user; solo la API (contraseña provisional).
      additionalFields: {
        cambiarPassword: { type: 'boolean', defaultValue: false, input: false },
        accesoDesde: { type: 'date', required: false, input: false },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      enabled: env.NODE_ENV !== 'test',
      window: 60,
      max: 30,
    },
    advanced: {
      useSecureCookies: env.NODE_ENV === 'production',
    },
    plugins: [twoFactor({ issuer: 'BBYO España' }), admin({ defaultRole: 'miembro', adminRoles: ['admin'] }), bearer()],
  });
}

export type Auth = ReturnType<typeof crearAuth>;
