'use client';

import Link from 'next/link';
import { 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  ShieldCheck, 
  ChevronRight,
} from 'lucide-react';
import { SUBJECTS } from '@/data/subjects';

export default function MockExamsPortal() {
  const mockPresets = [
    {
      id: 'gpat-mini-1',
      title: 'GPAT Quick Speed Mock',
      subtitle: 'Fast-paced mixed simulation across all 12 core pharmacy subjects',
      questions: 25,
      durationMinutes: 30,
      marks: 100,
      badge: 'Most Popular',
      color: 'border-sky-200 hover:border-sky-400',
      tagColor: 'bg-sky-100 text-sky-800',
      href: '/practice/session?subject=all&mode=exam&limit=25&duration=30',
    },
    {
      id: 'gpat-standard-full',
      title: 'GPAT Extended Practice Mock',
      subtitle: '50-question practice across Pharmaceutics, Pharmacology, Chemistry, Analysis and Natural Products',
      questions: 50,
      durationMinutes: 75,
      marks: 200,
      badge: 'Full Exam Prep',
      color: 'border-indigo-200 hover:border-indigo-400',
      tagColor: 'bg-indigo-100 text-indigo-800',
      href: '/practice/session?subject=all&mode=exam&limit=50&duration=75',
    },
    {
      id: 'niper-speed-test',
      title: 'NIPER JEE Express Mock',
      subtitle: 'High difficulty clinical, stereochemistry, and advanced bio-analysis questions',
      questions: 30,
      durationMinutes: 40,
      marks: 120,
      badge: 'Advanced',
      color: 'border-purple-200 hover:border-purple-400',
      tagColor: 'bg-purple-100 text-purple-800',
      href: '/practice/session?subject=all&mode=exam&limit=30&difficulty=hard&duration=40',
    },
    {
      id: 'pharma-core-triad',
      title: 'Core Triad Drill (Pharma + Ceutics + Chem)',
      subtitle: 'Mixed practice in Pharmacology, Pharmaceutics and Medicinal Chemistry',
      questions: 20,
      durationMinutes: 25,
      marks: 80,
      badge: 'High Yield',
      color: 'border-emerald-200 hover:border-emerald-400',
      tagColor: 'bg-emerald-100 text-emerald-800',
      href: '/practice/session?subject=pharmacology,pharmaceutics,medicinal-chemistry&mode=exam&limit=20&duration=25',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Page Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            GPAT & NIPER Mock Exam Portal
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Practice with a countdown timer, negative marking, and detailed explanations.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Practice Marking: +4 for Correct, -1 for Incorrect</span>
        </div>
      </div>

      {/* Exam Instructions Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-3">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-sky-600" />
          <span>General Examination Instructions</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span><strong>Marking Scheme:</strong> 4 marks are awarded for every correct answer; 1 mark is deducted for each wrong answer.</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span><strong>Question Navigation:</strong> Use the palette to mark questions for review, skip questions, or jump between questions.</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span><strong>Instant Scorecard:</strong> Upon submitting, receive your score, subject results, and full explanations.</span>
          </div>
        </div>
      </div>

      {/* Mock Tests Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {mockPresets.map((mock) => (
          <div
            key={mock.id}
            className={`bg-white rounded-2xl border p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between ${mock.color}`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${mock.tagColor}`}>
                  {mock.badge}
                </span>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{mock.durationMinutes} Minutes</span>
                </div>
              </div>

              <h3 className="text-lg font-bold text-slate-900">{mock.title}</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{mock.subtitle}</p>

              <div className="mt-5 grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-3 text-center">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Questions</span>
                  <span className="text-sm font-bold text-slate-800">{mock.questions}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Duration</span>
                  <span className="text-sm font-bold text-slate-800">{mock.durationMinutes}m</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Total Marks</span>
                  <span className="text-sm font-bold text-slate-800">{mock.marks}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">GPAT/NIPER Syllabus</span>
              <Link
                href={mock.href}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-transform active:scale-95"
              >
                <span>Start Mock Test</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Subject-Specific Timed Tests */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Subject-Specific Speed Tests (20 Qs each)</h3>
          <p className="text-xs text-slate-500">Test your mastery of individual pharmacy subjects under timed exam pressure.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {SUBJECTS.slice(0, 6).map((sub) => (
            <Link
              key={sub.id}
              href={`/practice/session?subject=${sub.id}&mode=exam&limit=20`}
              className="bg-white p-4 rounded-xl border border-slate-200/80 hover:border-sky-300 hover:shadow-xs transition-all text-center group"
            >
              <span className="text-xs font-bold text-slate-800 group-hover:text-sky-600 transition-colors block truncate">
                {sub.name}
              </span>
              <span className="text-[11px] text-sky-600 font-semibold mt-2 inline-block">
                Start 20 Qs →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
