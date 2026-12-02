'use client';

import { useState } from 'react';
import Link from 'next/link';
import { 
  BookOpen, 
  Sparkles, 
  Filter, 
  Zap, 
  Pill,
  Boxes,
  FlaskConical,
  Leaf,
  Activity,
  TrendingUp,
  HeartPulse,
  Bug,
  Dna,
  UserCheck,
  AlertTriangle,
  Scale
} from 'lucide-react';
import { SUBJECTS } from '@/data/subjects';

const iconMap: Record<string, typeof Pill> = {
  Pill,
  Boxes,
  FlaskConical,
  Leaf,
  Activity,
  TrendingUp,
  HeartPulse,
  Bug,
  Dna,
  UserCheck,
  AlertTriangle,
  Scale
};

export default function PracticeHubPage() {
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [selectedMode, setSelectedMode] = useState<'practice' | 'exam'>('practice');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Subject-Wise Pharmacy Practice
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Select a subject to master concepts topic by topic, or configure your custom drill below.
          </p>
        </div>

        {/* Global Quick Practice Launcher */}
        <Link
          href={`/practice/session?subject=all&mode=${selectedMode}&limit=${selectedCount}&difficulty=${selectedDifficulty}`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm shadow-xs transition-all active:scale-95"
        >
          <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
          <span>Start All-Subject Mixed Drill ({selectedCount} Qs)</span>
        </Link>
      </div>

      {/* Practice Configuration Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-2 text-slate-700 font-semibold text-sm">
          <Filter className="w-4 h-4 text-sky-600" />
          <span>Quick Settings:</span>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          {/* Mode Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Mode:</span>
            <div className="inline-flex bg-slate-100 p-1 rounded-lg">
              <button
                onClick={() => setSelectedMode('practice')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  selectedMode === 'practice'
                    ? 'bg-white text-sky-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Instant Learn (Feedback after each)
              </button>
              <button
                onClick={() => setSelectedMode('exam')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  selectedMode === 'exam'
                    ? 'bg-white text-sky-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Timed Test (Score at end)
              </button>
            </div>
          </div>

          {/* Question Count */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Questions:</span>
            <div className="inline-flex bg-slate-100 p-1 rounded-lg">
              {[10, 20, 30].map((num) => (
                <button
                  key={num}
                  onClick={() => setSelectedCount(num)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    selectedCount === num
                      ? 'bg-white text-sky-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Difficulty:</span>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="bg-slate-100 border-none rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy (Fundamentals)</option>
              <option value="medium">Medium (GPAT Level)</option>
              <option value="hard">Hard (NIPER / Multi-concept)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Grid of 12 Pharmacy Subjects */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {SUBJECTS.map((sub) => {
          const IconComponent = iconMap[sub.iconName] || BookOpen;
          return (
            <div
              key={sub.id}
              className="group bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs hover:shadow-md hover:border-sky-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${sub.color} flex items-center justify-center text-white shadow-2xs group-hover:scale-105 transition-transform`}>
                    <IconComponent className="w-6 h-6" />
                  </div>
                </div>

                <h3 className="font-bold text-lg text-slate-900 group-hover:text-sky-600 transition-colors">
                  {sub.name}
                </h3>
                <p className="mt-2 text-sm text-slate-600 line-clamp-3 leading-relaxed">
                  {sub.description}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href={`/practice/session?subject=${sub.id}&mode=${selectedMode}&limit=${selectedCount}&difficulty=${selectedDifficulty}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-semibold text-xs transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Start Practice ({selectedCount} Qs)</span>
                </Link>

                <Link
                  href={`/practice/session?subject=${sub.id}&mode=exam&limit=25`}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
                >
                  Timed Test
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
