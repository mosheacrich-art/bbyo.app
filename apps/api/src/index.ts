import { leerEnv } from './env';
import { crearServidor } from './servidor';

export type { AppRouter } from './rutas';

const env = leerEnv();
const { app } = await crearServidor(env);

const cerrar = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);

await app.listen({ port: env.PORT, host: '0.0.0.0' });
