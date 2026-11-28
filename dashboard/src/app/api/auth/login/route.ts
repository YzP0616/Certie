import { NextResponse } from 'next/server';
import { SUPABASE_COOKIE_NAME } from '@/lib/auth';
import { getSupabasePublicClient } from '@/lib/supabaseAdmin';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim() ?? '';
    const password = body.password ?? '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session) {
      return NextResponse.json(
        { error: error?.message || 'Invalid instructor credentials.' },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      email: data.user?.email ?? email,
    });

    res.cookies.set(SUPABASE_COOKIE_NAME, data.session.access_token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: data.session.expires_in ?? 3600,
    });

    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Authentication failed.' },
      { status: 500 }
    );
  }
}
