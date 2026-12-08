# Deploying Findora AI & Running Without Firebase

## Option A: Run Locally Without Firebase (Recommended for Local Evaluation)
Findora AI runs end-to-end on `localhost` without any Firebase account or cloud credentials:
1. Leave all `FIREBASE_*` variables empty in `.env`, all `VITE_FIREBASE_*` variables empty in `frontend/.env`, and keep `ALLOW_DEV_AUTH=true`.
2. Leave `GEMINI_API_KEY=` empty to use deterministic heuristic matching, or set it to enable live Gemini multimodal AI.
3. Start backend & frontend in two PowerShell terminals:
   ```powershell
   # Terminal 1 (Backend)
   cd backend
   python -m uvicorn app.main:app --reload --port 8080

   # Terminal 2 (Frontend)
   cd frontend
   npm run dev
   ```
4. Data (`backend/data/findora_dev.db`) and uploaded images (`backend/data/uploads/`) persist locally across server restarts.

> [!WARNING]
> **Why SQLite & local uploads are NOT suitable for production on Cloud Run**: Cloud Run instances run on a stateless, ephemeral container filesystem. When Cloud Run scales to zero, restarts an instance, or routes requests across multiple instances, local SQLite databases (`backend/data/findora_dev.db`) and files in `backend/data/uploads/` are lost or inconsistent. For a quick single-instance Cloud Run demo without Firebase, pass `--max-instances 1`; for persistent production, use **Cloud Firestore** and **Firebase Storage** (Option C below).

---

## Option B: Deploy on Vercel (Frontend + FastAPI Serverless)

The repository includes [vercel.json](./vercel.json), [api/index.py](./api/index.py), and root [requirements.txt](./requirements.txt) for deploying both the React/Vite SPA and FastAPI backend on Vercel.

### Steps
1. Push your repo to GitHub (verify `.env` and `backend/.env` are NOT committed), or install the Vercel CLI:
   ```powershell
   npm i -g vercel
   vercel login
   ```
2. In the **Vercel Dashboard → Project Settings → Environment Variables** (or via `vercel env add`), configure:
   - `APP_ENV=production`
   - `ALLOW_DEV_AUTH=true` (for demo mode without Firebase)
   - `DEV_JWT_SECRET=YOUR_DEV_JWT_SECRET`
   - `GEMINI_API_KEY=YOUR_NEW_KEY`
   - `GEMINI_MODEL=gemini-2.5-flash`
   - *(Leave `FIREBASE_*` and `VITE_FIREBASE_*` empty to use local fallback mode, or fill them for persistent Firestore + Firebase Storage).*
3. Deploy from the repository root (`prompt_wars/`):
   ```powershell
   vercel --prod
   ```
4. Verify `https://<your-vercel-domain>/api/health`.

> [!WARNING]
> **Vercel Serverless Ephemeral Storage**: When `VERCEL` is detected and Firebase is not configured, Findora AI automatically stores SQLite and uploaded images under `/tmp/findora_data/` because Vercel's code directory is read-only. `/tmp` is ephemeral across serverless cold starts and separate function instances—great for quick stateless/demo testing, while **Firebase (Firestore + Storage)** or a single-instance container (Render / Cloud Run `--max-instances 1`) is recommended if you need data to persist across restarts.

---

## Option C: Deploy Demo Mode to Google Cloud Run (No Firebase)

To deploy a quick hackathon demo on Cloud Run without Firebase (using `sqlite_fallback`, `local_disk_fallback`, `dev_fallback`, and live Gemini):

```bash
gcloud run deploy findora-ai \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --max-instances 1 \
  --set-env-vars "APP_ENV=production,ALLOW_DEV_AUTH=true,DEV_JWT_SECRET=YOUR_DEV_JWT_SECRET,GEMINI_API_KEY=YOUR_NEW_KEY,GEMINI_MODEL=gemini-2.5-flash"
```

> Replace `YOUR_NEW_KEY` and `YOUR_DEV_JWT_SECRET` with your own values (or use `--set-secrets` with Google Secret Manager). Keep all `FIREBASE_*` variables unset/empty to stay in local fallback mode.

---

## Option C: Deploy Production Mode to Google Cloud Run (With Firebase)

### 1. Prerequisites
1. Install the Google Cloud CLI (`gcloud`) and authenticate:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_GCP_PROJECT_ID
   ```
2. Enable required GCP APIs:
   ```bash
   gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com
   ```
3. Configure optional cloud services for persistent production hosting:
   - **Gemini API Key** (`GEMINI_API_KEY`) from Google AI Studio
   - **Firebase Project** with Firebase Authentication, Cloud Firestore (Native mode), Firebase Storage bucket, and a Service Account JSON key

### 2. Store Secrets in Google Secret Manager
```bash
printf '%s' "YOUR_GEMINI_API_KEY" | gcloud secrets create findora-gemini-key --data-file=-
gcloud secrets create findora-firebase-sa --data-file=./service-account.json
```

### 3. Build & Deploy to Cloud Run
From the repository root (`prompt_wars/`):
```bash
gcloud run deploy findora-ai \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "APP_ENV=production,ALLOW_DEV_AUTH=false,FIREBASE_PROJECT_ID=YOUR_FIREBASE_PROJECT_ID,FIREBASE_STORAGE_BUCKET=YOUR_FIREBASE_PROJECT_ID.appspot.com,GEMINI_MODEL=gemini-2.5-flash" \
  --set-secrets "GEMINI_API_KEY=findora-gemini-key:latest,FIREBASE_SERVICE_ACCOUNT_JSON=findora-firebase-sa:latest"
```

### 4. Verify Production Health
Once Cloud Run outputs your service URL:
1. Check `GET https://<cloud-run-url>/health` and `GET https://<cloud-run-url>/api/health`.
2. Confirm `services.database == "firestore"` and `services.storage == "firebase_storage"`.
3. Add your Cloud Run domain to **Firebase Console → Authentication → Settings → Authorized Domains**.
