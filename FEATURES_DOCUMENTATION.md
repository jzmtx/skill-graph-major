# SkillGraph AI — Technical Feature & Architecture Specification

SkillGraph is an AI-orchestrated, market-driven career readiness and competency verification platform. This document provides the complete technical and architectural specification of all platform engines, mathematical models, and portal modules.

---

## 1. System Architecture Overview

```text
 ┌────────────────────────────────────────────────────────────────────────┐
 │                    SkillGraph Full-Stack Architecture                  │
 │                                                                        │
 │  [Next.js 16 Web Portal]  ◄────►  [FastAPI Asynchronous Backend]       │
 │   - App Router, React 19            - Python 3.10–3.12, Uvicorn        │
 │   - Tailwind CSS & Framer Motion    - Aho-Corasick NLP Automaton       │
 │   - Monaco Browser IDE              - JobSpy Multi-Board Engine        │
 │   - Port: 3000                      - Port: 8000                       │
 │                                             ▲             ▲            │
 │                                             │             │            │
 │                                             ▼             ▼            │
 │                                     [Cloud Supabase]  [Groq LLaMA-3]   │
 │                                      PostgreSQL +      70B Versatile   │
 │                                      RLS & Auth        Inference Engine│
 └────────────────────────────────────────────────────────────────────────┘
```

* **Frontend:** Next.js (App Router), React 19, Tailwind CSS, `@monaco-editor/react` (browser-based code IDE), Framer Motion (physics-driven UI springs), Lucide icons.
* **Backend:** Python FastAPI, Uvicorn, Pydantic data schemas, asynchronous HTTP clients.
* **Database & Auth:** Supabase Cloud PostgreSQL with Row-Level Security (RLS) policies, session token verification, relational integrity, and JSONB roadmap storage.
* **Inference Engine:** Groq Cloud LLaMA-3.3-70B Versatile model providing sub-second deterministic curriculum and assessment generation.

---

## 2. The Verified Hireability Index (GLI) Engine

### Overview
Traditional university placement processes evaluate candidates based on self-reported resumes and static GPAs, leading to high employer screening drop-offs. SkillGraph replaces this with the **Graduate Level Index (GLI)**: an objective competency score ranging from **300 to 850** (modeled after financial credit scoring systems).

### Mathematical Model & Multipliers
The hireability score is calculated via a multi-parameter weighted algorithm (`backend/services/hireability.py`):

1. **Base Baseline:** Every candidate initializes at a base score of `300`.
2. **Verification Depth Multipliers:**
   * **Level 0 (Self-Reported / Extracted):** `1x` weighting.
   * **Level 1 (Adaptive Assessment Passed):** `2x` weighting.
   * **Level 2 (Project Architecture Verified):** `3x` weighting.
3. **Stack Synergy Bonus (+10%):** Awarded when a candidate demonstrates complementary technical depth across tiers (e.g., Frontend + Backend + Database).
4. **Consistency Bonus (+5%):** Awarded when 100% of a candidate's listed skills are verified at Level 1 or higher, penalizing resume padding.
5. **Time Decay Penalty (-15% per annum):** Applied to individual skills that have not been re-assessed within 365 days, simulating industry skill rot.
6. **Asymptotic Normalization Curve:** To ensure fairness and prevent score inflation, raw scores are normalized through an exponential curve:
   $$\text{Final Score} = 300 + 550 \times \left(1 - e^{-\frac{\text{Raw Score}}{1000}}\right)$$
   This ensures the score asymptotically approaches 850 without artificial caps, making higher tiers exponentially challenging to attain.

### Worked Scoring Example
Consider a candidate, **Alex**, who enters the platform with two skills:
1. **Python:** Scored 100% on the L1 Assessment, and passed the Level 2 Project Architecture Defense.
   * *Base Points:* $100\% / 2 = 50\text{ points}$
   * *L2 Project Bonus:* $+100\text{ points}$
   * *Subtotal:* $150\text{ points}$
   * *Depth Multiplier (L2):* $150 \times 3 = 450\text{ points}$
2. **C++:** Scored 70% on the L1 Assessment (Level 1 verified).
   * *Base Points:* $70\% / 2 = 35\text{ points}$
   * *L2 Project Bonus:* $0\text{ points}$
   * *Depth Multiplier (L1):* $35 \times 2 = 70\text{ points}$
3. **Synergy & Consistency:**
   * *Skill Subtotal:* $450 + 70 = 520\text{ points}$
   * *Systems + Scripting Synergy (+5%):* $520 \times 0.05 = +26\text{ points}$
   * *Zero Unverified Consistency (+5%):* $520 \times 0.05 = +26\text{ points}$
4. **Raw Total:** $300\text{ (Base)} + 520 + 26 + 26 = 872\text{ raw points}$
5. **Normalized Score:** $300 + 550 \times (1 - e^{-872 / 1000}) \approx \mathbf{620\text{ GLI}}$ (Strong Intermediate Candidate).

---

## 3. Multi-Tier Skill Verification Pipeline

### Level 0: Ingestion & Identification
* **GitHub Repository Scraper:** Scans public GitHub repositories, detecting language distributions, dependency manifests (`package.json`, `requirements.txt`), and commit velocity.
* **Manual Entry:** Candidates can self-report competencies, entering as unverified Level 0 skills.

### Level 1: Adaptive Assessment Engine
* **Dynamic AI Generation:** Generates non-repeating Multiple Choice Questions (MCQs) and coding challenges tailored to the candidate's exact skill focus.
* **Adaptive Difficulty Calibration:** Uses an algorithmic ladder where successive correct answers increase difficulty (Basic $\rightarrow$ Intermediate $\rightarrow$ Advanced), while errors drop difficulty to isolate knowledge boundaries.
* **Live In-Browser Code Execution:** Integrated Monaco Editor with real-time syntax highlighting. Code solutions are statically and dynamically evaluated.
* **Verification Threshold:** Achieving $\ge 60\%$ marks the skill as Level 1 verified and records an immutable assessment badge.

### Level 2: Project Anti-Plagiarism & Architecture Defense
* **Repository Architecture Ingestion:** The candidate submits their GitHub repository URL. The backend extracts commit structures, file trees, and implementation patterns.
* **Managerial Interview Generation:** LLaMA-3 acts as a Lead Architect, generating:
  * 4 deep architectural questions (e.g., state management choices, concurrency handling, database indexing).
  * 1 architectural code extension challenge requiring the candidate to modify their own code.
* **Holistic Evaluation:** Answers are graded against the actual repository source code. Generic or tutorial-copied responses fail immediately, preventing plagiarism. Passing promotes the skill to Level 2.

### Academic Integrity & Proctoring
* **Forensic Ledger:** All assessment interactions (focus loss, tab switching, copy-paste attempts, full-screen exits) are cryptographically logged in `integrity_ledger.json`.
* **Strike System:** Exceeding 3 security violations automatically invalidates the assessment session and applies a penalty flag to the candidate's profile.

---

## 4. Live Market Intelligence & Curriculum Roadmap Engine

### Real-Time Market Demand Extraction
* **JobSpy Multi-Board Scraping:** Queries live postings across LinkedIn, Indeed, and Glassdoor for specified job roles (e.g., Full Stack Engineer, Cloud Architect).
* **Aho-Corasick NLP Pattern Matcher:** An optimized string-matching automaton processes unstructured job descriptions against an ontology of 4,000+ technical skills in milliseconds.
* **Skill Demand Quantification:** Computes exact employer demand percentages (e.g., React: 85%, Docker: 44%, PostgreSQL: 62%).

### Deterministic Roadmap Generation
* **Strict AI Constraints:** The Groq LLaMA-3 model is prompted with rigid structural parameters to eliminate skill hallucinations.
* **Curriculum Sequencing:** Organizes skills into an executable 4-phase sequence:
  $$\text{Foundations} \longrightarrow \text{Frameworks} \longrightarrow \text{Data \& Storage} \longrightarrow \text{Cloud \& Deployment}$$
* **Interactive Canvas & RAG Career Chat:** The frontend renders roadmaps with progress tracking, accompanied by a contextual AI career advisor that answers questions regarding architectural tradeoffs.

---

## 5. Institutional Portal Modules

### A. Training & Placement Officer (TPO) Portal
* **Cohort Placement Analytics:** Complete visibility into department-level metrics (CSE, ISE, AIML, ECE), student skill distribution curves, and verification rates.
* **Activity & Engagement Heatmaps:** Tracks 30-day student assessment engagement and platform preparation intensity.
* **Campus Placement Drives:** TPOs can create targeted on-campus recruitment drives, set minimum GLI cutoffs, and export verified shortlists.

### B. Corporate Recruiter ATS Portal
* **Skill-Threshold Job Postings:** Recruiters post openings specifying mandatory verification levels (e.g., Docker Level 2, Python Level 2).
* **Automated Candidate Matching:** Candidates are automatically scored based on verified competency overlap, eliminating unqualified resume screening.
* **Candidate Management Workflow:** 1-click status transitions (`Applied` $\rightarrow$ `Under Review` $\rightarrow$ `Shortlisted` $\rightarrow$ `Accepted` / `Rejected`) with automated notification messaging.

### C. Alumni Mentorship & Referral Network
* **Verified Corporate Badges:** Alumni profiles linked to top tech employers (Google, Microsoft, Amazon, Razorpay).
* **Direct Referral Channels:** Alumni post internal job referrals and open-source project collaboration requests.
* **Mentorship Messaging:** Secure student-to-alumni communication channel for career advice and interview preparation.
