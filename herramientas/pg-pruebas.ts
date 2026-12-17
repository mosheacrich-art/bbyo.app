/**
 * PostgreSQL de usar y tirar para las pruebas (sin Docker): lo arranca vitest (globalSetup) cuando no hay
 * TEST_DATABASE_URL. En CI se usa el servicio de Postgres del flujo y esto no hace nada.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';

const puertoLibre = () =>
  new Promise<number>((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
  });

export default async function setup() {
  if (process.env.TEST_DATABASE_URL) return;
  const carpeta = mkdtempSync(path.join(tmpdir(), 'bbyo-pg-'));
  const port = await puertoLibre();
  const pg = new EmbeddedPostgres({ databaseDir: carpeta, user: 'postgres', password: 'postgres', port, persistent: false, onLog: () => {} });
  await pg.initialise();
  await pg.start();
  process.env.TEST_DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
  return async () => {
    await pg.stop().catch(() => {});
    rmSync(carpeta, { recursive: true, force: true });
  };
}
