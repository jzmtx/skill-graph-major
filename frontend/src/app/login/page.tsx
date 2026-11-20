"use client";

import { useState } from 'react';
import Link from 'next/link';
import { LogIn, GraduationCap, CheckCircle2, KeyRound, Sparkles, Building2, Briefcase, UserCheck, X, ExternalLink } from 'lucide-react';
import { loginStudent, devLoginStudent } from '@/lib/api';
import { loginCompany } from '@/lib/companyApi';
import { loginTPO } from '@/lib/tpoApi';
import { loginAlumni } from '@/lib/alumniApi';

type Role = 'student' | 'company' | 'tpo' | 'alumni';

interface DemoAccount {
  role: Role;
  label: string;
  category?: string;
  name?: string;
  email: string;
  password: string;
  desc: string;
}

const FEATURED_DEMOS: DemoAccount[] = [
  { role: 'student', label: 'Aarav (Top Student)', email: 'Aarav@skillgraph.com', password: 'Aarav@123', desc: 'GLI 791 • L2 Badges • Google Shortlist' },
  { role: 'student', label: 'Priya (AI Specialist)', email: 'Priya@skillgraph.com', password: 'Priya@123', desc: 'GLI 668 • Python & ML focus' },
  { role: 'student', label: 'Nikhil (Novice Gatekept)', email: 'Nikhil@skillgraph.com', password: 'Nikhil@123', desc: 'GLI 300 • Rejection gate demo' },
  { role: 'tpo', label: 'Prof. Amar (Canara TPO)', email: 'Tpo.canara@skillgraph.com', password: 'Tpo.canara@123', desc: '59 Students • Placement Analytics' },
  { role: 'alumni', label: 'Thejas (Microsoft SDE)', email: 'Alumni.thejas@skillgraph.com', password: 'Alumni.thejas@123', desc: 'Referral & Open-Source Projects' },
  { role: 'company', label: 'Google Recruiter', email: 'Recruiter.google@skillgraph.com', password: 'Recruiter.google@123', desc: 'Cloud Systems Job & ATS Shortlists' },
];

const ALL_DEMO_ACCOUNTS: DemoAccount[] = [
  // Students
  { role: 'student', category: 'Students', name: 'Aarav Sharma', label: 'Aarav (Star Student)', email: 'Aarav@skillgraph.com', password: 'Aarav@123', desc: 'GLI 791 • L2 Python/FastAPI Verified • Google Candidate' },
  { role: 'student', category: 'Students', name: 'Priya Rao', label: 'Priya (AI Specialist)', email: 'Priya@skillgraph.com', password: 'Priya@123', desc: 'GLI 668 • Machine Learning & Data Focus • Amazon Applicant' },
  { role: 'student', category: 'Students', name: 'Rohan Deshmukh', label: 'Rohan (Web Developer)', email: 'Rohan@skillgraph.com', password: 'Rohan@123', desc: 'GLI 580 • Full-stack React & Node.js • Microsoft Applicant' },
  { role: 'student', category: 'Students', name: 'Kunal Patel', label: 'Kunal (DevOps / Systems)', email: 'Kunal@skillgraph.com', password: 'Kunal@123', desc: 'GLI 620 • Docker, CI/CD, Kubernetes' },
  { role: 'student', category: 'Students', name: 'Sneha Patil', label: 'Sneha (Frontend Lead)', email: 'Sneha@skillgraph.com', password: 'Sneha@123', desc: 'GLI 645 • Modern Next.js UI Engineer' },
  { role: 'student', category: 'Students', name: 'Nikhil Verma', label: 'Nikhil (Novice / Gatekept)', email: 'Nikhil@skillgraph.com', password: 'Nikhil@123', desc: 'GLI 300 • Shows ATS Gatekeeping & Rejection Flow' },

  // TPO Officials
  { role: 'tpo', category: 'TPO Officials', name: 'Prof. Amar Sharma', label: 'Canara Engg TPO', email: 'Tpo.canara@skillgraph.com', password: 'Tpo.canara@123', desc: '59 Students • Placement Analytics & Drive Management' },
  { role: 'tpo', category: 'TPO Officials', name: 'Dr. Rajesh Shetty', label: 'Sahyadri College TPO', email: 'Tpo.sahyadri@skillgraph.com', password: 'Tpo.sahyadri@123', desc: 'Sahyadri Engineering College Analytics' },
  { role: 'tpo', category: 'TPO Officials', name: 'Dr. K. V. Rao', label: 'NITK Surathkal TPO', email: 'Tpo.nitk@skillgraph.com', password: 'Tpo.nitk@123', desc: 'NITK Regional Placement Insights' },
  { role: 'tpo', category: 'TPO Officials', name: 'Prof. Ananya Hegde', label: 'RVCE Bangalore TPO', email: 'Tpo.rvce@skillgraph.com', password: 'Tpo.rvce@123', desc: 'RVCE Tech Placement Cohort' },

  // Alumni Mentors
  { role: 'alumni', category: 'Alumni Mentors', name: 'Thejas Rao', label: 'Thejas (Microsoft SDE)', email: 'Alumni.thejas@skillgraph.com', password: 'Alumni.thejas@123', desc: 'Active Referral • Open Source Cloud Project' },
  { role: 'alumni', category: 'Alumni Mentors', name: 'Kavya Patil', label: 'Kavya (Razorpay SDE)', email: 'Alumni.kavya@skillgraph.com', password: 'Alumni.kavya@123', desc: 'FinTech Backend Mentorship' },
  { role: 'alumni', category: 'Alumni Mentors', name: 'Rohan Deshmukh', label: 'Rohan (Amazon AWS)', email: 'Alumni.rohan@skillgraph.com', password: 'Alumni.rohan@123', desc: 'Cloud Architect Referral Pipeline' },
  { role: 'alumni', category: 'Alumni Mentors', name: 'Aditya Bhatt', label: 'Aditya (Google Systems)', email: 'Alumni.aditya@skillgraph.com', password: 'Alumni.aditya@123', desc: 'Distributed Systems & Algorithms Mentor' },

  // Corporate Recruiters
  { role: 'company', category: 'Corporate Recruiters', name: 'Pooja Varma', label: 'Google India Recruiter', email: 'Recruiter.google@skillgraph.com', password: 'Recruiter.google@123', desc: 'Cloud Systems Engineer Job • ATS Shortlists' },
  { role: 'company', category: 'Corporate Recruiters', name: 'Rahul Nair', label: 'Microsoft IDC Recruiter', email: 'Recruiter.microsoft@skillgraph.com', password: 'Recruiter.microsoft@123', desc: 'Full Stack Engineer Job • Skill Scoring' },
  { role: 'company', category: 'Corporate Recruiters', name: 'Sneha Menon', label: 'Amazon AWS Recruiter', email: 'Recruiter.amazon@skillgraph.com', password: 'Recruiter.amazon@123', desc: 'Cloud Solutions Architect Drive' },
  { role: 'company', category: 'Corporate Recruiters', name: 'Vikram Sengupta', label: 'Razorpay Recruiter', email: 'Recruiter.razorpay@skillgraph.com', password: 'Recruiter.razorpay@123', desc: 'Payment Gateway Engineer Opening' },
];

export default function LoginPage() {
  const [role, setRole] = useState<Role>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAllCreds, setShowAllCreds] = useState(false);

  const selectDemo = (acc: DemoAccount) => {
    setRole(acc.role);
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  const handleDevLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await devLoginStudent();
      if (response.user) {
        localStorage.setItem('student_id', response.user.id);
        localStorage.setItem('student_github', response.user.github_url || '');
        localStorage.setItem('student_name', response.user.name || '');
      }
      window.location.href = '/dashboard';
    } catch (err: unknown) {
      setError("Dev login failed. Ensure there is at least one student in the database.");
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (role === 'student') {
        const response = await loginStudent({ email, password });
        if (response.user) {
          localStorage.setItem('student_id', response.user.id);
          localStorage.setItem('student_github', response.user.github_url || '');
          localStorage.setItem('student_name', response.user.name || '');
        }
        window.location.href = '/dashboard';

      } else if (role === 'company') {
        const response = await loginCompany({ email, password });
        if (response.company) {
          localStorage.setItem('company_id', response.company.id);
          localStorage.setItem('company_auth_id', response.auth_id);
        }
        window.location.href = '/company/dashboard';

      } else if (role === 'tpo') {
        const response = await loginTPO({ email, password });
        if (response.tpo_official) {
          localStorage.setItem('tpo_id', response.tpo_official.id);
          localStorage.setItem('tpo_auth_id', response.tpo_official.auth_id);
        }
        window.location.href = '/tpo/dashboard';

      } else if (role === 'alumni') {
        const response = await loginAlumni({ email, password });
        if (response.alumni) {
          localStorage.setItem('alumni_id', response.alumni.id);
          localStorage.setItem('alumni_auth_id', response.alumni.auth_id);
        }
        window.location.href = '/alumni/dashboard';
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } }; message?: string };
      if (!error.response) {
        setError("Unable to connect to the server. Please ensure the backend is running on port 8000.");
      } else {
        setError(error.response?.data?.detail || "Invalid login credentials");
      }
    } finally {
      setLoading(false);
    }
  };

  const registerLink =
    role === 'student' ? '/register' :
    role === 'company' ? '/company/register' :
    role === 'tpo' ? '/tpo/register' :
    '/alumni/register';

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4 text-stone-900">
      <div className="w-full max-w-4xl bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Side: Classical Academic Column (No Black, No Blue) */}
        <div className="w-full md:w-5/12 bg-stone-100 border-r border-stone-200 p-8 flex flex-col justify-between hidden md:flex">
          <div>
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-9 h-9 rounded-lg bg-emerald-800 flex items-center justify-center text-white font-serif font-bold text-lg shadow-2xs">
                S
              </div>
              <span className="font-serif font-bold text-stone-900 text-lg">SkillGraph</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-stone-900 mb-2 font-serif">
              Institutional Placement Platform
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              Standardized competency benchmarking, live market roadmaps, and campus-to-corporate career pipelines.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-stone-200 text-xs text-stone-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>Verified Hireability Index (GLI)</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>Adaptive Engineering Assessments</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>Institutional Placement Clusters</span>
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div className="w-full md:w-7/12 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-4">
            <h2 className="text-2xl font-bold text-stone-900 font-serif">Sign In to Your Portal</h2>
            <p className="text-stone-500 text-xs mt-1">Select your platform role or click a demo account below.</p>
          </div>

          {/* Quick Demo Fill Bar */}
          <div className="mb-5 p-3.5 bg-stone-50 rounded-xl border border-stone-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Demo Accounts (1-Click Fill):</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllCreds(true)}
                className="text-[11px] text-emerald-800 hover:text-emerald-950 font-bold underline cursor-pointer"
              >
                View All 18 Accounts
              </button>
            </div>
            
            <div className="flex flex-wrap gap-1.5">
              {FEATURED_DEMOS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => selectDemo(acc)}
                  className={`px-2.5 py-1 text-[11px] rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer ${
                    email.toLowerCase() === acc.email.toLowerCase() 
                      ? 'bg-emerald-800 text-white border-emerald-900 font-bold shadow-2xs' 
                      : 'bg-white text-stone-700 hover:bg-stone-100 border-stone-300 font-medium'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    acc.role === 'student' ? 'bg-emerald-500' :
                    acc.role === 'tpo' ? 'bg-indigo-500' :
                    acc.role === 'alumni' ? 'bg-amber-500' : 'bg-purple-500'
                  }`} />
                  <span>{acc.label}</span>
                </button>
              ))}
            </div>

            <p className="text-[10px] text-stone-500 mt-2 font-serif italic">
              All demo passwords: <span className="font-mono font-bold text-stone-700 not-italic">Acntname@123</span> (e.g., Aarav@123, Tpo.canara@123)
            </p>
          </div>

          {/* Role Tabs */}
          <div className="flex gap-1.5 mb-6 bg-stone-100 p-1 rounded-xl w-fit flex-wrap border border-stone-200">
            {(['student', 'company', 'tpo', 'alumni'] as Role[]).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => { setRole(r); setError(''); }}
                className={`px-3 py-1.5 text-xs rounded-lg capitalize transition-all ${
                  role === r 
                    ? 'bg-emerald-800 text-white font-bold shadow-2xs' 
                    : 'text-stone-600 hover:text-stone-900 font-medium'
                }`}
              >
                {r === 'tpo' ? 'TPO / College' : r}
              </button>
            ))}
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl text-xs mb-6">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">Email Address</label>
              <input
                type="email" 
                required
                className="w-full p-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-emerald-800 text-stone-900"
                value={email} 
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600">Password</label>
                {role === 'student' && (
                  <Link href="/forgot-password" className="text-xs text-emerald-800 hover:underline font-semibold">
                    Forgot password?
                  </Link>
                )}
              </div>
              <input
                type="password" 
                required
                className="w-full p-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-emerald-800 text-stone-900"
                value={password} 
                onChange={e => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center px-6 py-2.5 bg-emerald-800 text-white text-sm font-bold rounded-xl hover:bg-emerald-900 disabled:opacity-50 mt-6 shadow-2xs transition-colors"
            >
              {loading ? "Signing in..." : "Sign In"} <LogIn className="w-4 h-4 ml-2" />
            </button>

            {role === 'student' && (
              <>
                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-stone-200"></div></div>
                  <div className="relative flex justify-center text-xs"><span className="px-2 bg-white text-stone-400 uppercase font-semibold">Testing Bypass</span></div>
                </div>

                <button
                  type="button"
                  onClick={handleDevLogin}
                  disabled={loading}
                  className="w-full flex items-center justify-center px-6 py-2.5 bg-stone-100 text-stone-800 text-xs font-bold rounded-xl hover:bg-stone-200 border border-stone-300 transition-colors"
                >
                  <GraduationCap className="w-4 h-4 mr-2 text-emerald-800" /> Fast Dev Login (Demo Student)
                </button>
              </>
            )}
          </form>

          <div className="mt-6 text-center text-xs text-stone-600">
            Don&apos;t have an account?{' '}
            <Link href={registerLink} className="text-emerald-800 font-bold hover:underline">
              Register here
            </Link>
          </div>
        </div>
      </div>

      {/* All Demo Credentials Modal */}
      {showAllCreds && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-stone-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-800 text-white rounded-lg">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-base text-stone-900">Institutional Demo Credentials Directory</h3>
                  <p className="text-xs text-stone-500">18 pre-seeded accounts across 4 platform roles. Click any card to auto-fill the login form.</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowAllCreds(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-5 space-y-6">
              {['Students', 'TPO Officials', 'Alumni Mentors', 'Corporate Recruiters'].map((cat) => {
                const accountsInCat = ALL_DEMO_ACCOUNTS.filter(a => a.category === cat);
                return (
                  <div key={cat}>
                    <div className="flex items-center gap-2 pb-2 mb-2.5 border-b border-stone-100">
                      {cat === 'Students' && <GraduationCap className="w-4 h-4 text-emerald-800" />}
                      {cat === 'TPO Officials' && <Building2 className="w-4 h-4 text-indigo-700" />}
                      {cat === 'Alumni Mentors' && <UserCheck className="w-4 h-4 text-amber-700" />}
                      {cat === 'Corporate Recruiters' && <Briefcase className="w-4 h-4 text-purple-700" />}
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-700">{cat}</span>
                      <span className="text-[10px] text-stone-400 font-mono">({accountsInCat.length} seeded)</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {accountsInCat.map((acc) => (
                        <div 
                          key={acc.email}
                          onClick={() => {
                            selectDemo(acc);
                            setShowAllCreds(false);
                          }}
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-all hover:border-emerald-700 hover:bg-stone-50 group ${
                            email.toLowerCase() === acc.email.toLowerCase()
                              ? 'border-emerald-800 bg-emerald-50/50 ring-1 ring-emerald-800'
                              : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs text-stone-900 group-hover:text-emerald-900">{acc.name}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
                              {acc.label}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-stone-600 truncate">{acc.email}</div>
                          <div className="text-[10px] text-stone-500 mt-1 line-clamp-1">{acc.desc}</div>
                          <div className="mt-2.5 flex items-center justify-between pt-1.5 border-t border-stone-100 text-[10px]">
                            <span className="text-stone-400 font-mono">Password: <strong className="text-stone-700">{acc.password}</strong></span>
                            <span className="text-emerald-800 font-bold group-hover:translate-x-0.5 transition-transform">Use &rarr;</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
              <span className="text-xs text-stone-500">
                Password pattern for all accounts: <code className="bg-stone-200 px-1.5 py-0.5 rounded font-mono text-stone-800 font-bold">Acntname@123</code>
              </span>
              <button
                type="button"
                onClick={() => setShowAllCreds(false)}
                className="px-4 py-1.5 text-xs font-semibold bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-lg cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}