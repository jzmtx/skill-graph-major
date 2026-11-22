"use client";

import React, { useEffect, useState, useRef } from 'react';
import { getCompanyDashboard, getCompanyJobs, postJob, parseJobDescription, parseJobDescriptionText } from '@/lib/companyApi';
import { useRouter } from 'next/navigation';
import { Briefcase, Plus, X, Users, Building2, CheckCircle2, TrendingUp, Sparkles, UploadCloud, FileText, Loader2, Trash2 } from 'lucide-react';
import Link from 'next/link';

interface SkillItem {
  skill_name: string;
  level: number;
}

export default function CompanyDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [dashboard, setDashboard] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [vacancies, setVacancies] = useState<number>(1);
  const [maxShortlistCount, setMaxShortlistCount] = useState<number>(2);
  const [deadline, setDeadline] = useState<string>('');

  // JD Auto-Extraction States
  const [jdInputMode, setJdInputMode] = useState<'upload' | 'paste'>('upload');
  const [jdPastedText, setJdPastedText] = useState('');
  const [isExtractingJd, setIsExtractingJd] = useState(false);
  const [jdSuccessMsg, setJdSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Skills List State (with Verification Levels 1, 2, 3)
  const [skillsList, setSkillsList] = useState<SkillItem[]>([]);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState<number>(1);

  useEffect(() => {
    const load = async () => {
      const authId = typeof window !== 'undefined' ? localStorage.getItem('company_auth_id') : null;
      if (!authId || authId === 'undefined') {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('company_auth_id');
          localStorage.removeItem('company_id');
        }
        router.push('/login');
        return;
      }
      try {
        const dashData = await getCompanyDashboard(authId);
        setDashboard(dashData);

        const jobList = await getCompanyJobs(authId);
        setJobs(jobList);
      } catch {
        setError('Failed to load dashboard. Please try logging in again.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [router]);

  const handleVacanciesChange = (newVal: number) => {
    const v = Math.max(1, newVal || 1);
    setVacancies(v);
    // Auto-update default double of vacancy applicants
    setMaxShortlistCount(v * 2);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExtractingJd(true);
    setFormError('');
    setJdSuccessMsg('');

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await parseJobDescription(fd);

      if (res && res.success) {
        if (res.title) setTitle(res.title);
        if (res.description) setDescription(res.description);
        if (res.vacancies) {
          setVacancies(res.vacancies);
          setMaxShortlistCount(res.vacancies * 2);
        }
        if (Array.isArray(res.required_skills) && res.required_skills.length > 0) {
          setSkillsList(res.required_skills);
        }
        setJdSuccessMsg(`AI successfully extracted role details, openings, and ${res.required_skills?.length || 0} skills from ${file.name}!`);
      }
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to extract skills from JD document.');
    } finally {
      setIsExtractingJd(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePasteExtract = async () => {
    if (!jdPastedText.trim()) {
      setFormError('Please paste job description text to extract.');
      return;
    }

    setIsExtractingJd(true);
    setFormError('');
    setJdSuccessMsg('');

    try {
      const res = await parseJobDescriptionText(jdPastedText);
      if (res && res.success) {
        if (res.title) setTitle(res.title);
        if (res.description) setDescription(res.description);
        if (res.vacancies) {
          setVacancies(res.vacancies);
          setMaxShortlistCount(res.vacancies * 2);
        }
        if (Array.isArray(res.required_skills) && res.required_skills.length > 0) {
          setSkillsList(res.required_skills);
        }
        setJdSuccessMsg(`AI successfully extracted role details, openings, and ${res.required_skills?.length || 0} skills from pasted JD!`);
      }
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to extract skills from text.');
    } finally {
      setIsExtractingJd(false);
    }
  };

  const handleAddSkillChip = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (skillsList.some(s => s.skill_name.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkillName('');
      return;
    }
    setSkillsList(prev => [...prev, { skill_name: trimmed, level: newSkillLevel }]);
    setNewSkillName('');
  };

  const handleRemoveSkillChip = (index: number) => {
    setSkillsList(prev => prev.filter((_, i) => i !== index));
  };

  const handleSkillLevelChange = (index: number, level: number) => {
    setSkillsList(prev => prev.map((s, i) => i === index ? { ...s, level } : s));
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const authId = typeof window !== 'undefined' ? localStorage.getItem('company_auth_id') : null;
    if (!authId) return;

    if (skillsList.length === 0) {
      setFormError('Please add at least one required skill or upload a Job Description.');
      return;
    }
    
    setFormLoading(true);
    setFormError('');

    try {
      await postJob(authId, {
        title,
        description,
        required_skills: skillsList,
        vacancies: Number(vacancies) || 1,
        max_shortlist_count: Number(maxShortlistCount) || (Number(vacancies) * 2),
        deadline: deadline || null
      });

      const jobList = await getCompanyJobs(authId);
      setJobs(jobList);
      
      const dashData = await getCompanyDashboard(authId);
      setDashboard(dashData);
      
      setShowForm(false);
      setTitle(''); 
      setDescription(''); 
      setSkillsList([]); 
      setVacancies(1); 
      setMaxShortlistCount(2); 
      setDeadline('');
      setJdPastedText('');
      setJdSuccessMsg('');
    } catch (err: any) {
      setFormError(err.response?.data?.detail || 'Failed to post vacancy');
    } finally {
      setFormLoading(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-stone-50 flex items-center justify-center text-stone-500 text-xs">Loading employer dashboard...</div>;
  }

  if (error) {
    return <div className="min-h-screen bg-stone-50 flex items-center justify-center text-red-700 text-xs">{error}</div>;
  }

  const { company, active_jobs, total_applications, shortlisted, hired } = dashboard || {};

  return (
    <div className="min-h-screen bg-stone-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-white shadow-2xs border border-stone-200 rounded-xl flex items-center justify-center text-emerald-800">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-serif font-bold text-stone-900">{company?.name}</h1>
              <p className="text-xs text-stone-500">{company?.industry || 'Enterprise'} • {company?.website || 'Verified Employer'}</p>
            </div>
          </div>
        </div>

        {/* Analytics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Active Roles</p>
              <Briefcase className="w-3.5 h-3.5 text-stone-400" />
            </div>
            <p className="text-2xl font-bold text-stone-900">{active_jobs || 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Total Applicants</p>
              <Users className="w-3.5 h-3.5 text-stone-400" />
            </div>
            <p className="text-2xl font-bold text-stone-900">{total_applications || 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Shortlisted</p>
              <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-stone-900">{shortlisted || 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Candidates Hired</p>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800" />
            </div>
            <p className="text-2xl font-bold text-emerald-800">{hired || 0}</p>
          </div>
        </div>

        {/* Post Job Button */}
        <div className="flex justify-between items-center pt-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">Active Vacancies</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-800 text-white text-xs font-semibold rounded-lg hover:bg-emerald-900 transition-colors shadow-2xs cursor-pointer"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? 'Cancel' : 'Post New Vacancy'}
          </button>
        </div>

        {/* New Job Form */}
        {showForm && (
          <div className="bg-white rounded-xl shadow-sm border border-stone-200 p-6 animate-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between mb-4 border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-stone-900">Publish Position Listing</h3>
                <p className="text-xs text-stone-500 mt-0.5">Upload a JD file or paste text to auto-populate competencies and details using AI.</p>
              </div>
            </div>

            {/* AI Auto-Extract Section */}
            <div className="mb-6 bg-gradient-to-br from-emerald-50/70 via-stone-50 to-amber-50/40 border border-emerald-200/80 rounded-xl p-4.5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-emerald-800 text-white flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-stone-900">AI Job Description (JD) Auto-Extractor</h4>
                    <p className="text-[11px] text-stone-500">Automatically parses role title, vacancies, description & required competency levels.</p>
                  </div>
                </div>

                {/* Mode Selector Tabs */}
                <div className="flex items-center bg-stone-200/60 p-0.5 rounded-lg text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setJdInputMode('upload')}
                    className={`px-3 py-1 rounded-md transition-all ${jdInputMode === 'upload' ? 'bg-white text-emerald-900 font-semibold shadow-2xs' : 'text-stone-600 hover:text-stone-900'}`}
                  >
                    Upload Document
                  </button>
                  <button
                    type="button"
                    onClick={() => setJdInputMode('paste')}
                    className={`px-3 py-1 rounded-md transition-all ${jdInputMode === 'paste' ? 'bg-white text-emerald-900 font-semibold shadow-2xs' : 'text-stone-600 hover:text-stone-900'}`}
                  >
                    Paste JD Text
                  </button>
                </div>
              </div>

              {jdInputMode === 'upload' ? (
                <div className="mt-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="jd-file-input"
                  />
                  <label
                    htmlFor="jd-file-input"
                    className={`flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                      isExtractingJd 
                        ? 'border-emerald-400 bg-emerald-50/40' 
                        : 'border-emerald-300 hover:border-emerald-500 bg-white/70 hover:bg-white'
                    }`}
                  >
                    {isExtractingJd ? (
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-6 h-6 text-emerald-800 animate-spin" />
                        <p className="text-xs font-semibold text-emerald-900">AI is analyzing document & extracting skills...</p>
                        <p className="text-[10px] text-stone-500">Extracting canonical skill tags, experience levels, and vacancy metrics</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <UploadCloud className="w-7 h-7 text-emerald-800" />
                        <p className="text-xs font-bold text-stone-800">
                          Click to upload or drag & drop Job Description
                        </p>
                        <p className="text-[11px] text-stone-500">
                          Supports <span className="font-semibold text-stone-700">PDF (.pdf)</span>, <span className="font-semibold text-stone-700">Word (.docx)</span>, or <span className="font-semibold text-stone-700">Text (.txt)</span>
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <textarea
                    rows={4}
                    value={jdPastedText}
                    onChange={e => setJdPastedText(e.target.value)}
                    placeholder="Paste the full job description or key requirements here..."
                    className="w-full p-2.5 text-xs bg-white border border-stone-300 rounded-lg focus:border-emerald-800 outline-none"
                    disabled={isExtractingJd}
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handlePasteExtract}
                      disabled={isExtractingJd || !jdPastedText.trim()}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-800 text-white font-semibold text-xs rounded-lg hover:bg-emerald-900 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
                    >
                      {isExtractingJd ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Extracting Skills...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
                          Auto-Extract with AI
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Status messages */}
              {jdSuccessMsg && (
                <div className="mt-3 p-2.5 bg-emerald-100/70 border border-emerald-300 text-emerald-900 text-xs rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
                  <span>{jdSuccessMsg}</span>
                </div>
              )}
            </div>

            {formError && (
              <div className="bg-red-50 text-red-700 p-3 rounded-lg text-xs mb-3 border border-red-200">{formError}</div>
            )}

            <form onSubmit={handleCreateJob} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">Job Title</label>
                <input
                  type="text" required
                  className="w-full p-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:border-emerald-800 focus:bg-white outline-none"
                  value={title} onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Senior Backend Engineer"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">Vacancies (Openings)</label>
                  <input
                    type="number" min="1" required
                    className="w-full p-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:border-emerald-800 focus:bg-white outline-none"
                    value={vacancies}
                    onChange={e => handleVacanciesChange(parseInt(e.target.value) || 1)}
                  />
                  <p className="text-[10px] text-stone-400 mt-1">Number of positions to hire.</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">Shortlist Quota (Screening)</label>
                  <input
                    type="number" min="1" required
                    className="w-full p-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:border-emerald-800 focus:bg-white outline-none"
                    value={maxShortlistCount}
                    onChange={e => setMaxShortlistCount(parseInt(e.target.value) || 1)}
                  />
                  <p className="text-[10px] text-stone-500 mt-1 font-medium text-emerald-800">
                    Default 2x ({vacancies * 2} applicants). AI ranks top candidates.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">Registration Closing Date</label>
                  <input
                    type="date"
                    className="w-full p-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:border-emerald-800 focus:bg-white outline-none"
                    value={deadline}
                    onChange={e => setDeadline(e.target.value)}
                  />
                  <p className="text-[10px] text-stone-400 mt-1">After closing, AI shortlisting finalizes.</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">Job Description</label>
                <textarea
                  required rows={4}
                  className="w-full p-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:border-emerald-800 focus:bg-white outline-none"
                  value={description} onChange={e => setDescription(e.target.value)}
                  placeholder="Describe technical domain, scope, and team expectations..."
                />
              </div>

              {/* Required Verified Skills Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider">
                    Required Competencies & Verification Levels
                  </label>
                  <span className="text-[11px] text-stone-500 font-medium">
                    {skillsList.length} skills designated
                  </span>
                </div>

                {/* Skill Chips with Level Badges */}
                {skillsList.length > 0 ? (
                  <div className="flex flex-wrap gap-2 p-3 bg-stone-50 border border-stone-200 rounded-lg">
                    {skillsList.map((skill, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg shadow-2xs"
                      >
                        <span className="text-xs font-bold text-stone-800">{skill.skill_name}</span>
                        <select
                          value={skill.level}
                          onChange={e => handleSkillLevelChange(index, parseInt(e.target.value))}
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer border outline-none ${
                            skill.level === 3 
                              ? 'bg-purple-50 text-purple-800 border-purple-200' 
                              : skill.level === 2 
                              ? 'bg-blue-50 text-blue-800 border-blue-200' 
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          <option value={1}>L1 (Basics)</option>
                          <option value={2}>L2 (Mid / Prod)</option>
                          <option value={3}>L3 (Lead / Arch)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveSkillChip(index)}
                          className="text-stone-400 hover:text-red-600 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-stone-50 border border-dashed border-stone-300 rounded-lg text-center text-xs text-stone-400">
                    No competencies added yet. Upload a JD above or type a skill name below to add.
                  </div>
                )}

                {/* Add Custom Skill Row */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newSkillName}
                    onChange={e => setNewSkillName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkillChip();
                      }
                    }}
                    placeholder="Add custom skill (e.g. Redis, PyTorch, GraphQL)..."
                    className="flex-1 p-2 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:border-emerald-800 focus:bg-white outline-none"
                  />
                  <select
                    value={newSkillLevel}
                    onChange={e => setNewSkillLevel(parseInt(e.target.value))}
                    className="p-2 text-xs bg-stone-50 border border-stone-300 rounded-lg text-stone-700 outline-none"
                  >
                    <option value={1}>Level 1 (Basics)</option>
                    <option value={2}>Level 2 (Mid / Prod)</option>
                    <option value={3}>Level 3 (Lead / Arch)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddSkillChip}
                    className="px-3 py-2 bg-stone-800 text-white text-xs font-semibold rounded-lg hover:bg-stone-900 transition-colors shadow-2xs"
                  >
                    + Add Skill
                  </button>
                </div>
                <p className="text-[10px] text-stone-400">
                  SkillGraph Matching Engine requires applicants to have verified proof of competency at or above these levels (50% match score minimum to qualify).
                </p>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-6 py-2.5 bg-emerald-800 text-white font-semibold text-xs rounded-lg hover:bg-emerald-900 disabled:opacity-50 transition-colors shadow-2xs cursor-pointer"
                >
                  {formLoading ? 'Publishing...' : 'Publish Vacancy Listing'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Job List */}
        {jobs.length === 0 ? (
          <div className="bg-white rounded-xl border border-stone-200 p-12 text-center shadow-2xs">
            <Briefcase className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-stone-700 mb-1">No vacancies published</h3>
            <p className="text-stone-400 text-xs">Publish your first position to match qualified candidates.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map(job => (
              <div key={job.id} className="bg-white rounded-xl border border-stone-200 p-5 shadow-2xs hover:border-emerald-700 transition-all flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <h3 className="text-base font-bold text-stone-900">{job.title}</h3>
                    <div className="flex items-center gap-1.5">
                      {job.is_deadline_passed && (
                        <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border bg-amber-50 text-amber-900 border-amber-200">
                          Registration Closed
                        </span>
                      )}
                      <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${
                        job.status === 'open' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}>
                        {job.status}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-stone-600 mb-3 line-clamp-2 leading-relaxed">{job.description}</p>

                  <div className="flex flex-wrap items-center gap-2 mb-3 text-[11px] text-stone-600 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                    <span className="font-semibold text-stone-900">👥 {job.vacancies || 1} {job.vacancies === 1 ? 'Vacancy' : 'Vacancies'}</span>
                    <span>•</span>
                    <span className="font-medium text-emerald-800">⭐ Shortlist Quota: {job.max_shortlist_count || ((job.vacancies || 1) * 2)}</span>
                    {job.deadline && (
                      <>
                        <span>•</span>
                        <span>📅 Deadline: {job.deadline}</span>
                      </>
                    )}
                  </div>
                  
                  <div className="flex flex-wrap gap-1 mb-4">
                    {job.required_skills?.map((skill: any, i: number) => (
                      <span key={i} className="px-2 py-0.5 bg-stone-100 text-stone-700 border border-stone-200 text-[11px] font-medium rounded flex items-center gap-1">
                        <span>{skill.skill_name}</span>
                        {skill.level && (
                          <span className="text-[9px] font-bold px-1 bg-stone-200 text-stone-800 rounded">
                            L{skill.level}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs">
                  <div className="flex items-center gap-1.5 text-stone-600 font-medium">
                    <Users className="w-3.5 h-3.5 text-stone-400" />
                    <span>{job.job_applications?.[0]?.count || 0} Candidates</span>
                  </div>
                  <Link 
                    href={`/company/jobs/${job.id}/applicants`}
                    className="font-semibold text-emerald-800 hover:text-emerald-950 text-xs"
                  >
                    Candidate Dossiers &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
