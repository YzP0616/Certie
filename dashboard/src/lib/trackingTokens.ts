import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const STUDENT_TRACKING_COOKIE = 'certie_track_student';

export interface StudentTrackingCookiePayload {
  studentProfileId: string;
  enrollmentId: string;
  certificationId: string;
  trackingToken: string;
  exp: number;
}

function getSigningSecret(): string {
  return (
    process.env.CERTIE_AUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'certie-academic-demo-secret-change-in-production'
  );
}

export function generateSecureTrackingToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function signStudentTrackingCookie(
  payload: Omit<StudentTrackingCookiePayload, 'exp'>,
  ttlSeconds = 60 * 60 * 12
): string {
  const fullPayload: StudentTrackingCookiePayload = {
    ...payload,
    exp: Date.now() + ttlSeconds * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyStudentTrackingCookie(
  raw: string | undefined,
  expectedToken?: string
): StudentTrackingCookiePayload | null {
  if (!raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as StudentTrackingCookiePayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (expectedToken && parsed.trackingToken !== expectedToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getStudentTrackingSession(
  expectedToken?: string
): Promise<StudentTrackingCookiePayload | null> {
  const store = await cookies();
  const raw = store.get(STUDENT_TRACKING_COOKIE)?.value;
  return verifyStudentTrackingCookie(raw, expectedToken);
}
