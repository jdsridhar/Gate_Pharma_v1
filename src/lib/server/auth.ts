import 'server-only';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { AdminUser, PermissionKey } from '../types';
import { hasPermission } from '../permissions';
import { db } from './db';
import { fail, textField } from './http';
export const COOKIE = 'gate_pharma_session';
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export function passwordHash(password: string): string {
  const salt = randomBytes(32).toString('hex'); return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function passwordValid(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':'); if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex'), actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export function account(id: string): AdminUser | undefined {
  const row = db().prepare('SELECT data FROM accounts WHERE id=?').get(id);
  return row ? JSON.parse(String(row.data)) as AdminUser : undefined;
}
export function saveAccount(user: AdminUser): void {
  db().prepare('UPDATE accounts SET email=?, data=? WHERE id=?').run(user.email.toLowerCase(), JSON.stringify(user), user.id);
}
export function currentUser(request: NextRequest): AdminUser | null {
  const token = request.cookies.get(COOKIE)?.value; if (!token) return null;
  const row = db().prepare('SELECT account_id FROM login_sessions WHERE token_hash=? AND expires>?').get(digest(token), Date.now());
  const user = row ? account(String(row.account_id)) : undefined;
  return user?.status === 'ACTIVE' ? user : null;
}
export function requireUser(request: NextRequest, permission?: PermissionKey): AdminUser {
  const user = currentUser(request); if (!user) return fail(401, 'Please sign in to continue.');
  if (permission && !hasPermission(user.role, permission)) fail(403, 'Your account does not have permission for this action.'); return user;
}
export function createAccount(input: Record<string, unknown>, role: AdminUser['role'] = 'STUDENT'): AdminUser {
  const name = textField(input.name, 'Name', 100), email = textField(input.email, 'Email address').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.');
  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 12 || password.length > 128) fail(400, 'Use a password of 12–128 characters.');
  if (db().prepare('SELECT id FROM accounts WHERE email=?').get(email)) fail(409, 'An account already uses this email address.');
  const user: AdminUser = { id: randomUUID(), name, email, role, status: 'ACTIVE', studentType: 'INDIVIDUAL', institution: typeof input.institution === 'string' ? input.institution.trim().slice(0, 200) : '', createdAt: new Date().toISOString(), lastActive: new Date().toISOString() };
  db().prepare('INSERT INTO accounts(id,email,password,data) VALUES(?,?,?,?)').run(user.id, email, passwordHash(password), JSON.stringify(user)); return user;
}
export function loginCookie(request: NextRequest, user: AdminUser): NextResponse {
  const token = randomBytes(32).toString('hex');
  db().prepare('DELETE FROM login_sessions WHERE expires<?').run(Date.now());
  db().prepare('INSERT INTO login_sessions(token_hash,account_id,expires) VALUES(?,?,?)').run(digest(token), user.id, Date.now() + 7 * 86400000);
  user.lastActive = new Date().toISOString(); saveAccount(user);
  const response = NextResponse.json({ user });
  response.cookies.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: request.nextUrl.protocol === 'https:' || process.env.COOKIE_SECURE === 'true', path: '/', maxAge: 7 * 86400 }); return response;
}
export function logout(request: NextRequest): NextResponse {
  const token = request.cookies.get(COOKIE)?.value; if (token) db().prepare('DELETE FROM login_sessions WHERE token_hash=?').run(digest(token));
  const response = NextResponse.json({ user: null }); response.cookies.set(COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 }); return response;
}
export function rateLimit(key: string, maximum = 10): void {
  const row = db().prepare('SELECT count,reset FROM auth_limits WHERE key=?').get(key);
  if (row && Number(row.reset) > Date.now() && Number(row.count) >= maximum) fail(429, 'Too many attempts. Please try again in 15 minutes.');
  if (!row || Number(row.reset) <= Date.now()) db().prepare('INSERT INTO auth_limits(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=1,reset=excluded.reset').run(key, Date.now() + 900000);
  else db().prepare('UPDATE auth_limits SET count=count+1 WHERE key=?').run(key);
}
