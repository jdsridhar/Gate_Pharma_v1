'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { GraduationCap, Menu, X } from 'lucide-react';
import { useApp } from './AppProvider';
import { getRoleDefinition, hasPermission } from '@/lib/permissions';
export default function Navbar() {
  const { user, stats, logout } = useApp(), pathname = usePathname();
  const [open, setOpen] = useState(false), [error, setError] = useState('');
  const links = [{ href: '/', label: 'Dashboard' }, { href: '/practice', label: 'Subjects' }, { href: '/exam', label: 'Mock Exams' }, { href: '/notebook', label: 'Notebook' }, { href: '/analytics', label: 'Analytics' }];
  if (user && hasPermission(user.role, 'users:read')) links.push({ href: '/admin', label: 'Administration' });
  return <header className="no-print sticky top-0 z-40 border-b bg-white/95 backdrop-blur"><div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
    <Link href="/" className="flex items-center gap-2 font-extrabold text-xl"><GraduationCap className="bg-indigo-600 text-white rounded-xl p-2 w-10 h-10" />GatePharma</Link>
    <button className="lg:hidden p-2" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    <nav id="main-navigation" aria-label="Main navigation" className={`${open ? 'flex' : 'hidden'} lg:flex w-full lg:w-auto flex-wrap gap-1`}>{links.map(link => <Link key={link.href} href={link.href} aria-current={pathname === link.href ? 'page' : undefined} className={`px-3 py-2 rounded-lg text-sm font-semibold ${pathname === link.href ? 'text-sky-700 bg-sky-50' : 'text-slate-600 hover:bg-slate-50'}`} onClick={() => setOpen(false)}>{link.label}</Link>)}</nav>
    <div className="hidden lg:flex items-center gap-3 text-xs"><span>{stats.currentStreakDays} day streak</span>{user ? <><span className="rounded-lg bg-indigo-50 text-indigo-800 p-2">{getRoleDefinition(user.role).label}</span><button className="underline" onClick={() => { void logout().catch(e => setError((e as Error).message)); }}>Sign out</button></> : <Link className="btn-primary" href="/login">Sign in</Link>}</div>
    {open && <div className="lg:hidden flex w-full gap-3 text-sm items-center">{user ? <><span>{user.name} · {getRoleDefinition(user.role).label}</span><button className="underline" onClick={() => { void logout().then(() => setOpen(false)).catch(e => setError((e as Error).message)); }}>Sign out</button></> : <Link className="btn-primary" href="/login" onClick={() => setOpen(false)}>Sign in</Link>}</div>}
    {error && <p className="error w-full" role="alert">{error}</p>}
  </div></header>;
}
