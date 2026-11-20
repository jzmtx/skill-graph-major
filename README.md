# SkillGraph AI — Institutional Placement & Competency Platform

SkillGraph AI is an enterprise-grade, market-driven placement and competency verification platform. It dynamically bridges academia and industry by analyzing live employment market demands, generating verified career roadmaps, and providing objective competency benchmarking for students, placement cells, corporate recruiters, and alumni.

---

## 📋 Table of Contents
1. [Prerequisites](#1-prerequisites)
2. [Quick Start for College Labs (1-Click Automation)](#2-quick-start-for-college-labs-1-click-automation)
3. [Manual Installation & Setup](#3-manual-installation--setup)
4. [Pre-Seeded Demo Accounts](#4-pre-seeded-demo-accounts)
5. [System Architecture](#5-system-architecture)
6. [Environment Configuration](#6-environment-configuration)
7. [Docker Deployment (Optional)](#7-docker-deployment-optional)
8. [Troubleshooting & FAQ](#8-troubleshooting--faq)

---

## 1. Prerequisites

Before installing the application on the lab workstation, ensure the following base runtimes are installed:

| Software | Recommended Version | Purpose | Download Link |
| :--- | :--- | :--- | :--- |
| **Python** | **3.10 to 3.12** | Runs the FastAPI backend & AI engine | [python.org/downloads](https://www.python.org/downloads/) *(Ensure "Add Python to PATH" is checked)* |
| **Node.js** | **v18, v20, or v22 (LTS)** | Runs the Next.js frontend | [nodejs.org](https://nodejs.org/) |
| **Web Browser** | Latest Google Chrome or Edge | Client web portal | Pre-installed on Windows |

---

## 2. Quick Start for College Labs (1-Click Automation)

To run the application on a lab PC without typing terminal commands, use the automated batch scripts located in the root directory:

### Step 1: Install Dependencies (Run Once Only)
Double-click **`install_dependencies.bat`**.  
* Automatically creates the Python virtual environment (`venv`).
* Installs all backend packages from `requirements.txt`.
* Installs all frontend dependencies via `npm install`.
* Once finished, the terminal displays `SUCCESS: All dependencies are installed and ready!`.

### Step 2: Start the Application
Double-click **`run_project.bat`**.  
* Starts the **FastAPI Backend** on `http://localhost:8000`.
* Starts the **Next.js Frontend** on `http://localhost:3000`.
* Displays the demo login credentials in the launcher console.
* Automatically opens `http://localhost:3000` in your default browser.

### Step 3: Stop the Application
Double-click **`stop_project.bat`**.  
* Cleanly terminates the background processes on ports `8000` and `3000` to prevent "port already in use" errors.

---

## 3. Manual Installation & Setup

If you prefer to run the backend and frontend services manually from the terminal:

### Backend Setup (FastAPI)
```bash
# 1. Navigate to backend directory
cd backend

# 2. Create Python virtual environment
python -m venv venv

# 3. Activate virtual environment
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Windows Command Prompt (CMD):
.\venv\Scripts\activate.bat
# Linux / macOS:
source venv/bin/activate

# 4. Install backend dependencies
pip install -r requirements.txt

# 5. Start the FastAPI server
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
* The backend API documentation will be available at: `http://localhost:8000/docs`

### Frontend Setup (Next.js)
```bash
# 1. Open a new terminal and navigate to frontend directory
cd frontend

# 2. Install Node dependencies
npm install

# 3. Start Next.js development server
npm run dev
```
* The web portal will be accessible at: `http://localhost:3000`

---

## 4. Pre-Seeded Demo Accounts

The database includes 18 pre-seeded institutional accounts across 4 roles.  
**Password for all demo accounts:** `Acntname@123` *(case-sensitive, matching the account name)*.

### Key Showcase Accounts:

| Platform Role | Name | Email | Password | Primary Demonstration Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **Student (Star Profile)** | Aarav Sharma | `Aarav@skillgraph.com` | `Aarav@123` | **GLI 791** (Top-tier), L2 badges in Docker, Python, React, PostgreSQL. Shortlisted at Google. |
| **Student (AI / ML)** | Priya Rao | `Priya@skillgraph.com` | `Priya@123` | **GLI 668**, verified Python & ML focus. Applied to Amazon AWS. |
| **Student (Novice)** | Nikhil Verma | `Nikhil@skillgraph.com` | `Nikhil@123` | **GLI 300**, demonstrates ATS rejection gatekeeping on senior postings. |
| **TPO Official** | Prof. Amar Sharma | `Tpo.canara@skillgraph.com` | `Tpo.canara@123` | 59-student roster, branch breakdowns (CSE, ISE, AIML, ECE), 30-day activity heatmaps, placement stats. |
| **Alumni Mentor** | Thejas Rao | `Alumni.thejas@skillgraph.com` | `Alumni.thejas@123` | SDE II @ Microsoft; active referral opportunities, open-source projects, and chat. |
| **Corporate Recruiter** | Pooja Varma | `Recruiter.google@skillgraph.com` | `Recruiter.google@123` | Google India Recruiter; posted Cloud Systems Engineer job with skill threshold scoring. |

> **Interactive 1-Click Login:** On the login page (`http://localhost:3000/login`), you can click any of the **Quick Fill Pills** or the **"View All 18 Accounts"** directory to auto-fill the form instantly without typing.

---

## 5. System Architecture

```text
 ┌────────────────────────────────────────────────────────────────────────┐
 │                      Local Station Stack                               │
 │                                                                        │
 │  [Next.js Frontend]  ◄────►  [FastAPI Backend]  ◄────► [Cloud Supabase] │
 │   Port: 3000                  Port: 8000               PostgreSQL &    │
 │   (React 19 / Tailwind)       (Python 3.10+)           Auth Cluster    │
 │                                     ▲                                  │
 │                                     ▼                                  │
 │                              [Groq LLaMA-3]                            │
 │                              70B Versatile AI                          │
 └────────────────────────────────────────────────────────────────────────┘
```

* **Frontend (`/frontend`):** Next.js 16 (App Router), React 19, Tailwind CSS, Monaco Editor, Lucide icons, Framer Motion.
* **Backend (`/backend`):** FastAPI asynchronous web framework, Pydantic schemas, Aho-Corasick NLP engine, JobSpy scraper.
* **Database:** Supabase Cloud PostgreSQL with Row-Level Security (RLS) policies.
* **AI Model:** Groq Cloud LLaMA-3.3-70B model for real-time curriculum and adaptive assessment generation.
* **Detailed Feature Specs:** Refer to [`FEATURES_DOCUMENTATION.md`](FEATURES_DOCUMENTATION.md) for full algorithmic formulations.

---

## 6. Environment Configuration

The repository includes pre-configured environment templates. Ensure the following files exist with valid credentials:

### Backend: `backend/.env`
```env
# Supabase Configuration
SUPABASE_URL=https://nueopmjkktlyudnmecmz.supabase.co
SUPABASE_KEY=your_supabase_anon_or_service_key
DATABASE_URL=your_postgresql_connection_string

# Groq LLM API
GROQ_API_KEY=your_groq_api_key

# Optional Integrations
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
```

### Frontend: `frontend/.env.local`
```env
NEXT_PUBLIC_SUPABASE_URL=https://nueopmjkktlyudnmecmz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 7. Docker Deployment (Optional)

SkillGraph includes standard container definitions (`backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`) for containerized deployment:

```bash
# Build and launch all containers
docker-compose up --build

# Stop all containers
docker-compose down
```
* Backend runs at: `http://localhost:8000`
* Frontend runs at: `http://localhost:3000`

---

## 8. Troubleshooting & FAQ

#### Q1: "Port 8000 or Port 3000 already in use"
* **Solution:** Double-click **`stop_project.bat`**. This automatically finds and terminates any zombie processes holding ports 8000 and 3000.

#### Q2: PowerShell says "Script execution is disabled on this system"
* **Solution:** Run PowerShell as Administrator and execute:
  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
  ```
  Or simply use the provided `.bat` scripts (`run_project.bat`), which run via Command Prompt without PowerShell execution policy restrictions.

#### Q3: Database returns `ConnectError: [Errno 11001] getaddrinfo failed`
* **Solution:** This error indicates that the workstation has no active internet connection or DNS resolution failed. Verify that the PC is connected to the network to reach the Supabase Cloud database.

#### Q4: Missing dependencies or import errors
* **Solution:** Re-run **`install_dependencies.bat`** to verify and reinstall any missing Python or Node modules.
