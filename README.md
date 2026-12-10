---
title: Intelligent Diabetes Assistant
sdk: docker
app_port: 7860
---

# GlucoSense AI — Intelligent Diabetes Detection & Lifestyle Management Assistant

A full-stack, bilingual (**English / Arabic RTL**) digital health platform for daily blood glucose tracking, machine-learning diabetes risk estimation, culturally tailored meal planning, emergency triage guidance, medical PDF report generation, and role-based administration.

> **Medical Disclaimer:** This application is an educational, self-management, and risk estimation tool. It does **not** diagnose medical conditions, replace qualified healthcare professionals, or authorize changes to medication or insulin dosages.

---

## Key Features

- **Machine Learning Risk Assessment:** Multi-cohort trained Random Forest ensemble (`server/mlTrainer.ts` + optional FastAPI scikit-learn pipeline) evaluating clinical & lifestyle biomarkers with transparent factor explanations and model evaluation metrics (Accuracy, Precision, Recall, F1, ROC-AUC).
- **Daily Blood Glucose Tracking:** Multi-timing logging (`fasting`, `pre-meal`, `post-meal`, `bedtime`, `random`) with automatic `mg/dL` ↔ `mmol/L` conversion and instant clinical range classification.
- **Interactive Analytics Dashboard:** Three responsive **Chart.js** visualizations covering longitudinal glucose trends, timing-based averages, and clinical category distribution.
- **Bilingual Support (EN / AR):** Seamless English (LTR) and Arabic (RTL) switching across every page, chart, and report.
- **Nutrition & Meal Assistant:** Low-glycemic Mediterranean and Middle Eastern meal recommendations organized by Breakfast, Lunch, and Dinner.
- **Bilingual Health Assistant & Emergency Triage:** Guided workflows for acute hypoglycemia and hyperglycemia with customizable emergency hotlines.
- **Medical History & PDF Reports:** Searchable, filterable reading logs with one-click clinical PDF export (`jsPDF`) and optional email delivery.
- **Cloud Persistence & Role-Based Admin Console:** Firebase Auth + Cloud Firestore per-user data isolation, strict Firestore security rules, and an admin console for user management, real-time role promotion/demotion, and ML model diagnostics.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Chart.js, react-chartjs-2, Lucide React, jsPDF |
| **Full-Stack Server** | Node.js, Express, TypeScript (`tsx`), Nodemailer, Custom Random Forest ML Trainer |
| **Cloud Database & Auth** | Firebase Authentication, Cloud Firestore (with hardened `firestore.rules`) |
| **Optional Python ML Backend** | Python 3.10+, FastAPI, SQLAlchemy 2, PostgreSQL, Pydantic v2, scikit-learn, Pandas, NumPy |
| **Containerization** | Docker & Docker Compose |

---

## Project Structure

```text
.
├── src/                        # React 19 + TypeScript + Tailwind CSS frontend
│   ├── components/             # Shared UI (Navbar, Sidebar, ReadingModal, EmergencyModal, DisclaimerBanner)
│   ├── contexts/               # AuthContext, HealthDataContext
│   ├── data/                   # Educational articles, meal plans, emergency protocols
│   ├── firebase/               # Env-driven Firebase Auth & Firestore initialization
│   ├── i18n/                   # English (LTR) & Arabic (RTL) localization
│   ├── pages/                  # Landing, Auth, Dashboard, Risk, Tracking, Meals, Chat, History, Education, Profile, Admin
│   ├── services/               # API client, Firestore service, glucose analysis, PDF export, email client
│   └── types/                  # Shared TypeScript interfaces
├── server.ts                   # Express full-stack server (API routes, auth, email, ML endpoints, Vite middleware)
├── server/mlTrainer.ts         # Multi-cohort Random Forest trainer & inference engine
├── data/                       # Clinical benchmark CSV datasets & serialized trained_model.json
├── backend/                    # Optional Python FastAPI + PostgreSQL + scikit-learn service
│   ├── app/                    # Routers, SQLAlchemy models, Pydantic schemas, JWT security, ML predictor
│   ├── tests/                  # Pytest automated API test suite
│   ├── train_model.py          # Reproducible scikit-learn Random Forest training script
│   └── requirements.txt        # Python dependencies
├── firestore.rules             # Hardened Cloud Firestore RBAC & per-user ownership rules
├── firebase-blueprint.json     # Firestore data model & schema definitions
├── docker-compose.yml          # Env-driven PostgreSQL + FastAPI + React container setup
├── .env.example                # Environment variable template (no secrets)
└── package.json                # Node.js / Vite / Express dependencies & scripts
```

---

## Local Installation & Setup

### Prerequisites

- **Node.js** `v18+` (with `npm` or `bun`)
- **Firebase project** with Authentication (Email/Password and/or Google) and Cloud Firestore enabled
- *(Optional)* **Python 3.10+** and **PostgreSQL 16** if you also want to run the standalone FastAPI backend

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd glucosense-diabetes-assistant
```

### 2. Configure Environment Variables

Create your local `.env` file from the provided template:

```bash
cp .env.example .env
```

Open `.env` and fill in your own values (never commit `.env` to Git):

```env
# Server
PORT=3000
APP_URL=http://localhost:3000

# Firebase Web App Configuration (from Firebase Console -> Project Settings)
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_DATABASE_ID=(default)

# Server-Side Admin Credentials (set strong values before deploying)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_strong_admin_password
ML_ADMIN_API_KEY=your_strong_ml_api_key
```

> **Optional Email Delivery:** If you want automated PDF medical report emails or verification emails, configure either `RESEND_API_KEY`, `SUPABASE_*`, or `SMTP_USER` / `SMTP_PASS` (Gmail App Password) in `.env`.

### 3. Deploy Firestore Security Rules

Deploy the included `firestore.rules` to your Firebase project via the Firebase CLI (and review them to ensure they match your project's admin email and deployment policies):

```bash
firebase deploy --only firestore:rules
```

### 4. Install Dependencies & Start the App

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Build for Production

```bash
npm run build
NODE_ENV=production npm start
```

---

## Optional: Running the Standalone Python FastAPI Backend

If you want to run the PostgreSQL + scikit-learn FastAPI microservice alongside or independently:

```bash
cd backend
cp .env.example .env   # Fill in DATABASE_URL, SECRET_KEY, and optional SMTP settings
python3 -m venv venv
source venv/bin/activate   # On Windows: .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python train_model.py
pytest tests/ -v
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Or run the full Docker stack after setting `POSTGRES_PASSWORD` and `SECRET_KEY` in `.env`:

```bash
docker compose up --build -d
```

---

## Deploying to Hugging Face Spaces (Docker SDK)

This repository is pre-configured for **Hugging Face Spaces (`sdk: docker`)** running as non-root UID `1000` on port `7860`:

1. **Create a Space** on Hugging Face using the **Docker** SDK (blank template) and push this repository.
2. **Add Build-Time Variables** (*Settings → Variables*):
   - `VITE_APP_NAME` (e.g., `Intelligent Diabetes Assistant`)
   - `VITE_API_URL` (leave empty `""` so frontend requests use same-origin `/api/...`)
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_DATABASE_ID`
3. **Add Runtime Secrets** (*Settings → Secrets*):
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ML_ADMIN_API_KEY`, `OWNER_ADMIN_EMAIL`
   - **Google Apps Script HTTPS Email Relay** (recommended on Hugging Face Spaces because outbound SMTP ports 25/465/587 are blocked):
     - `EMAIL_WEBHOOK_URL` — your deployed Google Apps Script Web App HTTPS URL (`https://script.google.com/macros/s/.../exec`)
     - `EMAIL_WEBHOOK_SECRET` — shared secret token verified by your Apps Script (`payload.token`)
     - Expected JSON payload sent via HTTP POST (following redirects): `{ "token": "...", "to": "...", "subject": "...", "html": "...", "text": "..." }` returning `{ "ok": true }`.
     - Local development automatically falls back to `SMTP_*` only when `EMAIL_WEBHOOK_URL` is unset.

---

## Security & Privacy Highlights

- All private API keys, SMTP credentials, database URLs, and admin passwords are loaded exclusively from environment variables (`.env` is gitignored).
- User health readings and profiles are strictly isolated per authenticated user via server-side checks and Cloud Firestore security rules.
- Admin actions (role promotion/demotion, user deletion, ML retraining) require verified admin authentication, and demoting an admin immediately invalidates their admin token.
- Session signing secrets fall back to an ephemeral in-memory random key when `SESSION_SECRET` is not set and are never written to local files.
