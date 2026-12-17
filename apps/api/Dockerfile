# API de BBYO España (con el panel y la app para navegador dentro). Se construye desde la raíz del repositorio:
#   docker build -f apps/api/Dockerfile .
# En Google Cloud la construye Cloud Build (cloudbuild.yaml en la raíz).

FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=1
RUN corepack enable
WORKDIR /repo
# Todos los package.json del workspace (pnpm los necesita para validar el lockfile).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/mobile/package.json apps/mobile/
COPY apps/admin/package.json apps/admin/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
COPY packages/i18n/package.json packages/i18n/
COPY packages/theme/package.json packages/theme/

FROM base AS deps
# Solo se instala lo que usa la API.
RUN pnpm install --frozen-lockfile --filter "@bbyo/api..."

# Panel de los jefes (React + Vite): se compila aquí y la API lo sirve en /panel desde el mismo origen.
FROM base AS panel
RUN pnpm install --frozen-lockfile --filter "@bbyo/admin..."
COPY tsconfig.base.json ./
COPY packages/theme packages/theme
COPY packages/i18n packages/i18n
COPY packages/shared packages/shared
COPY apps/admin apps/admin
RUN pnpm --filter @bbyo/admin build

# La app para navegador (Expo web): la API la sirve en /app, conectada a la misma base de datos.
FROM base AS movil
RUN pnpm install --frozen-lockfile --filter "@bbyo/mobile..."
COPY tsconfig.base.json ./
COPY packages/theme packages/theme
COPY packages/i18n packages/i18n
COPY packages/shared packages/shared
COPY apps/mobile apps/mobile
RUN cd apps/mobile && EXPO_WEB_BASE=/app EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 npx expo export --platform web --output-dir /repo/app-web

FROM deps AS app
COPY tsconfig.base.json ./
COPY packages/db packages/db
COPY packages/shared packages/shared
COPY packages/i18n packages/i18n
COPY packages/theme packages/theme
COPY apps/api apps/api
COPY --from=panel /repo/apps/admin/dist /repo/panel
COPY --from=movil /repo/app-web /repo/app-web
ARG VERSION=local
ENV NODE_ENV=production PORT=3000 VERSION=$VERSION PANEL_DIR=/repo/panel APP_DIR=/repo/app-web
USER node
EXPOSE 3000
# Aplica migraciones y permisos (idempotente) y arranca. Seguro con una sola réplica (máx. 1 en Cloud Run);
# con varias, mover la migración a un Cloud Run Job previo al despliegue.
CMD ["sh", "-c", "pnpm --filter @bbyo/db db:migrate && exec pnpm --filter @bbyo/api start"]
