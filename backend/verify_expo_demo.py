import os
import json
from dotenv import load_dotenv
from supabase import create_client

load_dotenv('d:/skillgraph/backend/.env')
supabase = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_SERVICE_ROLE_KEY') or os.getenv('SUPABASE_KEY'))

# Check TPO Canara
tpo_canara = supabase.table('tpo_officials').select('*').eq('email', 'Tpo.canara@skillgraph.com').execute().data[0]
print('=== TPO CANARA ===')
print('TPO:', tpo_canara['name'], '| Auth ID:', tpo_canara['auth_id'], '| College ID:', tpo_canara['college_id'])

# Check Google Recruiter & Job
rec_google = supabase.table('recruiters').select('*').eq('email', 'Recruiter.google@skillgraph.com').execute().data[0]
comp_google = supabase.table('companies').select('*').eq('id', rec_google['company_id']).execute().data[0]
job_google = supabase.table('job_postings').select('*').eq('company_id', comp_google['id']).execute().data[0]
print('\n=== GOOGLE INDIA ===')
print('Recruiter:', rec_google['name'], '| Company:', comp_google['name'], '| Job:', job_google['title'])

# Check Google Applicants & Match Scores
apps_google = supabase.table('job_applications').select('*, students(name, email)').eq('job_id', job_google['id']).order('match_score', desc=True).execute().data
print(f'Google Applicants ({len(apps_google)}):')
for a in apps_google[:6]:
    st_name = a.get('students', {}).get('name') if a.get('students') else a.get('student_id')
    print(f"  - {st_name}: Score {a.get('match_score')}% | Status: {a.get('status')}")

# Check Aarav's Application Messages & Assessment
aarav = supabase.table('students').select('*').eq('email', 'Aarav@skillgraph.com').execute().data[0]
aarav_apps = [a for a in apps_google if a['student_id'] == aarav['id']]
if aarav_apps:
    aarav_app = aarav_apps[0]
    msgs = supabase.table('company_messages').select('*').eq('application_id', aarav_app['id']).execute().data
    assmt = supabase.table('company_assessments').select('*').eq('application_id', aarav_app['id']).execute().data
    print('\n=== AARAV SHARMA AT GOOGLE ===')
    print('Match Score:', aarav_app['match_score'], '| Status:', aarav_app['status'])
    print('Assigned Assessment:', assmt[0]['assessment_link'] if assmt else 'None')
    if msgs:
        print('Message Preview:\n', msgs[0]['message'])

# Check a Rejected Student at Google (e.g. Nikhil)
nikhil = supabase.table('students').select('*').eq('email', 'Nikhil@skillgraph.com').execute().data[0]
nikhil_apps = [a for a in apps_google if a['student_id'] == nikhil['id']]
if nikhil_apps:
    n_app = nikhil_apps[0]
    n_msgs = supabase.table('company_messages').select('*').eq('application_id', n_app['id']).execute().data
    print('\n=== NIKHIL VERMA AT GOOGLE (REJECTED) ===')
    print('Match Score:', n_app['match_score'], '| Status:', n_app['status'])
    if n_msgs:
        print('AI Improvement Feedback:\n', n_msgs[0]['message'])

# Check Razorpay applicants & Sneha
rec_razor = supabase.table('recruiters').select('*').eq('email', 'Recruiter.razorpay@skillgraph.com').execute().data[0]
comp_razor = supabase.table('companies').select('*').eq('id', rec_razor['company_id']).execute().data[0]
job_razor = supabase.table('job_postings').select('*').eq('company_id', comp_razor['id']).execute().data[0]
apps_razor = supabase.table('job_applications').select('*, students(name, email)').eq('job_id', job_razor['id']).order('match_score', desc=True).execute().data
print('\n=== RAZORPAY ===')
print('Job:', job_razor['title'], f'({len(apps_razor)} applicants)')
for a in apps_razor[:4]:
    st_name = a.get('students', {}).get('name') if a.get('students') else a.get('student_id')
    print(f"  - {st_name}: Score {a.get('match_score')}% | Status: {a.get('status')}")

# Check TPO Dashboard calculations for Canara
from routes.tpo import get_college_analytics, get_college_students
import asyncio

async def test_tpo():
    print('\n=== CALLING TPO BACKEND ANALYTICS ROUTE ===')
    auth_id = tpo_canara['auth_id']
    analytics = await get_college_analytics(auth_id)
    print('Enrolled Students:', analytics['total_students'])
    print('Avg Skill Score:', analytics['avg_skill_score'])
    print('Verified Skills:', analytics['total_verified_skills'])
    print('Placement Stats:', analytics['placement_stats'])
    print('Top Skills:', [s['skill_name'] for s in analytics['top_skills'][:5]])
    print('Recent Activity Trend Days:', len(analytics['activity_trend']))
    print('Sample Activity Counts:', [f"{d['date']}: {d['activity']}" for d in analytics['activity_trend'][-4:]])

    students_res = await get_college_students(auth_id)
    top_gli = sorted(students_res['students'], key=lambda x: x.get('gli_score', 0), reverse=True)[:3]
    print('\nTop 3 Students by Computed GLI Score in Canara:')
    for st in top_gli:
        print(f"  - {st['name']}: GLI {st.get('gli_score')} | Verified Skills: {st.get('verified_skills')} | Avg: {st.get('avg_skill_score')}")

asyncio.run(test_tpo())
