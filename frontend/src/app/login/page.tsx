"use client";

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { 
  LogIn, 
  GraduationCap, 
  CheckCircle2, 
  KeyRound, 
  Sparkles, 
  Building2, 
  Briefcase, 
  UserCheck, 
  X, 
  Zap,
  ArrowRight,
  ShieldAlert
} from 'lucide-react';
import { loginStudent, devLoginStudent } from '@/lib/api';
import { loginCompany } from '@/lib/companyApi';
import { loginTPO } from '@/lib/tpoApi';
import { loginAlumni } from '@/lib/alumniApi';

type Role = 'student' | 'company' | 'tpo' | 'alumni';

interface DemoAccount {
  role: Role;
  label: string;
  category: 'Students' | 'Corporate Recruiters' | 'TPO Officials' | 'Alumni Mentors';
  name: string;
  email: string;
  password: string;
  desc: string;
}

const ALL_DEMO_ACCOUNTS: DemoAccount[] = [
  // Students
  { 
    role: 'student', 
    category: 'Students', 
    name: 'Aarav Sharma', 
    label: 'Aarav (Top Star)', 
    email: 'Aarav@skillgraph.com', 
    password: 'Aarav@123', 
    desc: 'GLI 783 • L2 Badges • Hired at Google India (100% Match)' 
  },
  { 
    role: 'student', 
    category: 'Students', 
    name: 'Priya Rao', 
    label: 'Priya (AI Specialist)', 
    email: 'Priya@skillgraph.com', 
    password: 'Priya@123', 
    desc: 'GLI 742 • Python/ML Verified • Google Shortlist (89% Match)' 
  },
  { 
    role: 'student', 
    category: 'Students', 
    name: 'Sneha Patil', 
    label: 'Sneha (Frontend Lead)', 
    email: 'Sneha@skillgraph.com', 
    password: 'Sneha@123', 
    desc: 'GLI 735 • React & Next.js L2 • Razorpay Shortlist (100% Match)' 
  },
  { 
    role: 'student', 
    category: 'Students', 
    name: 'Kunal Patel', 
    label: 'Kunal (Cloud DevOps)', 
    email: 'Kunal@skillgraph.com', 
    password: 'Kunal@123', 
    desc: 'GLI 768 • Docker L2, AWS L1 • Top Candidate at AWS & Google' 
  },
  { 
    role: 'student', 
    category: 'Students', 
    name: 'Rohan Deshmukh', 
    label: 'Rohan (Web Developer)', 
    email: 'Rohan@skillgraph.com', 
    password: 'Rohan@123', 
    desc: 'GLI 608 • React & Node.js • Microsoft & Razorpay Applicant' 
  },
  { 
    role: 'student', 
    category: 'Students', 
    name: 'Nikhil Verma', 
    label: 'Nikhil (Novice Gatekept)', 
    email: 'Nikhil@skillgraph.com', 
    password: 'Nikhil@123', 
    desc: 'GLI 320 • Shows Live AI Rejection Feedback & Gap Analysis' 
  },

  // Corporate Recruiters
  { 
    role: 'company', 
    category: 'Corporate Recruiters', 
    name: 'Google India', 
    label: 'Google Recruiter', 
    email: 'Recruiter.google@skillgraph.com', 
    password: 'Recruiter.google@123', 
    desc: 'Pooja Varma • Cloud Systems Job (22 Applicants, Shortlists & Offers)' 
  },
  { 
    role: 'company', 
    category: 'Corporate Recruiters', 
    name: 'Razorpay', 
    label: 'Razorpay Recruiter', 
    email: 'Recruiter.razorpay@skillgraph.com', 
    password: 'Recruiter.razorpay@123', 
    desc: 'Vikram Sengupta • Frontend Architect Job (20 Applicants & Auto-Shortlist)' 
  },
  { 
    role: 'company', 
    category: 'Corporate Recruiters', 
    name: 'Microsoft IDC', 
    label: 'Microsoft Recruiter', 
    email: 'Recruiter.microsoft@skillgraph.com', 
    password: 'Recruiter.microsoft@123', 
    desc: 'Rahul Nair • Fullstack Cloud Platform Engineer Job (20 Applicants)' 
  },
  { 
    role: 'company', 
    category: 'Corporate Recruiters', 
    name: 'Amazon AWS', 
    label: 'Amazon Recruiter', 
    email: 'Recruiter.amazon@skillgraph.com', 
    password: 'Recruiter.amazon@123', 
    desc: 'Sneha Menon • Cloud Infrastructure & DevOps Hiring Drive' 
  },

  // TPO Officials
  { 
    role: 'tpo', 
    category: 'TPO Officials', 
    name: 'Prof. Amar Sharma', 
    label: 'Canara Engg TPO', 
    email: 'Tpo.canara@skillgraph.com', 
    password: 'Tpo.canara@123', 
    desc: '61 Enrolled • 125 Verified Skills • Placement Funnel & GLI Scores' 
  },
  { 
    role: 'tpo', 
    category: 'TPO Officials', 
    name: 'Dr. Rajesh Shetty', 
    label: 'Sahyadri College TPO', 
    email: 'Tpo.sahyadri@skillgraph.com', 
    password: 'Tpo.sahyadri@123', 
    desc: '32 Enrolled • Regional Engineering Cohort Placement Monitoring' 
  },
  { 
    role: 'tpo', 
    category: 'TPO Officials', 
    name: 'Dr. K. V. Rao', 
    label: 'NITK Surathkal TPO', 
    email: 'Tpo.nitk@skillgraph.com', 
    password: 'Tpo.nitk@123', 
    desc: '38 Enrolled • NITK Regional Placement & Skill Analytics' 
  },
  { 
    role: 'tpo', 
    category: 'TPO Officials', 
    name: 'Prof. Ananya Hegde', 
    label: 'RVCE Bangalore TPO', 
    email: 'Tpo.rvce@skillgraph.com', 
    password: 'Tpo.rvce@123', 
    desc: '22 Enrolled • RVCE Tech Career Development Cluster' 
  },

  // Alumni Mentors
  { 
    role: 'alumni', 
    category: 'Alumni Mentors', 
    name: 'Thejas Rao', 
    label: 'Thejas (Microsoft SDE)', 
    email: 'Alumni.thejas@skillgraph.com', 
    password: 'Alumni.thejas@123', 
    desc: 'Azure Core Referral • Open-Source Distributed Cache Project' 
  },
  { 
    role: 'alumni', 
    category: 'Alumni Mentors', 
    name: 'Kavya Patil', 
    label: 'Kavya (Razorpay SDE)', 
    email: 'Alumni.kavya@skillgraph.com', 
    password: 'Alumni.kavya@123', 
    desc: 'FinTech Checkout UI Mentorship • Headless Payment Design System' 
  },
  { 
    role: 'alumni', 
    category: 'Alumni Mentors', 
    name: 'Rohan Deshmukh', 
    label: 'Rohan (Amazon AWS)', 
    email: 'Alumni.rohan@skillgraph.com', 
    password: 'Alumni.rohan@123', 
    desc: 'Cloud Architecture Mentorship • Kubernetes Chaos Bot' 
  },
  { 
    role: 'alumni', 
    category: 'Alumni Mentors', 
    name: 'Aditya Bhatt', 
    label: 'Aditya (Google ML)', 
    email: 'Alumni.aditya@skillgraph.com', 
    password: 'Alumni.aditya@123', 
    desc: 'Vector Similarity Pipeline • Google AI Referral Pipeline' 
  }
];

function LoginFormContent() {
  const searchParams = useSearchParams();

  const [role, setRole] = useState<Role>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAllCreds, setShowAllCreds] = useState(false);
  const [loadedAccount, setLoadedAccount] = useState<DemoAccount | null>(null);
  const [filterRole, setFilterRole] = useState<'all' | 'student' | 'company' | 'tpo' | 'alumni'>('all');

  const selectDemo = (acc: DemoAccount, autoSubmit = false) => {
    setRole(acc.role);
    setEmail(acc.email);
    setPassword(acc.password);
    setLoadedAccount(acc);
    setError('');

    if (autoSubmit) {
      setTimeout(() => {
        executeLogin(acc.role, acc.email, acc.password);
      }, 150);
    }
  };

  useEffect(() => {
    const roleParam = searchParams.get('role') as Role | null;
    const emailParam = searchParams.get('email');
    const autoParam = searchParams.get('auto');

    if (roleParam && ['student', 'company', 'tpo', 'alumni'].includes(roleParam)) {
      setRole(roleParam);
    }

    if (emailParam) {
      const match = ALL_DEMO_ACCOUNTS.find(a => a.email.toLowerCase() === emailParam.toLowerCase());
      if (match) {
        selectDemo(match, autoParam === 'true');
      } else {
        setEmail(emailParam);
        const prefix = emailParam.split('@')[0];
        setPassword(`${prefix}@123`);
      }
    }
  }, [searchParams]);

  const executeLogin = async (targetRole: Role, targetEmail: string, targetPass: string) => {
    setLoading(true);
    setError('');

    try {
      if (targetRole === 'student') {
        const response = await loginStudent({ email: targetEmail, password: targetPass });
        if (response.user) {
          localStorage.setItem('student_id', response.user.id);
          localStorage.setItem('student_github', response.user.github_url || '');
          localStorage.setItem('student_name', response.user.name || '');
        }
        window.location.href = '/dashboard';

      } else if (targetRole === 'company') {
        const response = await loginCompany({ email: targetEmail, password: targetPass });
        if (response.company) {
          localStorage.setItem('company_id', response.company.id);
          localStorage.setItem('company_auth_id', response.auth_id);
        }
        window.location.href = '/company/dashboard';

      } else if (targetRole === 'tpo') {
        const response = await loginTPO({ email: targetEmail, password: targetPass });
        if (response.tpo_official) {
          localStorage.setItem('tpo_id', response.tpo_official.id);
          localStorage.setItem('tpo_auth_id', response.tpo_official.auth_id);
        }
        window.location.href = '/tpo/dashboard';

      } else if (targetRole === 'alumni') {
        const response = await loginAlumni({ email: targetEmail, password: targetPass });
        if (response.alumni) {
          localStorage.setItem('alumni_id', response.alumni.id);
          localStorage.setItem('alumni_auth_id', response.alumni.auth_id);
        }
        window.location.href = '/alumni/dashboard';
      }
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string } }; message?: string };
      if (!errorObj.response) {
        setError("Unable to connect to backend server on port 8000. Please verify the service is running.");
      } else {
        setError(errorObj.response?.data?.detail || "Invalid login credentials. Please check password.");
      }
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(role, email, password);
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
    } catch {
      setError("Dev login failed. Ensure students exist in database.");
      setLoading(false);
    }
  };

  const visibleDemos = filterRole === 'all'
    ? ALL_DEMO_ACCOUNTS.slice(0, 8)
    : ALL_DEMO_ACCOUNTS.filter(a => a.role === filterRole);

  const registerLink =
    role === 'student' ? '/register' :
    role === 'company' ? '/company/register' :
    role === 'tpo' ? '/tpo/register' :
    '/alumni/register';

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4 text-stone-900">
      <div className="w-full max-w-5xl bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Side: Academic Branding Column */}
        <div className="w-full md:w-5/12 bg-stone-100 border-r border-stone-200 p-8 flex flex-col justify-between hidden md:flex">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5 mb-6 group">
              <div className="w-9 h-9 rounded-lg bg-emerald-800 flex items-center justify-center text-white font-serif font-bold text-lg shadow-2xs group-hover:bg-emerald-900 transition-colors">
                S
              </div>
              <span className="font-serif font-bold text-stone-900 text-lg">SkillGraph</span>
            </Link>

            <h1 className="text-2xl font-bold tracking-tight text-stone-900 mb-2 font-serif">
              Institutional Placement Platform
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed mb-6">
              Standardized competency benchmarking, live market roadmaps, proctored verification, and unified campus recruiting.
            </p>

            <div className="p-3.5 bg-white rounded-xl border border-stone-200 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-stone-800">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Expo Showcase Active</span>
              </div>
              <p className="text-stone-500 text-[11px] leading-relaxed">
                18 pre-seeded demo personas available. Click any demo pill on the right to auto-fill credentials without typing.
              </p>
            </div>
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
              <span>Institutional Placement Funnel</span>
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Login & Demo Selector */}
        <div className="w-full md:w-7/12 p-6 sm:p-9 flex flex-col justify-center">
          
          <div className="mb-4">
            <h2 className="text-2xl font-bold text-stone-900 font-serif">Sign In to Your Portal</h2>
            <p className="text-stone-500 text-xs mt-1">Select your platform role or click any demo account below to auto-fill.</p>
          </div>

          {/* Quick Demo Fill Bar */}
          <div className="mb-5 p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Demo Accounts (1-Click Auto Fill):</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllCreds(true)}
                className="text-[11px] text-emerald-800 hover:text-emerald-950 font-bold underline cursor-pointer"
              >
                View All 18 Directory
              </button>
            </div>

            {/* Quick Filter Tabs */}
            <div className="flex items-center gap-1 text-[10px] pb-1">
              {[
                { id: 'all', label: 'Featured' },
                { id: 'student', label: 'Students' },
                { id: 'company', label: 'Companies' },
                { id: 'tpo', label: 'TPOs' },
                { id: 'alumni', label: 'Alumni' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterRole(tab.id as any)}
                  className={`px-2 py-0.5 rounded cursor-pointer transition-all ${
                    filterRole === tab.id
                      ? 'bg-stone-800 text-white font-bold'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Demo Pills */}
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
              {visibleDemos.map((acc) => {
                const isSelected = email.toLowerCase() === acc.email.toLowerCase();

                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => selectDemo(acc)}
                    className={`px-2.5 py-1 text-[11px] rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer text-left ${
                      isSelected 
                        ? 'bg-emerald-800 text-white border-emerald-900 font-bold shadow-2xs ring-1 ring-emerald-800' 
                        : 'bg-white text-stone-700 hover:bg-stone-100 border-stone-300 font-medium'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      acc.role === 'student' ? 'bg-emerald-500' :
                      acc.role === 'tpo' ? 'bg-indigo-500' :
                      acc.role === 'alumni' ? 'bg-amber-500' : 'bg-purple-500'
                    }`} />
                    <span className="truncate max-w-[170px]">{acc.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Loaded Notification */}
            {loadedAccount && (
              <div className="mt-2 p-2 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs text-emerald-900">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="font-medium">
                    Credentials loaded for <strong>{loadedAccount.name}</strong> ({loadedAccount.role.toUpperCase()})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => executeLogin(loadedAccount.role, loadedAccount.email, loadedAccount.password)}
                  disabled={loading}
                  className="px-2.5 py-0.5 bg-emerald-800 text-white font-bold text-[10px] rounded hover:bg-emerald-900 transition-colors cursor-pointer"
                >
                  Instant Sign In &rarr;
                </button>
              </div>
            )}
          </div>

          {/* Role Tabs */}
          <div className="flex gap-1.5 mb-5 bg-stone-100 p-1 rounded-xl w-fit flex-wrap border border-stone-200">
            {(['student', 'company', 'tpo', 'alumni'] as Role[]).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => { setRole(r); setError(''); }}
                className={`px-3 py-1.5 text-xs rounded-lg capitalize transition-all cursor-pointer ${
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
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl text-xs mb-5 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">
                Email Address
              </label>
              <input
                type="email" 
                required
                className="w-full p-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-emerald-800 text-stone-900 font-medium"
                value={email} 
                onChange={e => {
                  setEmail(e.target.value);
                  setLoadedAccount(null);
                }}
                placeholder="name@skillgraph.com"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                  Password
                </label>
                {role === 'student' && (
                  <Link href="/forgot-password" className="text-xs text-emerald-800 hover:underline font-semibold">
                    Forgot password?
                  </Link>
                )}
              </div>
              <input
                type="password" 
                required
                className="w-full p-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-emerald-800 text-stone-900 font-medium"
                value={password} 
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center px-6 py-2.5 bg-emerald-800 text-white text-sm font-bold rounded-xl hover:bg-emerald-900 disabled:opacity-50 mt-5 shadow-2xs transition-colors cursor-pointer"
            >
              {loading ? "Signing in to dashboard..." : `Sign In as ${role.toUpperCase()}`} <LogIn className="w-4 h-4 ml-2" />
            </button>

            {role === 'student' && (
              <>
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-stone-200"></div></div>
                  <div className="relative flex justify-center text-xs"><span className="px-2 bg-white text-stone-400 uppercase font-semibold">Instant Bypass</span></div>
                </div>

                <button
                  type="button"
                  onClick={handleDevLogin}
                  disabled={loading}
                  className="w-full flex items-center justify-center px-6 py-2 bg-stone-100 text-stone-800 text-xs font-bold rounded-xl hover:bg-stone-200 border border-stone-300 transition-colors cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4 mr-2 text-emerald-800" /> Fast Dev Bypass (Direct Demo Student)
                </button>
              </>
            )}
          </form>

          <div className="mt-5 text-center text-xs text-stone-600">
            Don&apos;t have an account?{' '}
            <Link href={registerLink} className="text-emerald-800 font-bold hover:underline">
              Register here
            </Link>
          </div>
        </div>
      </div>

      {/* Complete Demo Credentials Modal */}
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
                  <p className="text-xs text-stone-500">18 verified accounts across 4 roles. Click any card to auto-fill credentials instantly.</p>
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
              {['Students', 'Corporate Recruiters', 'TPO Officials', 'Alumni Mentors'].map((cat) => {
                const accountsInCat = ALL_DEMO_ACCOUNTS.filter(a => a.category === cat);
                return (
                  <div key={cat}>
                    <div className="flex items-center gap-2 pb-2 mb-2.5 border-b border-stone-100">
                      {cat === 'Students' && <GraduationCap className="w-4 h-4 text-emerald-800" />}
                      {cat === 'TPO Officials' && <Building2 className="w-4 h-4 text-indigo-700" />}
                      {cat === 'Alumni Mentors' && <UserCheck className="w-4 h-4 text-amber-700" />}
                      {cat === 'Corporate Recruiters' && <Briefcase className="w-4 h-4 text-purple-700" />}
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-700">{cat}</span>
                      <span className="text-[10px] text-stone-400 font-mono">({accountsInCat.length} accounts)</span>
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
                            <span className="font-bold text-xs text-stone-900 group-hover:text-emerald-950">{acc.name}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
                              {acc.label}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-stone-600 truncate">{acc.email}</div>
                          <div className="text-[10px] text-stone-500 mt-1 line-clamp-1">{acc.desc}</div>
                          <div className="mt-2.5 flex items-center justify-between pt-1.5 border-t border-stone-100 text-[10px]">
                            <span className="text-stone-400 font-mono">Password: <strong className="text-stone-700">{acc.password}</strong></span>
                            <span className="text-emerald-800 font-bold group-hover:translate-x-0.5 transition-transform">Auto Fill &rarr;</span>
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
                Standard password format: <code className="bg-stone-200 px-1.5 py-0.5 rounded font-mono text-stone-800 font-bold">Acntname@123</code>
              </span>
              <button
                type="button"
                onClick={() => setShowAllCreds(false)}
                className="px-4 py-1.5 text-xs font-semibold bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-lg cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-stone-50 flex items-center justify-center text-xs text-stone-500">
        Loading authentication portal...
      </div>
    }>
      <LoginFormContent />
    </Suspense>
  );
}
