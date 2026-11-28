import { NextResponse } from 'next/server';
import {
  DEMO_COOKIE_NAME,
  getConfiguredDemoPin,
  isDemoPinEnabled,
  signDemoToken,
} from '@/lib/auth';

export async function POST(request: Request) {
  if (!isDemoPinEnabled()) {
    return NextResponse.json(
      { error: 'Demo PIN mode is disabled in this environment.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { pin?: string };
    const submittedPin = (body.pin ?? '').trim();

    if (!submittedPin || submittedPin !== getConfiguredDemoPin()) {
      return NextResponse.json(
        { error: 'Invalid demonstration PIN.' },
        { status: 401 }
      );
    }

    const token = signDemoToken();
    const res = NextResponse.json({ ok: true, mode: 'demo_pin' });

    res.cookies.set(DEMO_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 12 * 60 * 60,
    });

    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
