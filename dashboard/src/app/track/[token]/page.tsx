import Link from 'next/link';
import { AlertOctagon, ArrowLeft } from 'lucide-react';
import { BRAND_TAGLINE, type Enrollment, type Profile } from '@certie/shared';
import { CertieLogo } from '@/components/CertieLogo';
import { TrackingLandingClient } from '@/components/TrackingLandingClient';
import { fetchTrackingAssignmentByToken } from '@/lib/queries';
import { getSupabaseAdminClient } from '@/lib/supabaseAdmin';
import { getStudentTrackingSession } from '@/lib/trackingTokens';

export const dynamic = 'force-dynamic';

export default async function TrackingLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { configured, assignment, reason } = await fetchTrackingAssignmentByToken(token);

  if (!configured || !assignment) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-slate-900 text-white border-b border-slate-800">
          <div className="max-w-4xl mx-auto px-6 py-4">
            <CertieLogo size={36} subtitle={BRAND_TAGLINE} lightText />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <AlertOctagon className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Tracking Link Unavailable
            </h1>
            <p className="text-sm text-slate-600">
              {reason || 'This certification tracking link could not be verified.'}
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Go to Certie Home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  let initialStudent: Profile | null = null;
  let initialEnrollment: Enrollment | null = null;

  const existingCookie = await getStudentTrackingSession(token);
  if (existingCookie && existingCookie.certificationId === assignment.certificationId) {
    const supabase = getSupabaseAdminClient();
    const [stRes, enrRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .eq('id', existingCookie.studentProfileId)
        .maybeSingle(),
      supabase
        .from('enrollments')
        .select('*')
        .eq('id', existingCookie.enrollmentId)
        .maybeSingle(),
    ]);
    initialStudent = (stRes.data as Profile | null) ?? null;
    initialEnrollment = (enrRes.data as Enrollment | null) ?? null;
  }

  return (
    <TrackingLandingClient
      token={token}
      assignment={assignment}
      initialStudent={initialStudent}
      initialEnrollment={initialEnrollment}
    />
  );
}
