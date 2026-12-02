'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useApp } from '@/components/AppProvider';
import { api } from '@/lib/client-api';
export default function LoginPage() {
  const { refresh } = useApp(), router = useRouter();
  const [register, setRegister] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError('');
    try { await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: register ? 'register' : 'login', name: data.get('name'), email: data.get('email'), password: data.get('password') }) }); await refresh(); router.push('/'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <div className="page max-w-lg"><div className="card"><h1 className="text-2xl font-extrabold">{register ? 'Create a student account' : 'Welcome back'}</h1><p className="mt-2 text-sm text-slate-600">Save your progress across devices and access your institution’s assignments.</p><form onSubmit={e => void submit(e)} className="mt-6 space-y-4">
    {register && <div><label htmlFor="name" className="field-label">Your name</label><input id="name" name="name" className="input" autoComplete="name" maxLength={100} required /></div>}
    <div><label htmlFor="email" className="field-label">Email address</label><input id="email" name="email" className="input" type="email" autoComplete="email" required /></div>
    <div><label htmlFor="password" className="field-label">Password</label><input id="password" name="password" className="input" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 12 : undefined} maxLength={128} required />{register && <p className="text-xs text-slate-500 mt-1">Use 12–128 characters.</p>}</div>
    {error && <p role="alert" className="error">{error}</p>}<button disabled={busy} className="btn-primary w-full">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
  </form><button className="text-sm text-sky-700 underline mt-4" onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Already have an account? Sign in' : 'New here? Create an account'}</button><p className="mt-6 text-sm"><Link className="underline" href="/practice">Continue as a guest</Link></p></div></div>;
}
