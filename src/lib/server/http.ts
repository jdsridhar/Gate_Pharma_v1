import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export function fail(status: number, message: string): never { throw new ApiError(status, message); }
export function sameOrigin(request: NextRequest): void {
  // Next normalizes loopback URLs; the Host header preserves the browser's actual origin.
  const expectedOrigin = process.env.APP_ORIGIN || `${request.nextUrl.protocol}//${request.headers.get('host')}`;
  if (request.headers.get('origin') !== expectedOrigin) fail(403, 'This request must come from this application.');
  if (!request.headers.get('content-type')?.includes('application/json')) fail(415, 'Use application/json.');
}
export async function body(request: NextRequest): Promise<Record<string, unknown>> {
  sameOrigin(request);
  const raw = await request.text();
  if (raw.length > 2_000_000) fail(413, 'The request is too large. Split the import into smaller batches.');
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') fail(400, 'A JSON object is required.');
    return parsed;
  } catch { return fail(400, 'Invalid JSON request.'); }
}
export async function respond(operation: () => unknown | Promise<unknown>): Promise<NextResponse> {
  try {
    const value = await operation();
    const response = value instanceof NextResponse ? value : NextResponse.json(value);
    response.headers.set('Cache-Control', 'no-store'); return response;
  } catch (error) {
    if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { 'Cache-Control': 'no-store' } });
    console.error('API operation failed:', error);
    return NextResponse.json({ error: 'The operation could not be saved. Please try again.' }, { status: 500 });
  }
}
export function textField(value: unknown, label: string, max = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(400, `${label} is required (maximum ${max} characters).`);
  return value.trim();
}
