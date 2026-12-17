import { boolean, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Tablas de Better Auth (núcleo + plugins two-factor y admin).
 * Las propiedades TS tienen el nombre que espera Better Auth; las columnas van en snake_case.
 * Estas tablas NO tienen RLS: solo las toca el rol `bbyo_auth`.
 * El rol `bbyo_api` solo puede leer unas pocas columnas de `usuarios` (ver migrar.ts).
 */

export const usuarios = pgTable(
  'usuarios',
  {
    id: text('id').primaryKey(),
    name: text('nombre').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verificado').notNull().default(false),
    image: text('imagen'),
    createdAt: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
    twoFactorEnabled: boolean('dos_factores_activo').default(false),
    /** miembro | admin (staff de BBYO España). El ámbito (chapter, board…) va en la tabla miembros. */
    role: text('rol').notNull().default('miembro'),
    banned: boolean('bloqueado').default(false),
    banReason: text('motivo_bloqueo'),
    banExpires: timestamp('bloqueo_hasta', { withTimezone: true }),
    /** La cuenta tiene una contraseña provisional puesta por el equipo: hay que cambiarla antes de usar nada. */
    cambiarPassword: boolean('cambiar_password').notNull().default(false),
    /** Cuándo le dio acceso el equipo por primera vez (null = cuenta creada pero sin acceso todavía). */
    accesoDesde: timestamp('acceso_desde', { withTimezone: true }),
  },
  (t) => [index('usuarios_rol_idx').on(t.role)],
);

export const sesiones = pgTable(
  'sesiones',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expira_en', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip'),
    userAgent: text('user_agent'),
    userId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    impersonatedBy: text('suplantado_por'),
  },
  (t) => [index('sesiones_usuario_idx').on(t.userId)],
);

export const cuentas = pgTable(
  'cuentas',
  {
    id: text('id').primaryKey(),
    accountId: text('cuenta_id').notNull(),
    providerId: text('proveedor_id').notNull(),
    userId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expira_en', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expira_en', { withTimezone: true }),
    scope: text('scope'),
    /** Hash de la contraseña. Nunca legible por `bbyo_api`. */
    password: text('password'),
    createdAt: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('cuentas_usuario_idx').on(t.userId)],
);

export const verificaciones = pgTable(
  'verificaciones',
  {
    id: text('id').primaryKey(),
    identifier: text('identificador').notNull(),
    value: text('valor').notNull(),
    expiresAt: timestamp('expira_en', { withTimezone: true }).notNull(),
    createdAt: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('verificaciones_identificador_idx').on(t.identifier)],
);

export const dosFactores = pgTable(
  'dos_factores',
  {
    id: text('id').primaryKey(),
    secret: text('secreto').notNull(),
    backupCodes: text('codigos_respaldo').notNull(),
    userId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    verified: boolean('verificado').default(false),
    failedVerificationCount: integer('intentos_fallidos').default(0),
    lockedUntil: timestamp('bloqueado_hasta', { withTimezone: true }),
  },
  (t) => [index('dos_factores_usuario_idx').on(t.userId)],
);

/** Objeto que se pasa al adaptador de Drizzle de Better Auth (claves = nombres de modelo). */
export const esquemaAuth = {
  user: usuarios,
  session: sesiones,
  account: cuentas,
  verification: verificaciones,
  twoFactor: dosFactores,
};
