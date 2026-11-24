"use client";

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { 
  LogIn, 
  GraduationCap, 
  Briefcase, 
  Building2, 
  Users, 
  CheckCircle2, 
  Eye, 
  EyeOff, 
  Mail, 
  Lock, 
  Sparkles, 
  ShieldCheck, 
  ArrowRight,
  TrendingUp,
  Code2
} from 'lucide-react';
import { loginStudent, devLoginStudent } from '@/lib/api';
import { loginCompany } from '@/lib/companyApi';
import { loginTPO } from '@/lib/tpoApi';
import { loginAlumni } from '@/lib/alumniApi';

type Role = 'student' | 'company' | 'tpo' | 'alumni';

interface DemoAccount {
  role: Role;
  label: string;
  roleBadge: string;
  email: string;
  password: string;
  description: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: 'student', label: 'Aarav Sharma', roleBadge: 'Student', email: 'Aarav@skillgraph.com', password: 'Aarav@123', description: 'Top full-stack student (784 GLI)' },
  { role: 'student', label: 'Priya Patel', roleBadge: 'Student', email: 'Priya@skillgraph.com', password: 'Priya@123', description: 'AI & Data Science specialist (742 GLI)' },
  { role: 'student', label: 'Nikhil Verma', roleBadge: 'Student', email: 'Nikhil@skillgraph.com', password: 'Nikhil@123', description: 'Early-stage learner (420 GLI)' },
  { role: 'company', label: 'Google Recruiter', roleBadge: 'Company', email: 'Recruiter.google@skillgraph.com', password: 'Recruiter.google@123', description: 'Enterprise hiring portal' },
  { role: 'company', label: 'Razorpay Recruiter', roleBadge: 'Company', email: 'Recruiter.razorpay@skillgraph.com', password: 'Recruiter.razorpay@123', description: 'Fintech engineering hiring' },
  { role: 'tpo', label: 'Canara College TPO', roleBadge: 'TPO', email: 'Tpo.canara@skillgraph.com', password: 'Tpo.canara@123', description: 'Placement director dashboard' },
  { role: 'alumni', label: 'Thejas Rao', roleBadge: 'Alumni', email: 'Alumni.thejas@skillgraph.com', password: 'Alumni.thejas@123', description: 'Google SDE & Alumni Mentor' },
];

function LoginFormContent() {
  const searchParams = useSearchParams();

  const [role, setRole] = useState<Role>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAllDemos, setShowAllDemos] = useState(false);

  const selectDemo = (acc: DemoAccount) => {
    setRole(acc.role);
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  useEffect(() => {
    const roleParam = searchParams.get('role') as Role | null;
    const emailParam = searchParams.get('email');

    if (roleParam && ['student', 'company', 'tpo', 'alumni'].includes(roleParam)) {
      setRole(roleParam);
    }

    if (emailParam) {
      const match = DEMO_ACCOUNTS.find(a => a.email.toLowerCase() === emailParam.toLowerCase());
      if (match) {
        selectDemo(match);
      } else {
        setEmail(emailParam);
        const prefix = emailParam.split('@')[0];
        setPassword(`${prefix}@123`);
      }
    }
  }, [searchParams]);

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
          localStorage.setItem('company_name', response.company.name || '');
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
      const errorObj = err as { response?: { data?: { detail?: string } }; message?: string };
      if (!errorObj.response) {
        setError("Unable to connect to the server. Please ensure the backend is running on port 8000.");
      } else {
        setError(errorObj.response?.data?.detail || "Invalid login credentials");
      }
    } finally {
      setLoading(false);
    }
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
      setError("Dev login failed. Ensure there is at least one student in the database.");
      setLoading(false);
    }
  };

  const registerLink =
    role === 'student' ? '/register' :
    role === 'company' ? '/company/register' :
    role === 'tpo' ? '/tpo/register' :
    '/alumni/register';

  const roleMeta = {
    student: {
      title: 'Student & Candidate Portal',
      subtitle: 'Access your verified skill graph, take adaptive assessments, and review interview invitations.',
      icon: GraduationCap,
      color: 'emerald'
    },
    company: {
      title: 'Employer & Recruiter Portal',
      subtitle: 'Screen pre-verified engineering talent, post jobs, and coordinate technical interviews.',
      icon: Briefcase,
      color: 'blue'
    },
    tpo: {
      title: 'College TPO Director Portal',
      subtitle: 'Track institutional placement clusters, NAAC metrics, and corporate campus drives.',
      icon: Building2,
      color: 'amber'
    },
    alumni: {
      title: 'Alumni & Mentor Portal',
      subtitle: 'Offer corporate referrals, guide student open-source repositories, and conduct mock reviews.',
      icon: Users,
      color: 'purple'
    }
  };

  const currentRoleMeta = roleMeta[role];
  const CurrentRoleIcon = currentRoleMeta.icon;

  const filteredDemos = showAllDemos 
    ? DEMO_ACCOUNTS 
    : DEMO_ACCOUNTS.filter(a => a.role === role);

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4 sm:p-6 text-stone-900 selection:bg-emerald-100 selection:text-emerald-900">
      <div className="w-full max-w-4xl bg-white border border-stone-200 rounded-3xl shadow-xl overflow-hidden flex flex-col md:flex-row transition-all">
        
        {/* Left Academic Branding Column */}
        <div className="w-full md:w-5/12 bg-gradient-to-br from-stone-100 via-stone-50 to-stone-100/90 border-r border-stone-200/80 p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden hidden md:flex">
          {/* Subtle background ornamentation */}
          <div className="absolute -top-24 -left-24 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-stone-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            {/* Brand Header */}
            <Link href="/" className="inline-flex items-center gap-3 mb-8 group">
              <div className="w-10 h-10 rounded-xl bg-emerald-800 text-white flex items-center justify-center font-serif font-bold text-xl shadow-sm group-hover:bg-emerald-900 transition-colors">
                S
              </div>
              <div>
                <span className="font-serif font-bold text-stone-900 text-xl tracking-tight block">SkillGraph</span>
                <span className="text-[10px] uppercase tracking-widest text-emerald-800 font-semibold block">Academic Verification</span>
              </div>
            </Link>

            {/* Headline */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Standardized Competency Engine</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-stone-900 mb-3 font-serif leading-snug">
              From Campus Potential to Verified Industry Readiness
            </h1>
            <p className="text-xs text-stone-600 leading-relaxed">
              Replacing keyword-based resume screening with empirical code evaluation, oral project defenses, and credit-score style Hireability Benchmarks (300–850).
            </p>

            {/* Core Value Pillars */}
            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/70 border border-stone-200/70 shadow-2xs">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 mt-0.5">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-stone-900">Verified Hireability Index (GLI)</h4>
                  <p className="text-[11px] text-stone-500 leading-normal">
                    Credit-score scale (300–850) calculated from verified competency, stack synergy, and recency decay.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/70 border border-stone-200/70 shadow-2xs">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 mt-0.5">
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-stone-900">Multi-Level Assessment Guard</h4>
                  <p className="text-[11px] text-stone-500 leading-normal">
                    L1 automated coding sandboxes and L2 AI-guided oral defense of production repository milestones.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/70 border border-stone-200/70 shadow-2xs">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 mt-0.5">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-stone-900">Institutional Talent Clusters</h4>
                  <p className="text-[11px] text-stone-500 leading-normal">
                    Direct integration connecting students, corporate talent recruiters, college TPOs, and verified alumni.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom stats badge */}
          <div className="pt-6 border-t border-stone-200/80 flex items-center justify-between text-[11px] text-stone-500 relative z-10">
            <span>© 2026 SkillGraph AI</span>
            <span className="flex items-center gap-1 font-semibold text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" /> Live Placement Network
            </span>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="w-full md:w-7/12 p-8 sm:p-10 flex flex-col justify-between">
          <div>
            {/* Header with dynamic role info */}
            <div className="flex items-center justify-between gap-3 mb-2">
              <div>
                <h2 className="text-2xl font-bold text-stone-900 font-serif tracking-tight">
                  Sign In to Portal
                </h2>
                <p className="text-stone-500 text-xs mt-0.5">
                  {currentRoleMeta.subtitle}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                <CurrentRoleIcon className="w-5 h-5 text-emerald-800" />
              </div>
            </div>

            {/* Role Tabs */}
            <div className="grid grid-cols-4 gap-1.5 my-5 bg-stone-100 p-1 rounded-2xl border border-stone-200">
              {(['student', 'company', 'tpo', 'alumni'] as Role[]).map(r => {
                const isSelected = role === r;
                const Icon = roleMeta[r].icon;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => { setRole(r); setError(''); }}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isSelected 
                        ? 'bg-emerald-800 text-white shadow-xs font-bold' 
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="capitalize hidden sm:inline">{r === 'tpo' ? 'TPO' : r}</span>
                  </button>
                );
              })}
            </div>

            {/* Demo Quick-Fill Bar */}
            <div className="mb-5 p-3 rounded-2xl bg-stone-50 border border-stone-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-stone-600 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-600" /> Demo Accounts ({filteredDemos.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllDemos(!showAllDemos)}
                  className="text-[10px] text-emerald-800 font-semibold hover:underline cursor-pointer"
                >
                  {showAllDemos ? 'Show Active Role Only' : 'Show All Roles'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredDemos.map((acc) => {
                  const isCurrent = email.toLowerCase() === acc.email.toLowerCase();
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => selectDemo(acc)}
                      title={acc.description}
                      className={`px-2.5 py-1 text-[11px] rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isCurrent
                          ? 'bg-emerald-800 text-white border-emerald-800 font-bold shadow-2xs'
                          : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-200'
                      }`}
                    >
                      <span>{acc.label}</span>
                      {showAllDemos && (
                        <span className={`text-[9px] px-1 py-0.2 rounded font-medium ${
                          isCurrent ? 'bg-emerald-900 text-emerald-100' : 'bg-stone-100 text-stone-500'
                        }`}>
                          {acc.roleBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl text-xs mb-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email" 
                    required
                    placeholder={role === 'student' ? 'student@skillgraph.com' : 'official@organization.com'}
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-hidden focus:border-emerald-800 focus:ring-2 focus:ring-emerald-800/20 text-stone-900 transition-all placeholder:text-stone-400"
                    value={email} 
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-700">
                    Password
                  </label>
                  {role === 'student' && (
                    <Link href="/forgot-password" className="text-[11px] text-emerald-800 hover:underline font-semibold">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"} 
                    required
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:outline-hidden focus:border-emerald-800 focus:ring-2 focus:ring-emerald-800/20 text-stone-900 transition-all placeholder:text-stone-400"
                    value={password} 
                    onChange={e => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-emerald-800 text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-emerald-900 disabled:opacity-50 mt-5 shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <span>{loading ? "Authenticating..." : `Sign In as ${role === 'tpo' ? 'TPO' : role.charAt(0).toUpperCase() + role.slice(1)}`}</span>
                <LogIn className="w-4 h-4" />
              </button>

              {role === 'student' && (
                <>
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-stone-200"></div>
                    </div>
                    <div className="relative flex justify-center text-[11px]">
                      <span className="px-2.5 bg-white text-stone-400 font-semibold uppercase tracking-wider">
                        Quick Evaluator Sandbox
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDevLogin}
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-xl border border-stone-300 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Instant Student Bypass (1-Click Sandbox)</span>
                  </button>
                </>
              )}
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 text-center text-xs text-stone-600">
            Don&apos;t have an accredited account?{' '}
            <Link href={registerLink} className="text-emerald-800 font-bold hover:underline inline-flex items-center gap-0.5">
              <span>Register new {role}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-stone-50 flex items-center justify-center text-xs text-stone-500">
        Loading portal...
      </div>
    }>
      <LoginFormContent />
    </Suspense>
  );
}

