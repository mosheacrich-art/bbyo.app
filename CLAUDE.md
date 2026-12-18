# BBYO España

Propuesta de app para BBYO España. El 17 dic 2026 el usuario confirmó que hay permiso para usar la marca y el logotipo de BBYO. El repositorio es **público**: nada de claves ni datos reales.

## Qué hay

Monorepo (pnpm + Turborepo) con la misma arquitectura que Shevat:

- `apps/mobile`: la app de miembros y familias (Expo + Expo Router). Estilo y movimiento portados de Shevat, con la paleta de BBYO (`packages/theme`). Todo lo que enseña sale de la API.
- `apps/admin`: panel web de staff y boards (React + Vite): eventos con cartel, álbumes de fotos, toolbox, avisos y personas (con las cuentas por aceptar).
- `apps/api`: Fastify + tRPC + Better Auth. Sirve también el panel en `/panel` y la app para navegador en `/app`.
- `packages/db`: Drizzle + PostgreSQL con permisos por fila (RLS) según el ámbito (nacional, chapter, miembro). `comoUsuario()` para todo acceso a datos.
- `packages/shared` (tipos y validaciones), `packages/i18n` (textos), `packages/theme` (colores).
- `web-demo`: la primera demo en Next.js. Se conserva, no se toca.

## Quién ve qué (desde el 18 dic 2026)

No hay parte pública: la primera pantalla es el login y sin sesión la API solo contesta a `ping`, `registro.chapters` (nombre de los chapters) y `registro.crear`. Lo decidieron el usuario y su socio porque la portada enseñaba cosas que solo debe ver quien está en BBYO España.

- **Pendiente:** quien crea la cuenta en la app (nombre, fecha de nacimiento, chapter y «¿quién te conoce en BBYO?»; sin documento, son menores). No ve nada hasta que su board o staff la acepta en el panel (Personas → Cuentas por aceptar).
- **Usuario** (aceptado, no miembro): ve todos los eventos y se apunta a los abiertos. Los de miembros salen con candado y sin lugar. Fotos, avisos y toolbox, cerrados.
- **Miembro** (`miembros.verificado`): todo. El board lo marca al aceptar («Aceptar como miembro») o después («Hacer miembro»).

La regla está en la base de datos (migración `0002_acceso.sql`: `con_sesion()`, `es_miembro()`, `puedo_apuntarme()`), no solo en las pantallas. Cuentas de ejemplo: `eli@example.com` (usuario no miembro), `carla@example.com` y `marcos@example.com` (pendientes). No se confirma el correo: no hay envío de correo montado.

## En local (sin Docker)

No hay pnpm instalado: `npx --yes pnpm@10.34.7 <orden>`.

- `pnpm --filter @bbyo/api local`: PostgreSQL embebido (`.local/`, puerto 54330), datos de ejemplo y API en `http://localhost:4310` (no el 3000, que usan otras apps). Las cuentas de ejemplo y su contraseña de pruebas están en `apps/api/src/scripts/local.ts`.
- Para que la API sirva `/panel/` y `/app/` hay que compilarlos antes: `pnpm --filter @bbyo/admin build` y, en `apps/mobile`, `EXPO_WEB_BASE=/app npx expo export --platform web --output-dir dist`.
- `herramientas/humo.sh`: prueba de punta a punta (entrar, comprobar que sin sesión no se ve nada, subir un cartel, crear evento, bajarlo, borrarlo). `herramientas/album-prueba.sh crear|borrar`: un álbum con fotos subidas de verdad.
- Comprobaciones: `pnpm typecheck`, `pnpm --filter @bbyo/db test` (permisos), `pnpm --filter @bbyo/api test`.

## Google Cloud (Madrid, `europe-southwest1`)

- **En marcha desde el 17 dic 2026:** proyecto `bbyo-espana-899376` (número 806230162745), cuenta de ChaiActive, misma cuenta de facturación que Shevat. App: `https://api-806230162745.europe-southwest1.run.app/app/` · panel: `…/panel/` · `…/salud`.
- La contraseña de las cuentas de ejemplo en la nube es el secreto `demo-password` (Secret Manager → Ver valor); no es la de local.
- No hay disparador automático: para publicar una versión, en Cloud Shell `cd ~/bbyo.app && git pull && bash herramientas/google-cloud.sh desplegar`.
- `herramientas/google-cloud.sh`, desde Cloud Shell y dentro del repositorio, crea todo (Cloud SQL `bbyo-db`, bucket privado, claves en Secret Manager, cuentas `api-runtime` y `despliegue`) y despliega. `… desplegar` solo publica una versión nueva.
- La configuración del servicio está en `cloudbuild.yaml`, no en la consola. Con `DEMO_PASSWORD` (secreto `demo-password`) y la base de datos vacía, se cargan los datos de ejemplo.
- `herramientas/ci-github.yml` es el CI; para activarlo hay que copiarlo a `.github/workflows/` con un acceso de git que tenga permiso `workflow`.

## Pendiente

Pagos (y con ellos, hacerse miembro desde la app), confirmación del correo, notificaciones push, autorización de padres, segundo factor en el panel y compilación nativa para las tiendas.
