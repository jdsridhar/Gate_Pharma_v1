import Link from 'next/link';
import { GraduationCap } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-16 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-600 flex items-center justify-center text-white text-xs">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="font-semibold text-slate-800 text-sm">GatePharma MCQ Prep</span>
            <span className="text-slate-400 text-xs">| Streamlined GPAT, NIPER & GATE Prep</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-500">
            <Link href="/practice" className="hover:text-sky-600">Subjects</Link>
            <Link href="/exam" className="hover:text-sky-600">Mock Tests</Link>
            <Link href="/notebook" className="hover:text-sky-600">Mistakes Notebook</Link>
            <Link href="/admin" className="hover:text-sky-600">Institution Portal</Link>
          </div>
          <p className="text-xs text-slate-400">
            Designed for high-yield pharmacy preparation
          </p>
        </div>
      </div>
    </footer>
  );
}
