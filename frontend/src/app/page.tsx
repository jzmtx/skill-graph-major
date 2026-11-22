"use client";

import { useState } from 'react';
import Link from 'next/link';
import { 
  GraduationCap, 
  Building2, 
  Users, 
  LogIn, 
  Sparkles, 
  ArrowRight, 
  Briefcase, 
  ShieldCheck, 
  Award,
  Zap,
  CheckCircle2
} from 'lucide-react';

interface ShowcaseDemo {
  category: 'student' | 'company' | 'tpo' | 'alumni';
  categoryLabel: string;
  name: string;
  title: string;
  email: string;
  role: 'student' | 'company' | 'tpo' | 'alumni';
  tag: string;
  metric: string;
  color: string;
}

const SHOWCASE_DEMOS: ShowcaseDemo[] = [
  // Students
  {
    category: 'student',
    categoryLabel: 'Student',
    name: 'Aarav Sharma',
    title: 'Final Year CSE • Canara Engineering College',
    email: 'Aarav@skillgraph.com',
    role: 'student',
    tag: 'Top Star • Hired at Google',
    metric: 'GLI 783 • 6 L2 Badges • 100% ATS Match',
    color: 'emerald'
  },
  {
    category: 'student',
    categoryLabel: 'Student',
    name: 'Priya Rao',
    title: 'AIML Specialist • Canara Engineering College',
    email: 'Priya@skillgraph.com',
    role: 'student',
    tag: 'AI Specialist • Shortlisted',
    metric: 'GLI 742 • Python & ML Verified (89% Match)',
    color: 'emerald'
  },
  {
    category: 'student',
    categoryLabel: 'Student',
    name: 'Sneha Patil',
    title: 'Frontend UI Architect • Canara Engineering',
    email: 'Sneha@skillgraph.com',
    role: 'student',
    tag: 'Frontend Lead • Razorpay Shortlist',
    metric: 'GLI 735 • React & Next.js L2 (100% Match)',
    color: 'emerald'
  },
  {
    category: 'student',
    categoryLabel: 'Student',
    name: 'Nikhil Verma',
    title: 'ECE Pre-Final Year • RV College of Engineering',
    email: 'Nikhil@skillgraph.com',
    role: 'student',
    tag: 'Gatekept Novice • AI Gap Demo',
    metric: 'GLI 320 • Shows Live AI Rejection Feedback',
    color: 'stone'
  },

  // Companies / Recruiters
  {
    category: 'company',
    categoryLabel: 'Company ATS',
    name: 'Google India',
    title: 'Pooja Varma • Technical Talent Lead',
    email: 'Recruiter.google@skillgraph.com',
    role: 'company',
    tag: 'Cloud Backend Job • 22 Applicants',
    metric: 'ATS Algorithm Screening & Assessment Dispatch',
    color: 'purple'
  },
  {
    category: 'company',
    categoryLabel: 'Company ATS',
    name: 'Razorpay',
    title: 'Vikram Sengupta • Engineering Hiring Manager',
    email: 'Recruiter.razorpay@skillgraph.com',
    role: 'company',
    tag: 'Frontend Architect Job • 20 Applicants',
    metric: 'Live Candidate Ranking & Auto-Shortlist',
    color: 'purple'
  },
  {
    category: 'company',
    categoryLabel: 'Company ATS',
    name: 'Microsoft IDC',
    title: 'Rahul Nair • Cloud Platform Recruiter',
    email: 'Recruiter.microsoft@skillgraph.com',
    role: 'company',
    tag: 'Fullstack Systems Job • 20 Applicants',
    metric: 'React/Postgres Competency Scoring',
    color: 'purple'
  },

  // TPO Officials
  {
    category: 'tpo',
    categoryLabel: 'Institutional TPO',
    name: 'Prof. Amar Sharma',
    title: 'Head of T&P • Canara Engineering College',
    email: 'Tpo.canara@skillgraph.com',
    role: 'tpo',
    tag: '61 Enrolled • 125 Verified Skills',
    metric: 'Placement Funnel & Institutional GLI Curves',
    color: 'indigo'
  },
  {
    category: 'tpo',
    categoryLabel: 'Institutional TPO',
    name: 'Dr. Rajesh Shetty',
    title: 'Chief Placement Officer • Sahyadri College',
    email: 'Tpo.sahyadri@skillgraph.com',
    role: 'tpo',
    tag: '32 Enrolled • Regional Engineering Cohort',
    metric: 'Cross-Department Analytics & Activity Trends',
    color: 'indigo'
  },

  // Alumni
  {
    category: 'alumni',
    categoryLabel: 'Alumni Mentor',
    name: 'Thejas Rao',
    title: 'SDE II at Microsoft (Batch of 2022)',
    email: 'Alumni.thejas@skillgraph.com',
    role: 'alumni',
    tag: 'Azure Core Referral & OSS Project',
    metric: 'Open Source Mentorship & Direct Referrals',
    color: 'amber'
  },
  {
    category: 'alumni',
    categoryLabel: 'Alumni Mentor',
    name: 'Kavya Patil',
    title: 'Sr. Frontend Engineer at Razorpay',
    email: 'Alumni.kavya@skillgraph.com',
    role: 'alumni',
    tag: 'Payment UX Internship Referral',
    metric: 'Accessible UI Library Mentorship',
    color: 'amber'
  }
];

export default function Home() {
  const [activeFilter, setActiveFilter] = useState<'all' | 'student' | 'company' | 'tpo' | 'alumni'>('all');

  const filteredDemos = activeFilter === 'all' 
    ? SHOWCASE_DEMOS 
    : SHOWCASE_DEMOS.filter(d => d.category === activeFilter);

  return (
    <div className="min-h-screen bg-stone-50 py-10 px-4 text-stone-900">
      <div className="w-full max-w-5xl mx-auto space-y-10">
        
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-semibold shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Project Expo 2026 Showcase Edition</span>
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <div className="w-11 h-11 rounded-xl bg-emerald-800 text-white flex items-center justify-center font-serif font-bold text-2xl shadow-2xs">
              S
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-stone-900 tracking-tight font-serif">
              SkillGraph
            </h1>
          </div>

          <p className="text-stone-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Standardized competency benchmarking, live market roadmaps, proctored skill verification, and campus-to-corporate career pipelines.
          </p>

          <div className="flex items-center justify-center gap-4 text-xs text-stone-500 pt-1">
            <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-700" /> AI Proctoring Verified</span>
            <span>•</span>
            <span className="flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-emerald-700" /> Zero Fake Scores (100% Algorithmic)</span>
            <span>•</span>
            <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-emerald-700" /> 1-Click Demo Login</span>
          </div>
        </div>

        {/* 1-Click Expo Showcase Quick-Login Panel */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-stone-200">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-800 text-white flex items-center justify-center">
                  <Zap className="w-4 h-4 text-amber-300" />
                </div>
                <h2 className="text-xl font-bold font-serif text-stone-900">
                  Expo Demo Accounts (1-Click Auto Fill)
                </h2>
              </div>
              <p className="text-xs text-stone-500 mt-1">
                Select any pre-seeded persona to instantly fill credentials and sign in to their real dashboard.
              </p>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs flex-wrap">
              {[
                { id: 'all', label: 'All Roles' },
                { id: 'student', label: 'Students' },
                { id: 'company', label: 'Companies' },
                { id: 'tpo', label: 'TPOs' },
                { id: 'alumni', label: 'Alumni' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveFilter(tab.id as any)}
                  className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                    activeFilter === tab.id
                      ? 'bg-emerald-800 text-white font-bold shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Persona Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-6">
            {filteredDemos.map((demo) => {
              const loginUrl = `/login?role=${demo.role}&email=${encodeURIComponent(demo.email)}&auto=true`;

              return (
                <Link
                  key={demo.email}
                  href={loginUrl}
                  className="group relative bg-stone-50 hover:bg-emerald-50/40 border border-stone-200 hover:border-emerald-800 rounded-xl p-4.5 transition-all flex flex-col justify-between shadow-2xs hover:shadow-xs cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-700">
                        {demo.categoryLabel}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        {demo.tag}
                      </span>
                    </div>

                    <h3 className="font-serif font-bold text-base text-stone-900 group-hover:text-emerald-950 transition-colors">
                      {demo.name}
                    </h3>
                    <p className="text-xs text-stone-500 line-clamp-1 mb-2">
                      {demo.title}
                    </p>

                    <p className="text-[11px] font-medium text-stone-700 bg-white border border-stone-200 rounded-lg p-2 leading-relaxed">
                      {demo.metric}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-stone-200/70 flex items-center justify-between text-xs font-bold text-emerald-800 group-hover:text-emerald-950">
                    <span className="font-mono text-[10px] text-stone-400 font-normal">
                      {demo.email.split('@')[0]}@123
                    </span>
                    <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      1-Click Sign In <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-3">
            <span>
              All demo passwords follow standard pattern: <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800 font-mono font-bold">Acntname@123</code>
            </span>
            <Link 
              href="/login" 
              className="text-emerald-800 hover:text-emerald-950 font-bold inline-flex items-center gap-1 hover:underline"
            >
              Open Universal Login Page <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Portal Registration / Navigation Cards */}
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-stone-500 text-center mb-4">
            Or Explore Portals by Role
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <Link
              href="/login?role=student"
              className="flex flex-col items-center gap-3 bg-white border border-stone-200 rounded-xl p-5 hover:border-emerald-800 hover:shadow-2xs transition-all group"
            >
              <div className="w-11 h-11 rounded-lg bg-stone-100 group-hover:bg-emerald-50 flex items-center justify-center transition-colors">
                <GraduationCap className="w-5 h-5 text-stone-700 group-hover:text-emerald-800 transition-colors" />
              </div>
              <div className="text-center">
                <span className="font-semibold text-stone-900 text-sm font-serif block">Student Portal</span>
                <span className="text-[11px] text-stone-500">GLI Benchmark & Assessments</span>
              </div>
            </Link>

            <Link
              href="/login?role=company"
              className="flex flex-col items-center gap-3 bg-white border border-stone-200 rounded-xl p-5 hover:border-emerald-800 hover:shadow-2xs transition-all group"
            >
              <div className="w-11 h-11 rounded-lg bg-stone-100 group-hover:bg-emerald-50 flex items-center justify-center transition-colors">
                <Building2 className="w-5 h-5 text-stone-700 group-hover:text-emerald-800 transition-colors" />
              </div>
              <div className="text-center">
                <span className="font-semibold text-stone-900 text-sm font-serif block">Company ATS</span>
                <span className="text-[11px] text-stone-500">JD Upload & Auto-Shortlist</span>
              </div>
            </Link>

            <Link
              href="/login?role=tpo"
              className="flex flex-col items-center gap-3 bg-white border border-stone-200 rounded-xl p-5 hover:border-emerald-800 hover:shadow-2xs transition-all group"
            >
              <div className="w-11 h-11 rounded-lg bg-stone-100 group-hover:bg-emerald-50 flex items-center justify-center transition-colors">
                <GraduationCap className="w-5 h-5 text-stone-700 group-hover:text-emerald-800 transition-colors" />
              </div>
              <div className="text-center">
                <span className="font-semibold text-stone-900 text-sm font-serif block">TPO Institutional</span>
                <span className="text-[11px] text-stone-500">Cohort Placement Analytics</span>
              </div>
            </Link>

            <Link
              href="/login?role=alumni"
              className="flex flex-col items-center gap-3 bg-white border border-stone-200 rounded-xl p-5 hover:border-emerald-800 hover:shadow-2xs transition-all group"
            >
              <div className="w-11 h-11 rounded-lg bg-stone-100 group-hover:bg-emerald-50 flex items-center justify-center transition-colors">
                <Users className="w-5 h-5 text-stone-700 group-hover:text-emerald-800 transition-colors" />
              </div>
              <div className="text-center">
                <span className="font-semibold text-stone-900 text-sm font-serif block">Alumni Network</span>
                <span className="text-[11px] text-stone-500">Referrals & Open Source</span>
              </div>
            </Link>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center pt-4 text-xs text-stone-400">
          <span>SkillGraph Campus Placement Operating System • Built for Project Expo 2026</span>
        </div>

      </div>
    </div>
  );
}
