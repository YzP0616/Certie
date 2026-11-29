import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getSupabaseAdminClient, getSupabasePublicClient, isDashboardSupabaseConfigured } from './supabaseAdmin';

export const SUPABASE_COOKIE_NAME = 'certie_sb_token';
export const DEMO_COOKIE_NAME = 'certie_demo_session';

export interface InstructorSession {
  authenticated: boolean;
  mode: 'supabase' | 'demo_pin';
  email?: string;
  instructorProfileId: string | null;
  label: string;
}

function getAuthSecret(): string {
  return (
    process.env.CERTIE_AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'certie-academic-demo-secret-change-in-production'
  );
}

export function isDemoPinEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_DEMO_PIN !== 'false';
}

export function getConfiguredDemoPin(): string {
  return process.env.CERTIE_DEMO_PIN || '2026';
}

export function signDemoToken(issuedAtMs: number = Date.now()): string {
  const payload = `demo_instructor:${issuedAtMs}`;
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payload)
    .digest('hex');
  return `${payload}:${sig}`;
}

export function verifyDemoToken(token: string | undefined): boolean {
  if (!token || !isDemoPinEnabled()) return false;
  const parts = token.split(':');
  if (parts.length !== 3) return false;
  const [role, tsStr, sig] = parts;
  if (role !== 'demo_instructor') return false;

  const ts = Number(tsStr);
  if (!Number.isFinite(ts)) return false;
  if (Date.now() - ts > 12 * 60 * 60 * 1000) return false;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(`${role}:${tsStr}`)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}

async function resolveOrCreateInstructorProfile(
  authUserId: string,
  email?: string
): Promise<string | null> {
  if (!isDashboardSupabaseConfigured()) return null;
  const admin = getSupabaseAdminClient();
  const { data: existing } = await admin
    .from('profiles')
    .select('id, role')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (existing) {
    return existing.role === 'INSTRUCTOR' ? existing.id : null;
  }

  const { data: created } = await admin
    .from('profiles')
    .insert({
      auth_user_id: authUserId,
      role: 'INSTRUCTOR',
      full_name: email ? email.split('@')[0] : 'Instructor',
      email: email ?? null,
    })
    .select('id')
    .single();

  return created?.id ?? null;
}

export async function getInstructorSession(): Promise<InstructorSession | null> {
  const cookieStore = await cookies();
  const sbToken = cookieStore.get(SUPABASE_COOKIE_NAME)?.value;

  if (sbToken) {
    try {
      const supabase = getSupabasePublicClient();
      const { data, error } = await supabase.auth.getUser(sbToken);
      if (!error && data.user) {
        const profileId = await resolveOrCreateInstructorProfile(
          data.user.id,
          data.user.email
        );
        return {
          authenticated: true,
          mode: 'supabase',
          email: data.user.email ?? 'Instructor',
          instructorProfileId: profileId,
          label: data.user.email ?? 'Supabase Instructor',
        };
      }
    } catch {
      // Fall through to demo PIN check
    }
  }

  const demoToken = cookieStore.get(DEMO_COOKIE_NAME)?.value;
  if (verifyDemoToken(demoToken)) {
    return {
      authenticated: true,
      mode: 'demo_pin',
      instructorProfileId: null,
      label: 'Demo Instructor (PIN Mode)',
    };
  }

  return null;
}
