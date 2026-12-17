import { leerEnv } from './env';
import { crearServidor } from './servidor';

export type { AppRouter } from './rutas';

const env = leerEnv();
const { app, auth, datos, almacen } = await crearServidor(env);

// Para enseñar la propuesta: con DEMO_PASSWORD y la base de datos vacía, se cargan los datos de ejemplo.
if (process.env.DEMO_PASSWORD) {
  const { sembrar } = await import('./semilla');
  await sembrar({ auth, db: datos.db, almacen, password: process.env.DEMO_PASSWORD })
    .then((hecho) => hecho && app.log.info('Datos de ejemplo cargados'))
    .catch((e) => app.log.error({ err: e }, 'No se pudieron cargar los datos de ejemplo'));
}

const cerrar = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);

await app.listen({ port: env.PORT, host: '0.0.0.0' });
