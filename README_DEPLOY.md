# Google Cloud Run Deployment Guide

This guide explains how to containerize and deploy the Orthomate AI web application to Google Cloud Run with HTTPS, secrets, and fully automated CI/CD using Cloud Build.

## 1. Repository audit

| Item | Details |
| --- | --- |
| Language / framework | Node.js 20, TypeScript, Express API with a Vite/React frontend |
| Package manager | `npm` (lockfile: `package-lock.json`) |
| Build commands | `npm run build` → runs `vite build` (outputs `dist/public`) and bundles the Express server with esbuild into `dist/index.js` |
| Start command | `npm start` → `NODE_ENV=production node dist/index.js` |
| Local dev | `npm run dev` → `tsx server/index.ts` with Vite middleware |
| Port binding | The server now reads `process.env.PORT` (default `8080`) and listens on `0.0.0.0`. A `/healthz` route returns `200` for Cloud Run health checks. |
| Static assets | The Express server serves the static client bundle from `dist/public` (built by Vite) and provides API endpoints under `/api/*`. |

Environment variables referenced at runtime:
- `DATABASE_URL`
- `OPENAI_API_KEY`
- `OPENAI_API_KEY_ENV_VAR` (optional fallback)
- `ASSEMBLYAI_API_KEY`
- `FIREBASE_SERVICE_ACCOUNT_KEY`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_PRIVATE_KEY_COMPLETE`
- `FIREBASE_PRIVATE_KEY`
- `FIREBASE_PRIVATE_KEY_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_CLIENT_ID`
- `ENCRYPTION_KEY`
- `NODE_ENV` (set automatically to `production` in the container)

Build-time variables for the Vite frontend (baked into the static assets):
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

> ⚠️ Set the `VITE_*` variables with non-secret demo values if you do not want to expose production Firebase credentials inside the compiled frontend.

## 2. Running locally with Docker

1. **Create a `.env.local` file** with the minimum variables you need (never commit it):
   ```bash
   PORT=8080
   DATABASE_URL="postgres://user:pass@host:5432/db"   # or leave unset if not using Postgres yet
   OPENAI_API_KEY=sk-...
   ASSEMBLYAI_API_KEY=...
   FIREBASE_PROJECT_ID=...
   FIREBASE_CLIENT_EMAIL=...
   ENCRYPTION_KEY=...
   # ...add the remaining FIREBASE_* keys as needed
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

2. **Build the container locally**:
   ```bash
   docker build \
     --build-arg VITE_FIREBASE_API_KEY=$(grep VITE_FIREBASE_API_KEY .env.local | cut -d '=' -f2-) \
     --build-arg VITE_FIREBASE_AUTH_DOMAIN=$(grep VITE_FIREBASE_AUTH_DOMAIN .env.local | cut -d '=' -f2-) \
     --build-arg VITE_FIREBASE_PROJECT_ID=$(grep VITE_FIREBASE_PROJECT_ID .env.local | cut -d '=' -f2-) \
     --build-arg VITE_FIREBASE_STORAGE_BUCKET=$(grep VITE_FIREBASE_STORAGE_BUCKET .env.local | cut -d '=' -f2-) \
     --build-arg VITE_FIREBASE_MESSAGING_SENDER_ID=$(grep VITE_FIREBASE_MESSAGING_SENDER_ID .env.local | cut -d '=' -f2-) \
     --build-arg VITE_FIREBASE_APP_ID=$(grep VITE_FIREBASE_APP_ID .env.local | cut -d '=' -f2-) \
     -t orthomate-web:local .
   ```

3. **Run the container** (load runtime env vars from your `.env.local`):
   ```bash
   docker run --rm -p 8080:8080 --env-file .env.local orthomate-web:local
   ```

4. Visit http://localhost:8080/ (UI) and http://localhost:8080/healthz (health check).

## 3. Docker image overview

- Multi-stage build installs dependencies, compiles the frontend and server, prunes dev dependencies, and copies only what is needed into a distroless Node.js 20 runtime.
- The container sets `NODE_ENV=production`, listens on `$PORT` (`8080` default), and exposes a `/healthz` endpoint.
- Build arguments inject Vite `VITE_*` variables securely from Secret Manager during Cloud Build.

## 4. Google Cloud setup

```bash
export PROJECT_ID="my-gcp-project-id"
export REGION="us-central1"
export REPO_NAME="app"
export SERVICE_NAME="orthomate-web"

gcloud auth login
gcloud config set project $PROJECT_ID
```

### Enable APIs
```bash
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  iamcredentials.googleapis.com
```

### Artifact Registry (Docker)
```bash
gcloud artifacts repositories create $REPO_NAME \
  --repository-format=docker \
  --location=$REGION \
  --description="Orthomate container images" || true
```

### Deployment service account
```bash
gcloud iam service-accounts create cloud-run-deployer \
  --display-name="Cloud Run deployer"

for ROLE in \
  roles/artifactregistry.writer \
  roles/run.admin \
  roles/iam.serviceAccountUser \
  roles/secretmanager.secretAccessor; do
  gcloud projects add-iam-policy-binding $PROJECT_ID \
    --member="serviceAccount:cloud-run-deployer@$PROJECT_ID.iam.gserviceaccount.com" \
    --role="$ROLE"
done
```

### Cloud Build service account permissions
```bash
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
CLOUDBUILD_SA="${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${CLOUDBUILD_SA}" \
  --role="roles/artifactregistry.writer"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${CLOUDBUILD_SA}" \
  --role="roles/run.admin"

gcloud iam service-accounts add-iam-policy-binding \
  cloud-run-deployer@$PROJECT_ID.iam.gserviceaccount.com \
  --member="serviceAccount:${CLOUDBUILD_SA}" \
  --role="roles/iam.serviceAccountUser"

# Allow Cloud Build to read the build-time Vite secrets
for SECRET in \
  VITE_FIREBASE_API_KEY \
  VITE_FIREBASE_AUTH_DOMAIN \
  VITE_FIREBASE_PROJECT_ID \
  VITE_FIREBASE_STORAGE_BUCKET \
  VITE_FIREBASE_MESSAGING_SENDER_ID \
  VITE_FIREBASE_APP_ID; do
  gcloud secrets add-iam-policy-binding $SECRET \
    --member="serviceAccount:${CLOUDBUILD_SA}" \
    --role="roles/secretmanager.secretAccessor"
done
```

### Create Secret Manager secrets
Run once per secret (replace `actual-value`). Use `versions add` if the secret already exists.
```bash
# Runtime secrets
for SECRET in \
  DATABASE_URL \
  OPENAI_API_KEY \
  OPENAI_API_KEY_ENV_VAR \
  ASSEMBLYAI_API_KEY \
  FIREBASE_SERVICE_ACCOUNT_KEY \
  FIREBASE_PROJECT_ID \
  FIREBASE_PRIVATE_KEY_COMPLETE \
  FIREBASE_PRIVATE_KEY \
  FIREBASE_PRIVATE_KEY_ID \
  FIREBASE_CLIENT_EMAIL \
  FIREBASE_CLIENT_ID \
  ENCRYPTION_KEY; do
  echo -n "actual-value" | gcloud secrets create $SECRET --replication-policy=automatic --data-file=- 2>/dev/null \
    || echo -n "actual-value" | gcloud secrets versions add $SECRET --data-file=-
done

# Build-time Vite secrets (optional demo values)
for SECRET in \
  VITE_FIREBASE_API_KEY \
  VITE_FIREBASE_AUTH_DOMAIN \
  VITE_FIREBASE_PROJECT_ID \
  VITE_FIREBASE_STORAGE_BUCKET \
  VITE_FIREBASE_MESSAGING_SENDER_ID \
  VITE_FIREBASE_APP_ID; do
  echo -n "actual-value" | gcloud secrets create $SECRET --replication-policy=automatic --data-file=- 2>/dev/null \
    || echo -n "actual-value" | gcloud secrets versions add $SECRET --data-file=-
done
```

Grant the Cloud Run runtime service account access to the runtime secrets:
```bash
for SECRET in \
  DATABASE_URL \
  OPENAI_API_KEY \
  OPENAI_API_KEY_ENV_VAR \
  ASSEMBLYAI_API_KEY \
  FIREBASE_SERVICE_ACCOUNT_KEY \
  FIREBASE_PROJECT_ID \
  FIREBASE_PRIVATE_KEY_COMPLETE \
  FIREBASE_PRIVATE_KEY \
  FIREBASE_PRIVATE_KEY_ID \
  FIREBASE_CLIENT_EMAIL \
  FIREBASE_CLIENT_ID \
  ENCRYPTION_KEY; do
  gcloud secrets add-iam-policy-binding $SECRET \
    --member="serviceAccount:cloud-run-deployer@$PROJECT_ID.iam.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor"
done
```

## 5. Manual Cloud Run deployment

One-liner (after `gcloud auth login` and `gcloud config set project`):
```bash
export SHORT_SHA=$(git rev-parse --short HEAD)
gcloud builds submit --tag ${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/web:${SHORT_SHA}

gcloud run deploy ${SERVICE_NAME} \
  --image ${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/web:${SHORT_SHA} \
  --region ${REGION} \
  --platform managed \
  --allow-unauthenticated \
  --max-instances 5 \
  --concurrency 80 \
  --cpu 1 \
  --memory 512Mi \
  --service-account cloud-run-deployer@${PROJECT_ID}.iam.gserviceaccount.com \
  --set-env-vars NODE_ENV=production \
  --set-secrets "DATABASE_URL=DATABASE_URL:latest,OPENAI_API_KEY=OPENAI_API_KEY:latest,ASSEMBLYAI_API_KEY=ASSEMBLYAI_API_KEY:latest,FIREBASE_SERVICE_ACCOUNT_KEY=FIREBASE_SERVICE_ACCOUNT_KEY:latest,FIREBASE_PROJECT_ID=FIREBASE_PROJECT_ID:latest,FIREBASE_PRIVATE_KEY_COMPLETE=FIREBASE_PRIVATE_KEY_COMPLETE:latest,FIREBASE_PRIVATE_KEY=FIREBASE_PRIVATE_KEY:latest,FIREBASE_PRIVATE_KEY_ID=FIREBASE_PRIVATE_KEY_ID:latest,FIREBASE_CLIENT_EMAIL=FIREBASE_CLIENT_EMAIL:latest,FIREBASE_CLIENT_ID=FIREBASE_CLIENT_ID:latest,ENCRYPTION_KEY=ENCRYPTION_KEY:latest"
```

Annotated deploy (replace `${SHORT_SHA}` with a tag or reuse from Cloud Build):
1. Submit the build to Cloud Build (pushes the image to Artifact Registry).
2. Deploy to Cloud Run with the recommended resource settings and secret bindings.
3. Cloud Run provides an HTTPS URL automatically; DNS or custom domain mappings can be added later via `gcloud run domain-mappings`.

## 6. CI/CD with Cloud Build

`cloudbuild.yaml` (already checked into the repo) performs:
1. Docker build with secret build arguments for Vite.
2. Push image to Artifact Registry.
3. Deploy to Cloud Run using the deployer service account.

### Trigger setup
```bash
gcloud beta builds triggers create cloud-source-repositories \
  --name="orthomate-main-deploy" \
  --repo="<GIT_REPO_NAME>" \
  --branch-pattern="^main$" \
  --build-config="cloudbuild.yaml" \
  --substitutions="_REGION=${REGION},_SERVICE=${SERVICE_NAME},_REPO=${REPO_NAME}"
```
If the code is hosted on GitHub, create a GitHub trigger instead:
```bash
gcloud beta builds triggers create github \
  --name="orthomate-main-deploy" \
  --repo-owner="<github-user-or-org>" \
  --repo-name="<repo-name>" \
  --branch-pattern="^main$" \
  --build-config="cloudbuild.yaml" \
  --substitutions="_REGION=${REGION},_SERVICE=${SERVICE_NAME},_REPO=${REPO_NAME}"
```
Grant the trigger permissions when prompted. Every push to `main` will build, push, and deploy automatically.

## 7. Security & performance notes

- The final image is distroless Node.js 20 running as a non-root user, minimizing the attack surface.
- Secrets are injected at runtime via Secret Manager; no `.env` files are committed or baked into the image.
- `NODE_ENV=production` is set automatically in the container to disable dev-only features.
- `/healthz` responds with `{"status":"ok"}` and is safe to use for Cloud Run health checks.
- Cloud Run concurrency (80), CPU (1 vCPU), memory (512Mi), and max instances (5) are sane defaults. Tune according to load.
- Consider enabling min instances for cold-start sensitive workloads (`--min-instances 1`) once you understand the cost impact.
- The frontend bundle is large (>1 MB gzipped). Investigate code splitting to improve first-load performance.
- CORS is enforced by Express middleware; update policies if the frontend is served from a different domain.

## 8. Verification checklist

- [ ] `docker build` succeeds locally using the provided Dockerfile.
- [ ] `docker run -p 8080:8080` serves the UI and `/healthz` returns HTTP 200.
- [ ] `gcloud builds submit` pushes the image to Artifact Registry.
- [ ] Cloud Build trigger passes for pushes to `main`.
- [ ] Cloud Run service URL loads the SPA and API.
- [ ] Cloud Run logs confirm secrets resolved (e.g., successful OpenAI/Firebase connections).
- [ ] Static assets load without 404s and API endpoints respond with expected data.

## 9. Troubleshooting tips

- **Missing secrets** → Cloud Run will log `permission denied` or `UNAUTHENTICATED`; verify Secret Manager IAM for the runtime service account.
- **Build fails** → Ensure all `VITE_*` secrets are populated or remove the build arguments if using demo defaults.
- **OpenAI/Firebase errors** → Double-check the corresponding secrets and that billing is enabled for the GCP project.
- **Large bundle warnings** → Use dynamic imports or code splitting in Vite to reduce bundle size if lighthouse scores matter.

---

## Next steps

1. Clone the repository and check out `main`.
2. Run through **Google Cloud setup** (enable APIs, create Artifact Registry, service account, and secrets).
3. Commit the provided `Dockerfile`, `.dockerignore`, `cloudbuild.yaml`, and `README_DEPLOY.md`.
4. Push to GitHub (or your repo host) and create a Cloud Build trigger for branch `main`.
5. Push a commit to `main`; Cloud Build will build, push, and deploy to Cloud Run automatically.
6. Visit the Cloud Run HTTPS URL and verify `/healthz` returns `200`.
