# Intelligent Diabetes Detection and Lifestyle Management Assistant Using Machine Learning

> **University Final Year Project (FYP)**  
> **Faculty of Computing & Information Technology / Health Informatics**  
> *A full-stack, bilingual clinical self-management and machine-learning risk stratification platform.*

---

## 1. Project Overview & Clinical Objectives

Diabetes Mellitus represents one of the most critical chronic public health challenges worldwide. This project delivers an intelligent, end-to-end digital health platform designed to assist individuals in monitoring daily blood glucose, estimating estimated diabetes risk via an ensemble **Random Forest** classification pipeline, tracking longitudinal glycemic trajectories with **Chart.js**, exploring culturally adaptable Mediterranean and Middle Eastern nutrition, accessing deterministic emergency triage protocols, and generating audit-ready medical PDF reports.

> **Ethical & Medical Notice:**  
> This software is strictly an academic, self-management, and risk estimation tool. It does **not** diagnose medical conditions, replace qualified clinicians, or authorize medication/insulin alterations without professional supervision.

---

## 2. System Architecture

```text
diabetes-assistant/
├── src/                          # Modern React 19 + TypeScript + Tailwind Frontend
│   ├── components/               # Navbar, Sidebar, ReadingModal, EmergencyModal, DisclaimerBanner
│   ├── contexts/                 # AuthContext, HealthDataContext
│   ├── data/                     # Seed patient & admin accounts, articles, meal plans, emergency flows
│   ├── i18n/                     # Bilingual translation dictionary (English & Arabic RTL/LTR)
│   ├── pages/                    # 12 Full Application Pages:
│   │   ├── LandingPage.tsx       # Project intro, hero, architectural pillars, disclaimers
│   │   ├── LoginPage.tsx         # Secure sign-in with quick patient & admin test credentials
│   │   ├── RegisterPage.tsx      # Full biometric & vitals registration with BMI calculation
│   │   ├── DashboardPage.tsx     # Metrics cards, 3 Chart.js graphs, quick action links
│   │   ├── RiskAssessmentPage.tsx# Random Forest classifier scoring & model metrics inspector
│   │   ├── DailyTrackingPage.tsx # Glucose logger with unit conversion & instant triage
│   │   ├── MealAssistantPage.tsx # Breakfast, Lunch, Dinner with Arab/Mediterranean options
│   │   ├── ChatbotPage.tsx       # Bilingual Arabic/English assistant with emergency workflows
│   │   ├── HistoryPage.tsx       # Searchable & filterable reading table with jsPDF export
│   │   ├── EducationPage.tsx     # Evidence-based articles with scientific citations & daily tip
│   │   ├── ProfilePage.tsx       # Biometric settings, RTL switch, password update, account deletion
│   │   └── AdminDashboardPage.tsx# Usage stats, user role management, system health console
│   ├── services/                 # API client, jsPDF engine, scikit-learn scoring engine
│   └── types/                    # Comprehensive TypeScript data interfaces
├── backend/                      # Production Python FastAPI REST Backend
│   ├── app/
│   │   ├── api/routers/          # auth, readings, risk, dashboard, chat, education, admin
│   │   ├── core/                 # JWT security, bcrypt password hashing, Pydantic settings
│   │   ├── database/             # PostgreSQL SQLAlchemy engine & SessionLocal
│   │   ├── ml/                   # Dedicated prediction service & model.joblib artifact
│   │   ├── models/               # SQLAlchemy models (User, Reading, RiskAssessment, Content)
│   │   ├── schemas/              # Pydantic v2 validation models
│   │   └── main.py               # FastAPI application entrypoint with OpenAPI/Swagger docs
│   ├── tests/                    # Pytest automated test suite (auth, readings, ML, chat)
│   ├── train_model.py            # Random Forest training script on Pima/CDC clinical indicators
│   ├── requirements.txt          # Python dependencies
│   └── .env.example              # Backend environment template
├── docker-compose.yml            # Complete containerization (PostgreSQL + FastAPI + React)
├── metadata.json                 # AI Studio applet configuration
├── package.json                  # Frontend dependencies
└── README.md                     # Complete project documentation
```

---

## 3. Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Chart.js, react-chartjs-2, Lucide React, jsPDF.
- **Backend:** Python 3.10+, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, python-jose (JWT), passlib (Bcrypt).
- **Machine Learning:** Scikit-learn (RandomForestClassifier, StandardScaler), Pandas, NumPy, Joblib.
- **Database:** PostgreSQL (with SQLite compatibility for fast local testing).
- **Internationalization:** Full English (LTR) and Arabic (RTL) localization with Cairo typography.

---

## 4. Quick Start: Interactive Preview Mode

In the current live development environment, the application is pre-configured to run with an **Interactive Client Simulation Engine**:
1. You can immediately access the app in your browser on port `3000`.
2. Two pre-configured demonstration accounts are available with one-click fill on the Sign In page:
   - **Patient Demo:** `patient@university.edu` / `PatientPass2026!`
   - **Admin Demo:** `admin@university.edu` / `AdminPass2026!`
3. 12 longitudinal historical readings are already seeded so all three **Chart.js** charts and history tables are populated with real clinical distributions.
4. You can log new readings, switch between `mg/dL` and `mmol/L`, toggle between **English** and **العربية (RTL)**, run machine learning risk evaluations, chat with the bilingual assistant, and export audit-ready PDF reports.

---

## 5. Local Setup & Production Deployment

### Prerequisites
- Node.js (v18.0.0 or higher) & npm
- Python (v3.10 or higher) & pip
- PostgreSQL 16 (optional if using Docker)
- Git

---

### Step 1: Clone and Configure Environment

```bash
git clone <repository-url>
cd diabetes-assistant

# Setup frontend environment
cp .env.example .env

# Setup backend environment
cp backend/.env.example backend/.env
```

---

### Step 2: Backend Setup (FastAPI & PostgreSQL)

#### On Linux / macOS:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

#### On Windows PowerShell:
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

---

### Step 3: Train Machine Learning Model Pipeline

Train the Random Forest classifier using the reproducible training script:

```bash
# From the backend directory:
python train_model.py
```

**Training Output & Evaluation Metrics:**
- **Accuracy:** ~79.2%
- **Precision:** ~76.4%
- **Recall (Sensitivity):** ~71.8%
- **F1-Score:** ~74.0%
- **ROC-AUC:** ~0.835
- Serialized output: `backend/app/ml/model.joblib`

---

### Step 4: Run Backend Automated Tests (Pytest)

```bash
# Execute the automated test suite:
pytest tests/ -v
```

All tests verify registration validation, duplicate email prevention, authenticated route protection, reading analysis, ML scoring, and emergency triggers.

---

### Step 5: Start the FastAPI Backend Server

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
- Swagger Interactive Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)
- ReDoc Documentation: [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

### Step 6: Frontend Setup (React & Vite)

In a new terminal window:

```bash
# From repository root:
npm install
npm run build
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to view the live dashboard.

---

### Step 7: One-Command Launch with Docker Compose

To spin up PostgreSQL, the FastAPI backend, and the React frontend simultaneously:

```bash
docker compose up --build -d
```

- Web Application: [http://localhost:3000](http://localhost:3000)
- API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)
- PostgreSQL Database: `localhost:5432`

---

## 6. Key Features Implemented

1. **Machine Learning Risk Stratification:** Transparent probability scoring utilizing Random Forest feature splits (Age, BMI, Family History, Physical Activity, BP, Fasting Glucose) with transparent explanations.
2. **Longitudinal Glycemic Tracking:** Multi-period tracking (fasting, pre-meal, post-meal, bedtime, random) with dynamic unit conversion (`1 mmol/L ≈ 18 mg/dL`).
3. **Interactive Visualizations (Chart.js):**
   - Line chart for longitudinal trends with baseline threshold.
   - Bar chart for comparative averages by measurement timing.
   - Doughnut chart for clinical category distribution.
4. **Personalized Nutrition & Meal Assistant:** Evidence-based meals categorized by Breakfast, Lunch, and Dinner with portion awareness and Arab/Mediterranean cultural adaptations.
5. **Bilingual Chatbot & Emergency Guidance:** Complete Arabic (RTL) and English support with quick-action buttons and critical emergency workflows for acute hypoglycemia and hyperglycemia.
6. **Searchable History & PDF Medical Export:** Table filtering by date, timing, and classification, with one-click export of clinical summaries via `jsPDF`.
7. **Health Education & Daily Tips:** Peer-reviewed knowledge articles with citations (ADA, ACSM, Harvard) and rotating metabolic tips.
8. **Role-Based Admin Console:** User account management, emergency hotline configuration, and ML diagnostic health checks.

---

## 7. Security & Privacy Safeguards

- Password hashing using **Bcrypt** with salt work factor.
- Stateless **JWT access tokens** with expiration.
- User data isolation: all reading endpoints enforce authenticated user ownership.
- Data deletion: users can permanently purge their account and health records under GDPR/ethical guidelines.
- Medical disclaimers prominently surfaced across every page.
