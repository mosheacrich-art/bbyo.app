import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import { fromNodeHeaders } from 'better-auth/node';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { ROL_API, ROL_AUTH, auditoria, comoSistema, crearDb, urlConRol, usuarios } from '@bbyo/db';
import { configuracionInicialSchema } from '@bbyo/shared';
import type { Env } from './env';
import { crearAuth } from './auth';
import { crearContexto } from './trpc';
import { appRouter, type AppRouter } from './rutas';
import { almacenGcs, almacenLocal, type Almacen } from './almacen';

const VERSION = process.env.VERSION ?? 'local';

/** La cuenta se pide por la API (`registro.crear`, queda pendiente) o la da un jefe; nada de registro directo ni cambios por enlace. */
const RUTAS_CERRADAS = new Set([
  '/api/auth/sign-up/email',
  '/api/auth/change-password',
  '/api/auth/set-password',
  '/api/auth/request-password-reset',
  '/api/auth/forget-password',
  '/api/auth/reset-password',
  '/api/auth/change-email',
  '/api/auth/delete-user',
  '/api/auth/update-user',
]);

/** Pantallas de la app en el navegador: todas sirven la misma página; el enrutado lo hace la app. */
const PANTALLAS_APP = ['login', 'registro', 'pendiente', 'cambiar-password', 'unete', 'inicio', 'eventos', 'fotos', 'mas', 'perfil', 'avisos', 'evento/:id', 'album/:id'];

export async function crearServidor(env: Env, opciones: { almacen?: Almacen | null } = {}) {
  const app = Fastify({
    logger: env.NODE_ENV === 'test' ? false : { level: env.NODE_ENV === 'production' ? 'info' : 'warn' },
    // Cloud Run pone su balanceador delante: la IP real llega en X-Forwarded-For.
    trustProxy: true,
    bodyLimit: 1_048_576,
  });

  const local = opciones.almacen === undefined && !env.STORAGE_BUCKET && env.STORAGE_LOCAL ? almacenLocal(env.STORAGE_LOCAL, env.BETTER_AUTH_SECRET, env.BETTER_AUTH_URL) : null;
  const almacen = opciones.almacen !== undefined ? opciones.almacen : env.STORAGE_BUCKET ? almacenGcs(env.STORAGE_BUCKET) : (local?.almacen ?? null);
  // De dónde pueden venir las fotos y a dónde se suben: Cloud Storage, o esta misma API en local.
  const origenArchivos = local ? "'self'" : 'https://storage.googleapis.com';
  const CSP = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${origenArchivos}; media-src 'self' ${origenArchivos}; font-src 'self' data:; connect-src 'self' ${origenArchivos}; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'`;

  // Dos conexiones, dos usuarios de base de datos (ver packages/db/src/migrar.ts)
  const datos = crearDb(urlConRol(env.DATABASE_URL, ROL_API, env.DB_API_PASSWORD), 10);
  const login = crearDb(urlConRol(env.DATABASE_URL, ROL_AUTH, env.DB_AUTH_PASSWORD), 5);
  const auth = crearAuth(env, login.db);

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.CORS_ORIGINS.length ? env.CORS_ORIGINS : false,
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // La app en web necesita leer el token de sesión; en el móvil no hay CORS.
    exposedHeaders: ['set-auth-token'],
    maxAge: 86_400,
  });
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  // Salud: la consulta Cloud Run para saber si el despliegue funciona.
  app.get('/salud', async (_req, reply) => {
    const db = await datos.db
      .execute(sql`select 1`)
      .then(() => true)
      .catch(() => false);
    return reply.status(db ? 200 : 503).send({ ok: db, db, almacen: !!almacen, version: VERSION });
  });
  app.get('/', (_req, reply) => reply.redirect(env.APP_DIR ? '/app/' : '/salud'));

  // Better Auth
  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    async handler(request, reply) {
      // Las rutas HTTP del plugin admin (crear usuarios, cambiar roles…) no se exponen: las altas pasan por el panel,
      // que aplica RLS y deja auditoría. Tampoco las de registro o cambio de contraseña por enlace.
      const ruta = request.url.split('?')[0] ?? '';
      if (ruta.startsWith('/api/auth/admin/') || RUTAS_CERRADAS.has(ruta)) return reply.status(404).send({ error: 'No encontrado' });
      const url = new URL(request.url, env.BETTER_AUTH_URL);
      const req = new Request(url.toString(), {
        method: request.method,
        headers: fromNodeHeaders(request.headers),
        ...(request.body ? { body: JSON.stringify(request.body) } : {}),
      });
      const res = await auth.handler(req);
      reply.status(res.status);
      res.headers.forEach((valor, clave) => reply.header(clave, valor));
      return reply.send(res.body ? await res.text() : null);
    },
  });

  // Configuración inicial: crea el primer staff con el código de un solo uso. Solo mientras no exista ninguno.
  const hayStaff = async () => (await login.db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.role, 'admin')).limit(1)).length > 0;
  const resumen = (s: string) => createHash('sha256').update(s).digest();
  app.get('/api/configuracion-inicial', async () => ({ disponible: !!env.CODIGO_CONFIGURACION && !(await hayStaff()) }));
  app.post('/api/configuracion-inicial', { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } }, async (request, reply) => {
    if (!env.CODIGO_CONFIGURACION || (await hayStaff())) return reply.status(404).send({ error: 'No encontrado' });
    const entrada = configuracionInicialSchema.safeParse(request.body);
    if (!entrada.success) return reply.status(400).send({ error: 'Datos incorrectos' });
    const { codigo, nombre, email, password } = entrada.data;
    if (!timingSafeEqual(resumen(codigo), resumen(env.CODIGO_CONFIGURACION))) {
      app.log.warn({ ip: request.ip }, 'Configuración inicial: código incorrecto');
      return reply.status(403).send({ error: 'Código incorrecto' });
    }
    const r = await auth.api.createUser({ body: { email, name: nombre, password, role: 'admin' } });
    await (await auth.$context).internalAdapter.updateUser(r.user.id, { accesoDesde: new Date() });
    await comoSistema(datos.db, (tx) => tx.insert(auditoria).values({ usuarioId: r.user.id, accion: 'configuracion_inicial', objetoTipo: 'usuario', objetoId: r.user.id, ip: request.ip }));
    return { ok: true };
  });

  const cabeceras = (res: { setHeader: (k: string, v: string) => unknown }, html: boolean) => {
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', html ? 'no-store' : 'public, max-age=31536000, immutable');
  };

  // Panel de los jefes, servido desde el mismo origen que la API: cookies de sesión propias, sin CORS.
  if (env.PANEL_DIR) {
    await app.register(fastifyStatic, {
      root: path.resolve(env.PANEL_DIR),
      prefix: '/panel/',
      index: ['index.html'],
      setHeaders: (res, ruta) => cabeceras(res, ruta.endsWith('.html')),
    });
    app.get('/panel', (_req, reply) => reply.redirect('/panel/'));
  }

  // La app en el navegador (la misma del móvil, compilada para web), conectada a esta API.
  if (env.APP_DIR) {
    const raiz = path.resolve(env.APP_DIR);
    await app.register(fastifyStatic, {
      root: raiz,
      prefix: '/app/',
      index: ['index.html'],
      decorateReply: false,
      // Las fuentes vienen de node_modules/.pnpm: la exportación conserva esa carpeta con punto.
      dotfiles: 'allow',
      setHeaders: (res, ruta) => cabeceras(res, ruta.endsWith('.html')),
    });
    const indice = await readFile(path.join(raiz, 'index.html'), 'utf8');
    for (const pantalla of PANTALLAS_APP) {
      app.get(`/app/${pantalla}`, (_req, reply) => {
        cabeceras(reply.raw, true);
        return reply.type('text/html; charset=utf-8').send(indice);
      });
    }
    app.get('/app', (_req, reply) => reply.redirect('/app/'));
  }

  if (local) await app.register(local.rutas);

  // API tipada
  await app.register(fastifyTRPCPlugin, {
    prefix: '/trpc',
    trpcOptions: {
      router: appRouter,
      createContext: crearContexto({ auth, db: datos.db, almacen, log: app.log }),
      onError({ error, path: ruta }) {
        if (error.code === 'INTERNAL_SERVER_ERROR') app.log.error({ path: ruta, err: error }, 'Error en tRPC');
      },
    } satisfies FastifyTRPCPluginOptions<AppRouter>['trpcOptions'],
  });

  app.addHook('onClose', async () => {
    await Promise.allSettled([datos.pool.end(), login.pool.end()]);
  });

  return { app, auth, datos, almacen };
}
