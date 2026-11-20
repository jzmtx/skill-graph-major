import os
import sys
import time
import uuid
import random
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from supabase import create_client

# Ensure clean UTF-8 console output on Windows
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

import postgrest._sync.request_builder as postgrest_sync

# Patch PostgREST send_with_retry to automatically retry on connection drops / WinError 10054
_orig_send_with_retry = postgrest_sync.send_with_retry
def resilient_send_with_retry(req):
    for attempt in range(5):
        try:
            time.sleep(0.08)
            return _orig_send_with_retry(req)
        except Exception as e:
            err_str = str(e).lower()
            if "10054" in err_str or "forcibly closed" in err_str or "timeout" in err_str or "transport" in err_str or "connection" in err_str:
                time.sleep(1.0 * (attempt + 1))
                if attempt == 4:
                    raise
            else:
                raise
postgrest_sync.send_with_retry = resilient_send_with_retry

load_dotenv('d:/skillgraph/backend/.env')
url = os.getenv('SUPABASE_URL')
key = os.getenv('SUPABASE_SERVICE_ROLE_KEY') or os.getenv('SUPABASE_KEY')
supabase = create_client(url, key)

print("Connected to Supabase:", url)

def get_password(account_prefix: str) -> str:
    """Password rule strictly follows: Acntname@123 keeping exact case of account prefix."""
    return f"{account_prefix}@123"

def ensure_auth_user(email: str, password: str) -> str:
    """Creates or updates a Supabase Auth user ensuring the exact password."""
    try:
        res = supabase.auth.admin.create_user({
            "email": email,
            "password": password,
            "email_confirm": True
        })
        if res.user:
            return res.user.id
    except Exception:
        pass

    try:
        users = supabase.auth.admin.list_users()
        for u in users:
            if u.email.lower() == email.lower():
                try:
                    supabase.auth.admin.update_user_by_id(u.id, {"password": password, "email_confirm": True})
                except Exception as ex:
                    print(f"Warning updating password for {email}: {ex}")
                return u.id
    except Exception as e:
        print(f"Error finding auth user {email}: {e}")

    return None

COLLEGES = [
    {
        "id": "074c8383-b3b6-4f18-8d19-bac7f287797b",
        "name": "Canara Engineering College",
        "code": "CB",
        "state": "Karnataka",
        "district": "Dakshina Kannada"
    },
    {
        "id": "a35fb4c5-1823-41e8-8322-e26ca4880568",
        "name": "Sahyadri College of Engineering and Management",
        "code": "SF",
        "state": "Karnataka",
        "district": "Dakshina Kannada"
    },
    {
        "id": "09c422ac-887f-4971-bd96-fb7e290e3b80",
        "name": "NITK Surathkal",
        "code": "NITK",
        "state": "Karnataka",
        "district": "Dakshina Kannada"
    },
    {
        "id": "5f747e44-0dd3-4fc1-8490-c9506f3ef611",
        "name": "RV College of Engineering",
        "code": "RV",
        "state": "Karnataka",
        "district": "Bengaluru"
    }
]

BRANCHES = [
    "Computer Science and Engineering",
    "Information Science and Engineering",
    "Artificial Intelligence and Machine Learning",
    "Electronics and Communication Engineering"
]

FIRST_NAMES = [
    "Aarav", "Aditya", "Akash", "Ananya", "Arjun", "Bhuvan", "Chetan", "Deepak",
    "Divya", "Ganesh", "Kavya", "Manish", "Neha", "Nikhil", "Pooja", "Priya",
    "Rahul", "Rakesh", "Rohan", "Sneha", "Suman", "Varun", "Vikas", "Yash",
    "Kunal", "Tanvi", "Gautam", "Shruti", "Ishaan", "Meera", "Siddharth", "Preeti"
]

LAST_NAMES = [
    "Sharma", "Shetty", "Rao", "Patil", "Gowda", "Bhat", "Hegde", "Pai",
    "Kumar", "Deshmukh", "Nayak", "Kamat", "Prabhu", "Kulkarni", "Verma", "Patel"
]

def past_iso(days_ago: int, hours_ago: int = 0) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days_ago, hours=hours_ago)
    return dt.isoformat()

def run_seed():
    print("=================================================================")
    print(" EXPO COMPREHENSIVE SEEDING STARTING")
    print("=================================================================")

    # 1. ENSURE COLLEGES ARE APPROVED
    print("\n[1/7] Ensuring Colleges are configured and approved...")
    for c in COLLEGES:
        existing = supabase.table("colleges").select("*").eq("id", c["id"]).execute()
        if existing.data:
            supabase.table("colleges").update({"is_approved": True, "name": c["name"]}).eq("id", c["id"]).execute()
        else:
            supabase.table("colleges").insert({
                "id": c["id"],
                "name": c["name"],
                "code": c["code"],
                "state": c["state"],
                "district": c["district"],
                "is_approved": True
            }).execute()
        print(f"  [+] College Ready: {c['name']} (ID: {c['id']})")

    # 2. TPO OFFICIALS
    print("\n[2/7] Seeding TPO Officials (Password: Acntname@123)...")
    tpo_configs = [
        {
            "college_id": "074c8383-b3b6-4f18-8d19-bac7f287797b",
            "name": "Prof. Amar Sharma",
            "prefix": "Tpo.canara",
            "email": "Tpo.canara@skillgraph.com",
            "designation": "Head of Training & Placement"
        },
        {
            "college_id": "a35fb4c5-1823-41e8-8322-e26ca4880568",
            "name": "Dr. Rajesh Shetty",
            "prefix": "Tpo.sahyadri",
            "email": "Tpo.sahyadri@skillgraph.com",
            "designation": "Chief Placement Officer"
        },
        {
            "college_id": "09c422ac-887f-4971-bd96-fb7e290e3b80",
            "name": "Dr. K. V. Rao",
            "prefix": "Tpo.nitk",
            "email": "Tpo.nitk@skillgraph.com",
            "designation": "Dean of Career Development"
        },
        {
            "college_id": "5f747e44-0dd3-4fc1-8490-c9506f3ef611",
            "name": "Prof. Ananya Hegde",
            "prefix": "Tpo.rvce",
            "email": "Tpo.rvce@skillgraph.com",
            "designation": "Director of Industry Relations & TPO"
        }
    ]

    tpo_map = {}
    for t in tpo_configs:
        pwd = get_password(t["prefix"])
        auth_id = ensure_auth_user(t["email"], pwd)
        existing = supabase.table("tpo_officials").select("*").eq("email", t["email"]).execute()
        if existing.data:
            supabase.table("tpo_officials").update({
                "auth_id": auth_id,
                "college_id": t["college_id"],
                "name": t["name"],
                "designation": t["designation"],
                "is_verified": True
            }).eq("id", existing.data[0]["id"]).execute()
            t_rec = existing.data[0]
        else:
            ins = supabase.table("tpo_officials").insert({
                "auth_id": auth_id,
                "college_id": t["college_id"],
                "name": t["name"],
                "email": t["email"],
                "designation": t["designation"],
                "is_verified": True
            }).execute()
            t_rec = ins.data[0]
        tpo_map[t["college_id"]] = t_rec
        print(f"  [+] TPO: {t['name']} | Email: {t['email']} | Pass: {pwd}")

    # Also update passwords for existing demo TPOs if they exist
    for old_email in ["tpo.canara@skillgraph-demo.com", "tpo.sahyadri@skillgraph-demo.com", "tpo.nitk@skillgraph-demo.com", "tpo.rvce@skillgraph-demo.com"]:
        prefix = old_email.split('@')[0].capitalize()
        ensure_auth_user(old_email, f"{prefix}@123")

    # 3. ALUMNI & OPPORTUNITIES & OPEN SOURCE PROJECTS
    print("\n[3/7] Seeding Verified Alumni, Opportunities & Projects (Password: Acntname@123)...")
    alumni_configs = [
        {
            "college_id": "074c8383-b3b6-4f18-8d19-bac7f287797b",
            "name": "Thejas Rao",
            "prefix": "Alumni.thejas",
            "email": "Alumni.thejas@skillgraph.com",
            "company": "Microsoft",
            "role": "Software Development Engineer II",
            "passout_year": 2022,
            "linkedin": "https://linkedin.com/in/thejas-rao",
            "opp_title": "Microsoft Azure Core - SDE Referral & Mentorship",
            "opp_desc": "Looking for strong backend engineers with Docker, Python/FastAPI, and PostgreSQL knowledge for Azure Core engineering team.",
            "opp_type": "referral",
            "os_title": "Distributed Cloud Cache Orchestrator",
            "os_desc": "Open-source asynchronous cache coordination service for distributed microservices in Go and Python.",
            "tech_stack": ["Python", "FastAPI", "Docker", "Redis"]
        },
        {
            "college_id": "a35fb4c5-1823-41e8-8322-e26ca4880568",
            "name": "Kavya Patil",
            "prefix": "Alumni.kavya",
            "email": "Alumni.kavya@skillgraph.com",
            "company": "Razorpay",
            "role": "Senior Frontend Engineer",
            "passout_year": 2023,
            "linkedin": "https://linkedin.com/in/kavya-patil",
            "opp_title": "Razorpay Payments UX Internship Opening",
            "opp_desc": "Direct summer internship opening for React, Next.js, and TypeScript developers interested in ultra high-performance checkout UI.",
            "opp_type": "internship",
            "os_title": "Accessible React Payment Design System",
            "os_desc": "WAI-ARIA compliant, headless React component library with Tailwind support for checkout interfaces.",
            "tech_stack": ["React", "TypeScript", "Next.js", "TailwindCSS"]
        },
        {
            "college_id": "09c422ac-887f-4971-bd96-fb7e290e3b80",
            "name": "Rohan Deshmukh",
            "prefix": "Alumni.rohan",
            "email": "Alumni.rohan@skillgraph.com",
            "company": "Amazon AWS",
            "role": "Cloud Solutions Architect",
            "passout_year": 2021,
            "linkedin": "https://linkedin.com/in/rohan-deshmukh",
            "opp_title": "AWS Cloud Architecture Mentorship & Referral",
            "opp_desc": "1-on-1 career guidance on container orchestration, Kubernetes, and AWS architectures with referral consideration.",
            "opp_type": "mentorship",
            "os_title": "K8s Microservices Chaos & Health Monitor",
            "os_desc": "Automated Kubernetes cluster health monitor and anomaly detection bot for containerized microservices.",
            "tech_stack": ["Docker", "Kubernetes", "AWS", "Python"]
        },
        {
            "college_id": "5f747e44-0dd3-4fc1-8490-c9506f3ef611",
            "name": "Aditya Bhatt",
            "prefix": "Alumni.aditya",
            "email": "Alumni.aditya@skillgraph.com",
            "company": "Google India",
            "role": "Machine Learning Engineer",
            "passout_year": 2022,
            "linkedin": "https://linkedin.com/in/aditya-bhatt",
            "opp_title": "Google AI & Data Systems Internship Referral",
            "opp_desc": "Open referral for pre-final and final year students with verified Python, FastAPI, and data pipeline skills.",
            "opp_type": "referral",
            "os_title": "Vector Embeddings Retrieval Pipeline",
            "os_desc": "High-throughput semantic similarity search pipeline using FAISS and FastAPI for enterprise documents.",
            "tech_stack": ["Python", "FastAPI", "PostgreSQL", "PyTorch"]
        }
    ]

    alumni_map = {}
    opportunities_map = {}
    for a in alumni_configs:
        pwd = get_password(a["prefix"])
        auth_id = ensure_auth_user(a["email"], pwd)
        existing = supabase.table("alumni").select("*").eq("email", a["email"]).execute()
        if existing.data:
            supabase.table("alumni").update({
                "auth_id": auth_id,
                "college_id": a["college_id"],
                "name": a["name"],
                "passout_year": a["passout_year"],
                "current_company": a["company"],
                "current_job_role": a["role"],
                "linkedin_url": a["linkedin"],
                "is_verified": True
            }).eq("id", existing.data[0]["id"]).execute()
            a_rec = existing.data[0]
        else:
            ins = supabase.table("alumni").insert({
                "auth_id": auth_id,
                "college_id": a["college_id"],
                "name": a["name"],
                "email": a["email"],
                "passout_year": a["passout_year"],
                "current_company": a["company"],
                "current_job_role": a["role"],
                "linkedin_url": a["linkedin"],
                "is_verified": True
            }).execute()
            a_rec = ins.data[0]
        alumni_map[a["college_id"]] = a_rec
        print(f"  [+] Alumni: {a['name']} ({a['company']}) | Email: {a['email']} | Pass: {pwd}")

        # Seed Opportunity
        opp_exist = supabase.table("opportunities").select("*").eq("alumni_id", a_rec["id"]).eq("title", a["opp_title"]).execute()
        if not opp_exist.data:
            opp_ins = supabase.table("opportunities").insert({
                "alumni_id": a_rec["id"],
                "title": a["opp_title"],
                "description": a["opp_desc"],
                "type": a["opp_type"],
                "is_active": True
            }).execute()
            opp_rec = opp_ins.data[0]
        else:
            opp_rec = opp_exist.data[0]
        opportunities_map[a["college_id"]] = opp_rec

        # Seed Open Source Project
        try:
            os_exist = supabase.table("open_source_projects").select("*").eq("alumni_id", a_rec["id"]).eq("title", a["os_title"]).execute()
            if not os_exist.data:
                os_ins = supabase.table("open_source_projects").insert({
                    "alumni_id": a_rec["id"],
                    "title": a["os_title"],
                    "description": a["os_desc"],
                    "repo_url": f"https://github.com/{a['company'].lower().replace(' ', '-')}-open/{a['os_title'].lower().replace(' ', '-')}",
                    "tech_stack": a["tech_stack"],
                    "max_contributors": 5,
                    "guidelines": "1. Fork repo. 2. Create feature branch. 3. Include unit tests with >80% coverage. 4. Submit PR.",
                    "status": "open"
                }).execute()
                print(f"    [+] Open Source Project: {a['os_title']}")
        except Exception as ex:
            print(f"  Note on open_source_projects: {ex}")

    # 4. COMPANIES, RECRUITERS & ACTIVE JOBS
    print("\n[4/7] Seeding Verified Companies, Recruiters & Job Postings (Password: Acntname@123)...")
    company_configs = [
        {
            "name": "Google India",
            "industry": "Cloud & AI",
            "website": "https://careers.google.com",
            "recruiter_name": "Pooja Varma",
            "recruiter_prefix": "Recruiter.google",
            "recruiter_email": "Recruiter.google@skillgraph.com",
            "job": {
                "title": "Cloud Backend Systems Engineer",
                "description": "Build high-throughput containerized cloud services. Requires verified Docker containerization and Python backend microservices experience.",
                "required_skills": [
                    {"skill_name": "Docker", "level": 2},
                    {"skill_name": "Python", "level": 2},
                    {"skill_name": "FastAPI", "level": 1}
                ]
            }
        },
        {
            "name": "Microsoft IDC",
            "industry": "Enterprise Cloud",
            "website": "https://careers.microsoft.com",
            "recruiter_name": "Rahul Nair",
            "recruiter_prefix": "Recruiter.microsoft",
            "recruiter_email": "Recruiter.microsoft@skillgraph.com",
            "job": {
                "title": "Fullstack Cloud Platform Engineer",
                "description": "Develop mission-critical web applications with React, TypeScript, and modern relational databases.",
                "required_skills": [
                    {"skill_name": "React", "level": 2},
                    {"skill_name": "TypeScript", "level": 1},
                    {"skill_name": "PostgreSQL", "level": 1}
                ]
            }
        },
        {
            "name": "Amazon AWS",
            "industry": "Cloud Infrastructure",
            "website": "https://amazon.jobs",
            "recruiter_name": "Sneha Menon",
            "recruiter_prefix": "Recruiter.amazon",
            "recruiter_email": "Recruiter.amazon@skillgraph.com",
            "job": {
                "title": "Cloud DevOps & Infrastructure Engineer",
                "description": "Design resilient CI/CD pipelines, containerized environments, and cloud infrastructure.",
                "required_skills": [
                    {"skill_name": "Docker", "level": 2},
                    {"skill_name": "AWS", "level": 1},
                    {"skill_name": "Python", "level": 1}
                ]
            }
        },
        {
            "name": "Razorpay",
            "industry": "FinTech",
            "website": "https://razorpay.com/jobs",
            "recruiter_name": "Vikram Sengupta",
            "recruiter_prefix": "Recruiter.razorpay",
            "recruiter_email": "Recruiter.razorpay@skillgraph.com",
            "job": {
                "title": "Frontend UI Architect",
                "description": "Craft lightning-fast payment flows and dashboard experiences with React, Next.js, and TypeScript.",
                "required_skills": [
                    {"skill_name": "React", "level": 2},
                    {"skill_name": "Next.js", "level": 2},
                    {"skill_name": "TypeScript", "level": 1}
                ]
            }
        }
    ]

    job_records = []
    for comp in company_configs:
        c_exist = supabase.table("companies").select("*").eq("name", comp["name"]).execute()
        if c_exist.data:
            c_rec = c_exist.data[0]
        else:
            c_ins = supabase.table("companies").insert({
                "name": comp["name"],
                "industry": comp["industry"],
                "website": comp["website"],
                "is_verified": True
            }).execute()
            c_rec = c_ins.data[0]

        r_pwd = get_password(comp["recruiter_prefix"])
        r_auth = ensure_auth_user(comp["recruiter_email"], r_pwd)
        r_exist = supabase.table("recruiters").select("*").eq("email", comp["recruiter_email"]).execute()
        if r_exist.data:
            supabase.table("recruiters").update({
                "auth_id": r_auth,
                "company_id": c_rec["id"],
                "name": comp["recruiter_name"]
            }).eq("id", r_exist.data[0]["id"]).execute()
        else:
            supabase.table("recruiters").insert({
                "auth_id": r_auth,
                "company_id": c_rec["id"],
                "name": comp["recruiter_name"],
                "email": comp["recruiter_email"]
            }).execute()
        print(f"  [+] Recruiter: {comp['recruiter_name']} ({comp['name']}) | Email: {comp['recruiter_email']} | Pass: {r_pwd}")

        # Job
        j_exist = supabase.table("job_postings").select("*").eq("company_id", c_rec["id"]).eq("title", comp["job"]["title"]).execute()
        if j_exist.data:
            j_rec = j_exist.data[0]
        else:
            j_ins = supabase.table("job_postings").insert({
                "company_id": c_rec["id"],
                "title": comp["job"]["title"],
                "description": comp["job"]["description"],
                "required_skills": comp["job"]["required_skills"],
                "status": "open"
            }).execute()
            j_rec = j_ins.data[0]
        job_records.append((comp["name"], j_rec))

    # 5. HIGH-FIDELITY DEMO STUDENT ARCHETYPES
    print("\n[5/7] Seeding Specific Showcase Student Archetypes (Password: Acntname@123)...")
    student_archetypes = [
        {
            "prefix": "Aarav",
            "name": "Aarav Sharma",
            "email": "Aarav@skillgraph.com",
            "college_id": "074c8383-b3b6-4f18-8d19-bac7f287797b", # Canara
            "branch": "Computer Science and Engineering",
            "year": 2025,
            "usn": "4CB21CS001",
            "archetype": "Top-Tier Fullstack & Cloud Star (High GLI ~820)",
            "skills": [
                {"skill_name": "Docker", "level": 2, "score": 96},
                {"skill_name": "React", "level": 2, "score": 94},
                {"skill_name": "Python", "level": 2, "score": 92},
                {"skill_name": "PostgreSQL", "level": 2, "score": 90},
                {"skill_name": "FastAPI", "level": 2, "score": 88},
                {"skill_name": "TypeScript", "level": 1, "score": 84}
            ]
        },
        {
            "prefix": "Priya",
            "name": "Priya Rao",
            "email": "Priya@skillgraph.com",
            "college_id": "074c8383-b3b6-4f18-8d19-bac7f287797b", # Canara
            "branch": "Artificial Intelligence and Machine Learning",
            "year": 2025,
            "usn": "4CB21AI015",
            "archetype": "AI & Data Science Specialist (High GLI ~785)",
            "skills": [
                {"skill_name": "Python", "level": 2, "score": 98},
                {"skill_name": "PostgreSQL", "level": 2, "score": 92},
                {"skill_name": "FastAPI", "level": 1, "score": 85},
                {"skill_name": "Docker", "level": 1, "score": 80}
            ]
        },
        {
            "prefix": "Rohan",
            "name": "Rohan Deshmukh",
            "email": "Rohan@skillgraph.com",
            "college_id": "a35fb4c5-1823-41e8-8322-e26ca4880568", # Sahyadri
            "branch": "Information Science and Engineering",
            "year": 2025,
            "usn": "4SF21IS042",
            "archetype": "Mid-Level Web Developer (Moderate GLI ~610)",
            "skills": [
                {"skill_name": "React", "level": 1, "score": 75},
                {"skill_name": "Nodejs", "level": 1, "score": 72},
                {"skill_name": "PostgreSQL", "level": 0, "score": 45},
                {"skill_name": "Docker", "level": 0, "score": 35}
            ]
        },
        {
            "prefix": "Kunal",
            "name": "Kunal Patel",
            "email": "Kunal@skillgraph.com",
            "college_id": "09c422ac-887f-4971-bd96-fb7e290e3b80", # NITK
            "branch": "Computer Science and Engineering",
            "year": 2025,
            "usn": "21NITKCS028",
            "archetype": "Systems & Cloud Infrastructure Engineer (High GLI ~770)",
            "skills": [
                {"skill_name": "Docker", "level": 2, "score": 95},
                {"skill_name": "Python", "level": 2, "score": 89},
                {"skill_name": "AWS", "level": 1, "score": 85},
                {"skill_name": "FastAPI", "level": 1, "score": 82}
            ]
        },
        {
            "prefix": "Sneha",
            "name": "Sneha Patil",
            "email": "Sneha@skillgraph.com",
            "college_id": "074c8383-b3b6-4f18-8d19-bac7f287797b", # Canara
            "branch": "Computer Science and Engineering",
            "year": 2025,
            "usn": "4CB21CS088",
            "archetype": "Frontend & UI Architect Candidate (High GLI ~740)",
            "skills": [
                {"skill_name": "React", "level": 2, "score": 92},
                {"skill_name": "Next.js", "level": 2, "score": 88},
                {"skill_name": "TypeScript", "level": 1, "score": 82},
                {"skill_name": "Nodejs", "level": 1, "score": 78}
            ]
        },
        {
            "prefix": "Nikhil",
            "name": "Nikhil Verma",
            "email": "Nikhil@skillgraph.com",
            "college_id": "5f747e44-0dd3-4fc1-8490-c9506f3ef611", # RVCE
            "branch": "Electronics and Communication Engineering",
            "year": 2026,
            "usn": "4RV22EC052",
            "archetype": "Novice / Gatekept Beginner (Low GLI ~320)",
            "skills": [
                {"skill_name": "Python", "level": 0, "score": 40},
                {"skill_name": "React", "level": 0, "score": 35},
                {"skill_name": "Docker", "level": 0, "score": 25}
            ]
        }
    ]

    archetype_students = []
    for s_info in student_archetypes:
        pwd = get_password(s_info["prefix"])
        auth_id = ensure_auth_user(s_info["email"], pwd)
        existing = supabase.table("students").select("*").eq("email", s_info["email"]).execute()
        if existing.data:
            supabase.table("students").update({
                "auth_id": auth_id,
                "college_id": s_info["college_id"],
                "name": s_info["name"],
                "branch": s_info["branch"],
                "year": s_info["year"],
                "usn": s_info["usn"],
                "is_verified": True
            }).eq("id", existing.data[0]["id"]).execute()
            s_rec = existing.data[0]
        else:
            ins = supabase.table("students").insert({
                "auth_id": auth_id,
                "college_id": s_info["college_id"],
                "name": s_info["name"],
                "email": s_info["email"],
                "branch": s_info["branch"],
                "year": s_info["year"],
                "usn": s_info["usn"],
                "phone": f"+91 9845{random.randint(100000, 999999)}",
                "github_url": f"https://github.com/{s_info['prefix'].lower()}-dev",
                "linkedin_url": f"https://linkedin.com/in/{s_info['prefix'].lower()}",
                "is_verified": True
            }).execute()
            s_rec = ins.data[0]

        archetype_students.append(s_rec)
        print(f"  [+] Archetype: {s_info['name']} ({s_info['archetype']}) | Email: {s_info['email']} | Pass: {pwd}")

        # Seed Skills
        for sk in s_info["skills"]:
            sk_exist = supabase.table("student_skills").select("*").eq("student_id", s_rec["id"]).eq("skill_name", sk["skill_name"]).execute()
            if sk_exist.data:
                supabase.table("student_skills").update({
                    "verification_level": sk["level"],
                    "skill_score": sk["score"],
                    "source": "verified" if sk["level"] >= 1 else "unverified"
                }).eq("id", sk_exist.data[0]["id"]).execute()
            else:
                supabase.table("student_skills").insert({
                    "student_id": s_rec["id"],
                    "skill_name": sk["skill_name"],
                    "verification_level": sk["level"],
                    "skill_score": sk["score"],
                    "source": "verified" if sk["level"] >= 1 else "unverified"
                }).execute()

        # Seed Activity Heatmap & Learning Streak in student_seen_questions
        for days in range(1, 20):
            created_ts = past_iso(days, hours_ago=random.randint(2, 8))
            try:
                supabase.table("student_seen_questions").insert({
                    "student_id": s_rec["id"],
                    "skill_name": random.choice(["Python", "React", "Docker"]),
                    "question_id": str(uuid.uuid4()),
                    "created_at": created_ts
                }).execute()
            except Exception:
                pass

    # 6. POPULATE FULL ROSTER FOR ALL COLLEGES (at least 20 per college)
    print("\n[6/7] Ensuring Full Student Rosters Across All 4 Colleges...")
    all_college_students = {c["id"]: [] for c in COLLEGES}
    
    # Add archetypes into their respective colleges
    for s in archetype_students:
        all_college_students[s["college_id"]].append(s)

    for c in COLLEGES:
        cid = c["id"]
        existing_count = len(supabase.table("students").select("id").eq("college_id", cid).execute().data)
        needed = max(0, 22 - existing_count)
        print(f"  College '{c['name']}': currently {existing_count} students, creating {needed} more...")
        
        for idx in range(1, needed + 1):
            fn = random.choice(FIRST_NAMES)
            ln = random.choice(LAST_NAMES)
            email_prefix = f"{fn}.{ln}_{c['code'].lower()}{idx}"
            s_email = f"{email_prefix.lower()}@skillgraph.com"
            s_pwd = get_password(email_prefix)
            auth_id = ensure_auth_user(s_email, s_pwd)
            
            branch = random.choice(BRANCHES)
            year = random.choice([2024, 2025, 2026])
            branch_short = "CS" if "Computer" in branch else ("IS" if "Information" in branch else ("AI" if "Artificial" in branch else "EC"))
            usn = f"4{c['code']}{year-2000}{branch_short}{str(idx+10).zfill(3)}" if c["code"] != "NITK" else f"{year-2000}NITK{branch_short}{str(idx+10).zfill(3)}"

            ins = supabase.table("students").insert({
                "auth_id": auth_id,
                "college_id": cid,
                "name": f"{fn} {ln}",
                "email": s_email,
                "branch": branch,
                "year": year,
                "usn": usn,
                "phone": f"+91 9845{random.randint(100000, 999999)}",
                "github_url": f"https://github.com/{fn.lower()}{idx}",
                "linkedin_url": f"https://linkedin.com/in/{fn.lower()}-{ln.lower()}",
                "is_verified": True
            }).execute()
            std_rec = ins.data[0]
            all_college_students[cid].append(std_rec)

            # Assign 3-4 skills with realistic distribution
            for sk_name in random.sample(["React", "Python", "Docker", "PostgreSQL", "FastAPI", "TypeScript", "Nodejs"], random.randint(3, 4)):
                lvl = random.choices([0, 1, 2], weights=[30, 50, 20], k=1)[0]
                sc = random.randint(30, 48) if lvl == 0 else (random.randint(65, 80) if lvl == 1 else random.randint(84, 96))
                supabase.table("student_skills").insert({
                    "student_id": std_rec["id"],
                    "skill_name": sk_name,
                    "verification_level": lvl,
                    "skill_score": sc,
                    "source": "verified" if lvl >= 1 else "unverified"
                }).execute()

            # Seed recent learning activity for TPO weekly curve
            for d in range(1, 8):
                if random.random() > 0.3:
                    try:
                        supabase.table("student_seen_questions").insert({
                            "student_id": std_rec["id"],
                            "skill_name": "Python",
                            "question_id": str(uuid.uuid4()),
                            "created_at": past_iso(d, hours_ago=random.randint(1, 10))
                        }).execute()
                    except Exception:
                        pass

    # 7. JOB APPLICATIONS & OPPORTUNITY INTERESTS & MESSAGES
    print("\n[7/7] Seeding Job Applications, Shortlists, Opportunity Interests & Messages...")
    # Seed Job Applications for both 'job_applications' and 'applications'
    total_apps = 0
    for comp_name, j_rec in job_records:
        job_id = j_rec["id"]
        # Seed applications for top archetypes
        for s in archetype_students:
            # Check student skills
            s_skills = supabase.table("student_skills").select("*").eq("student_id", s["id"]).execute().data
            s_skill_names = {sk["skill_name"] for sk in s_skills if sk["verification_level"] >= 1}
            
            # Robust extraction of required skills (whether list of dicts or list of strings)
            req_names = set()
            for r in (j_rec.get("required_skills") or []):
                if isinstance(r, dict):
                    req_names.add(r.get("skill_name") or r.get("name") or "")
                elif isinstance(r, str):
                    req_names.add(r)
            req_names.discard("")

            overlap = s_skill_names.intersection(req_names)
            match_score = min(98, max(30, int((len(overlap) / max(1, len(req_names))) * 100)))
            
            if match_score >= 75:
                status = "shortlisted"
            elif match_score >= 50:
                status = "applied"
            else:
                status = "rejected"

            # Check existing in job_applications
            ja_exist = supabase.table("job_applications").select("id").eq("job_id", job_id).eq("student_id", s["id"]).execute()
            if not ja_exist.data:
                supabase.table("job_applications").insert({
                    "job_id": job_id,
                    "student_id": s["id"],
                    "resume_url": f"https://skillgraph.storage/resumes/{s['id']}.pdf",
                    "cover_letter": f"Strongly interested in {j_rec['title']} at {comp_name}. Verified competencies in {', '.join(list(s_skill_names)[:3])}.",
                    "match_score": match_score,
                    "status": status
                }).execute()
                total_apps += 1

            # Also check existing in 'applications' (used by TPO analytics, foreign key references 'jobs')
            try:
                valid_jobs = supabase.table("jobs").select("id").execute().data
                if valid_jobs:
                    target_job_id = valid_jobs[0]["id"]
                    app_exist = supabase.table("applications").select("id").eq("job_id", target_job_id).eq("student_id", s["id"]).execute()
                    if not app_exist.data:
                        supabase.table("applications").insert({
                            "job_id": target_job_id,
                            "student_id": s["id"],
                            "status": "hired" if (s["name"] == "Aarav Sharma" and comp_name == "Google India") else status,
                            "resume_url": f"https://skillgraph.storage/resumes/{s['id']}.pdf",
                            "cover_note": f"Applying for {j_rec['title']}."
                        }).execute()
            except Exception as e_app:
                print(f"  Note on applications: {e_app}")

    print(f"  [+] Seeded {total_apps} high-signal job applications with verified match scores & statuses.")

    # Opportunity Interests & Alumni Messages
    total_interests = 0
    total_messages = 0
    for cid, c_opp in opportunities_map.items():
        opp_id = c_opp["id"]
        # Pick 3 students from this college
        local_students = all_college_students.get(cid, [])[:3]
        for s in local_students:
            int_exist = supabase.table("opportunity_interest").select("id").eq("opportunity_id", opp_id).eq("student_id", s["id"]).execute()
            if not int_exist.data:
                supabase.table("opportunity_interest").insert({
                    "opportunity_id": opp_id,
                    "student_id": s["id"]
                }).execute()
                total_interests += 1

            # Seed alumni message conversation
            msg_exist = supabase.table("alumni_messages").select("id").eq("opportunity_id", opp_id).eq("student_id", s["id"]).execute()
            if not msg_exist.data:
                supabase.table("alumni_messages").insert({
                    "opportunity_id": opp_id,
                    "student_id": s["id"],
                    "sender_type": "student",
                    "sender_id": s["id"],
                    "sender_name": s["name"],
                    "message": f"Hello! I am deeply interested in '{c_opp['title']}'. My SkillGraph verified skills match the core requirements.",
                    "created_at": past_iso(2, 4)
                }).execute()
                
                # Alumni reply
                alumni_rec = alumni_map.get(cid)
                if alumni_rec:
                    supabase.table("alumni_messages").insert({
                        "opportunity_id": opp_id,
                        "student_id": s["id"],
                        "sender_type": "alumni",
                        "sender_id": alumni_rec["id"],
                        "sender_name": alumni_rec["name"],
                        "message": f"Hi {s['name']}! Great to see your verified GLI score and badge. Let's set up a quick 15-min prep call this week.",
                        "created_at": past_iso(1, 2)
                    }).execute()
                    total_messages += 2

    print(f"  [+] Seeded {total_interests} Opportunity Interests & {total_messages} Alumni-Student chat messages.")

    # Seed Open Source Project Contributions & Performance Logs
    try:
        os_projs = supabase.table("open_source_projects").select("id, title, alumni_id").execute().data
        if os_projs:
            main_proj = os_projs[0]
            # Link Aarav, Priya, and Sneha to this open source project
            for s in archetype_students[:3]:
                osa_exist = supabase.table("open_source_applications").select("id").eq("project_id", main_proj["id"]).eq("student_id", s["id"]).execute()
                if not osa_exist.data:
                    supabase.table("open_source_applications").insert({
                        "project_id": main_proj["id"],
                        "student_id": s["id"],
                        "pitch": f"Excited to contribute to {main_proj['title']} with verified fullstack competencies.",
                        "status": "selected"
                    }).execute()

                # Performance log
                plog_exist = supabase.table("open_source_performance_logs").select("id").eq("project_id", main_proj["id"]).eq("student_id", s["id"]).execute()
                if not plog_exist.data:
                    supabase.table("open_source_performance_logs").insert({
                        "project_id": main_proj["id"],
                        "student_id": s["id"],
                        "metric_name": "Code Quality",
                        "score": 94.5,
                        "week_label": "Week 1",
                        "feedback": "Outstanding PR with clean architecture and 92% unit test coverage."
                    }).execute()
            print("  [+] Seeded Open Source Applications & Alumni Performance Logs.")
    except Exception as ex:
        print(f"  Note on OS applications/logs: {ex}")

    print("\n=================================================================")
    print(" ALL ECOSYSTEM SEED DATA POPULATED SUCCESSFULLY!")
    print("=================================================================\n")

if __name__ == "__main__":
    run_seed()
