# Findora AI — The Lost & Found Detective

An AI-powered Lost & Found platform built for **PromptWars × NIAT_KKH** with **React + Vite + Tailwind CSS**, **FastAPI**, optional **Gemini Multimodal AI**, and optional **Firebase / Google Cloud Run** support.

**Firebase is completely optional.** Findora AI runs reliably out of the box on `localhost` using SQLite, local disk image storage, and Local Dev Auth.

## Key Capabilities
- **Zero-Firebase Local Default**: Uses SQLite (`backend/data/findora_dev.db`), local disk uploads (`backend/data/uploads/` served at `/api/uploads/...`), and Local Dev Auth (`ALLOW_DEV_AUTH=true`) whenever `FIREBASE_*` and `VITE_FIREBASE_*` are left empty.
- **Multimodal Item Intake**: Validates required metadata and uploaded images (`JPG`, `PNG`, `WebP` up to 5 MB) with duplicate-submission protection (`idempotency_key`).
- **Gemini Multimodal + Modular Weighted Matching**: Uses Gemini Vision when `GEMINI_API_KEY` is set, or transparent deterministic heuristics when empty. Reports without a photo exclude the Visual component (`0%`) and re-normalize the remaining weights (`text`, `category`, `location`, `date`).
- **Zero-Leak Ownership Verification Agent**: Generates tailored ownership questions using private identifying details without ever exposing hidden answers to claimants. Uncertain cases automatically route to **Admin Review**; ownership is never auto-granted from match score alone.
- **7-Stage Agentic Workflow**: `Report Submitted` → `AI Analysis` → `Candidate Matching` → `Ownership Verification` → `User Notification` → `Admin Review` → `Recovery Confirmation`.
- **In-App Notifications**: Alerts for potential matches, verification requests, verification results (including admin decisions), recovery requests, and recovery confirmations with unread badge counts.

---

## Run Locally Without Firebase (Windows / PowerShell)

### 1. Environment Variables (Leave Firebase & Optional Keys Empty)
Copy `.env.example` to `.env` (already pre-created for local development) and `frontend/.env.example` to `frontend/.env`.

Leave these variables **empty**:
- Root `.env`: `FIREBASE_PROJECT_ID=`, `FIREBASE_STORAGE_BUCKET=`, `GOOGLE_APPLICATION_CREDENTIALS=`, `FIREBASE_SERVICE_ACCOUNT_JSON=`, and optionally `GEMINI_API_KEY=` (leave empty for heuristic fallback, or paste a Gemini API key for live AI matching).
- `frontend/.env`: `VITE_FIREBASE_API_KEY=`, `VITE_FIREBASE_AUTH_DOMAIN=`, `VITE_FIREBASE_PROJECT_ID=`, `VITE_FIREBASE_STORAGE_BUCKET=`, `VITE_FIREBASE_MESSAGING_SENDER_ID=`, `VITE_FIREBASE_APP_ID=`.
- Ensure `ALLOW_DEV_AUTH=true` in `.env` (default).

### 2. Start Backend (PowerShell Terminal 1)
```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8080
```
Wait for `Application startup complete.` SQLite data and uploaded images persist across restarts under `backend/data/`.

### 3. Start Frontend (PowerShell Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Click **Sign In** and use the **Demo User** (`alex@campus.edu`) or **Demo Admin** (`admin@findora.ai`) quick buttons (or enter any email/name).

### 4. Run Automated Tests & Production Build
```powershell
# Backend tests
cd backend
python -m pytest -v

# Frontend tests & production build
cd frontend
npm test
npm run build
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for **Vercel** (`vercel --prod` using `vercel.json` + `api/index.py`) and **Google Cloud Run** deployment instructions.
