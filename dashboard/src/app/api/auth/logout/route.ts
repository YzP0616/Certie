import { NextResponse } from 'next/server';
import { DEMO_COOKIE_NAME, SUPABASE_COOKIE_NAME } from '@/lib/auth';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SUPABASE_COOKIE_NAME);
  res.cookies.delete(DEMO_COOKIE_NAME);
  return res;
}
