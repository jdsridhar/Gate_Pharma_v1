import { NextRequest } from 'next/server';
import { db } from '@/lib/server/db';
import { createAccount, currentUser, loginCookie, logout, passwordValid, rateLimit } from '@/lib/server/auth';
import { body, fail, respond } from '@/lib/server/http';
import type { AdminUser } from '@/lib/types';
export const runtime = 'nodejs';
export async function GET(request: NextRequest) { return respond(() => ({ user: currentUser(request) })); }
export async function POST(request: NextRequest) {
  return respond(async () => {
    const input = await body(request); if (input.action === 'logout') return logout(request);
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase().slice(0, 200) : ''; rateLimit(`auth:${email}`, 10);
    if (input.action === 'register') return loginCookie(request, createAccount({ ...input, institution: '' }));
    if (input.action !== 'login') fail(400, 'Unknown account action.');
    const row = db().prepare('SELECT password,data FROM accounts WHERE email=?').get(email);
    const user = row ? JSON.parse(String(row.data)) as AdminUser : null;
    if (typeof input.password !== 'string' || input.password.length > 128 || !row || !passwordValid(input.password, String(row.password)) || user?.status !== 'ACTIVE') fail(401, 'Email or password is incorrect, or this account is suspended.');
    return loginCookie(request, user!);
  });
}
