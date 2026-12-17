#!/bin/bash
# Monta BBYO España en Google Cloud (Madrid), igual que Shevat: Cloud SQL + Cloud Storage + Secret Manager + Cloud Run.
# Se ejecuta en Cloud Shell, dentro del repositorio y con el proyecto ya elegido:
#
#   gcloud config set project <ID del proyecto>
#   bash herramientas/google-cloud.sh            # prepara todo (se puede repetir: no duplica nada)
#   bash herramientas/google-cloud.sh desplegar  # solo construye y despliega la versión que hay en la carpeta
#
# Las claves se generan aquí al azar y van directas a Secret Manager: no se muestran en ningún momento.
set -euo pipefail

REGION=europe-southwest1
P=$(gcloud config get-value project 2>/dev/null)
[ -n "$P" ] || { echo "Elige antes el proyecto: gcloud config set project <ID>"; exit 1; }
N=$(gcloud projects describe "$P" --format='value(projectNumber)')
RUNTIME="api-runtime@$P.iam.gserviceaccount.com"
DESPLIEGUE="despliegue@$P.iam.gserviceaccount.com"
ARCHIVOS="bbyo-archivos-$N"
FUENTES="bbyo-fuentes-$N"
URL="https://api-$N.$REGION.run.app"
paso() { echo; echo "── $1"; }
existe() { "$@" >/dev/null 2>&1; }

desplegar() {
  paso "Construir y desplegar (unos 10 minutos)"
  gcloud builds submit . --config cloudbuild.yaml --region="$REGION" \
    --substitutions="SHORT_SHA=$(git rev-parse --short HEAD)" \
    --service-account="projects/$P/serviceAccounts/$DESPLIEGUE" \
    --gcs-source-staging-dir="gs://$FUENTES/fuentes"
  paso "Comprobación"
  curl -s "$URL/salud"; echo
  echo "App:   $URL/app/"
  echo "Panel: $URL/panel/"
}
if [ "${1:-}" = desplegar ]; then desplegar; exit 0; fi

paso "Servicios de Google Cloud"
gcloud services enable run.googleapis.com sqladmin.googleapis.com secretmanager.googleapis.com artifactregistry.googleapis.com \
  cloudbuild.googleapis.com storage.googleapis.com iam.googleapis.com iamcredentials.googleapis.com

paso "Registro de imágenes"
existe gcloud artifacts repositories describe bbyo --location="$REGION" ||
  gcloud artifacts repositories create bbyo --repository-format=docker --location="$REGION" --description="BBYO España"

paso "Cuentas de servicio"
existe gcloud iam service-accounts describe "$RUNTIME" || gcloud iam service-accounts create api-runtime --display-name="API (Cloud Run)"
existe gcloud iam service-accounts describe "$DESPLIEGUE" || gcloud iam service-accounts create despliegue --display-name="Despliegue (Cloud Build)"
sleep 10 # las cuentas recién creadas tardan unos segundos en poder recibir permisos

paso "Base de datos (PostgreSQL 16; la primera vez tarda unos 10 minutos)"
if ! existe gcloud sql instances describe bbyo-db; then
  gcloud sql instances create bbyo-db --database-version=POSTGRES_16 --edition=ENTERPRISE --tier=db-f1-micro --region="$REGION" \
    --storage-size=10 --storage-auto-increase --backup --backup-start-time=03:00 --retained-backups-count=14 \
    --enable-point-in-time-recovery --connector-enforcement=REQUIRED --ssl-mode=ENCRYPTED_ONLY --deletion-protection
fi
existe gcloud sql databases describe bbyo --instance=bbyo-db || gcloud sql databases create bbyo --instance=bbyo-db

paso "Claves (Secret Manager)"
secreto() { # nombre, valor
  existe gcloud secrets describe "$1" || printf '%s' "$2" | gcloud secrets create "$1" --replication-policy=user-managed --locations="$REGION" --data-file=- >/dev/null
  gcloud secrets add-iam-policy-binding "$1" --member="serviceAccount:$RUNTIME" --role=roles/secretmanager.secretAccessor >/dev/null
  echo "   $1"
}
if ! existe gcloud secrets describe database-url; then
  CLAVE_BD=$(openssl rand -hex 24)
  gcloud sql users set-password postgres --instance=bbyo-db --password="$CLAVE_BD" >/dev/null
  secreto database-url "postgres://postgres:$CLAVE_BD@localhost/bbyo?host=/cloudsql/$P:$REGION:bbyo-db"
  unset CLAVE_BD
else
  secreto database-url ""
fi
secreto db-api-password "$(openssl rand -hex 24)"
secreto db-auth-password "$(openssl rand -hex 24)"
secreto better-auth-secret "$(openssl rand -hex 32)"
secreto codigo-configuracion "$(openssl rand -hex 16)"
# Contraseña de las cuentas de ejemplo de la propuesta. Para verla: Secret Manager → demo-password → Ver valor.
secreto demo-password "bbyo-$(openssl rand -hex 5)"

paso "Archivos (Cloud Storage, privado)"
existe gcloud storage buckets describe "gs://$ARCHIVOS" ||
  gcloud storage buckets create "gs://$ARCHIVOS" --location="$REGION" --uniform-bucket-level-access --public-access-prevention
CORS=$(mktemp)
cat > "$CORS" <<EOF
[{"origin": ["$URL"], "method": ["PUT", "GET", "HEAD"], "responseHeader": ["content-type", "x-goog-content-length-range"], "maxAgeSeconds": 3600}]
EOF
gcloud storage buckets update "gs://$ARCHIVOS" --cors-file="$CORS" >/dev/null
rm -f "$CORS"
existe gcloud storage buckets describe "gs://$FUENTES" ||
  gcloud storage buckets create "gs://$FUENTES" --location="$REGION" --uniform-bucket-level-access --public-access-prevention

paso "Permisos"
# La API: entrar en su base de datos, sus archivos y firmar enlaces de subida y descarga.
gcloud projects add-iam-policy-binding "$P" --member="serviceAccount:$RUNTIME" --role=roles/cloudsql.client --condition=None >/dev/null
gcloud storage buckets add-iam-policy-binding "gs://$ARCHIVOS" --member="serviceAccount:$RUNTIME" --role=roles/storage.objectAdmin >/dev/null
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME" --member="serviceAccount:$RUNTIME" --role=roles/iam.serviceAccountTokenCreator >/dev/null
# El despliegue: construir, guardar la imagen y publicar el servicio. No ve ni los datos ni las claves.
for ROL in roles/run.admin roles/logging.logWriter; do
  gcloud projects add-iam-policy-binding "$P" --member="serviceAccount:$DESPLIEGUE" --role="$ROL" --condition=None >/dev/null
done
gcloud artifacts repositories add-iam-policy-binding bbyo --location="$REGION" --member="serviceAccount:$DESPLIEGUE" --role=roles/artifactregistry.writer >/dev/null
gcloud storage buckets add-iam-policy-binding "gs://$FUENTES" --member="serviceAccount:$DESPLIEGUE" --role=roles/storage.objectViewer >/dev/null
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME" --member="serviceAccount:$DESPLIEGUE" --role=roles/iam.serviceAccountUser >/dev/null
echo "   hecho"

desplegar
