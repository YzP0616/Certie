import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  LocalMonitoringState,
  Profile,
  StudentAssignmentItem,
} from '@certie/shared';
import {
  createOrResumeMonitoringSession,
  fetchStudentAssignments,
} from '../services/monitoringService';
import {
  EMPTY_MONITORING_STATE,
  getMonitoringState,
  setMonitoringState,
  subscribeMonitoringState,
  updateMonitoringState,
} from '../services/storage';
import { isSupabaseConfigured } from '../services/supabase';
import { ActiveSessionView } from './ActiveSessionView';
import { AssignmentsView } from './AssignmentsView';
import { ReadinessView } from './ReadinessView';
import { StudentLoginView } from './StudentLoginView';

export const PortalApp: React.FC = () => {
  const [state, setState] = useState<LocalMonitoringState>(EMPTY_MONITORING_STATE);
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<StudentAssignmentItem[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [assignmentsError, setAssignmentsError] = useState<string | null>(null);
  const [readinessTarget, setReadinessTarget] = useState<StudentAssignmentItem | null>(
    null
  );

  const loadAssignments = useCallback(async (studentProfileId: string) => {
    if (!isSupabaseConfigured()) return;
    setLoadingAssignments(true);
    setAssignmentsError(null);
    try {
      const list = await fetchStudentAssignments(studentProfileId);
      setAssignments(list);
    } catch (err) {
      setAssignmentsError(
        err instanceof Error ? err.message : 'Unable to load assigned certifications.'
      );
    } finally {
      setLoadingAssignments(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    getMonitoringState()
      .then((stored) => {
        if (!mounted) return;
        setState(stored);
        setLoading(false);
        if (stored.student) {
          void loadAssignments(stored.student.id);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const unsub = subscribeMonitoringState((next) => {
      if (mounted) setState(next);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, [loadAssignments]);

  const handleIdentified = async (student: Profile) => {
    const next = await updateMonitoringState((prev) => ({
      ...prev,
      student,
    }));
    setState(next);
    await loadAssignments(student.id);
  };

  const handleSelectForMonitoring = async (item: StudentAssignmentItem) => {
    if (!state.student) return;
    const existing = item.latestSession;
    if (existing && (existing.status === 'ACTIVE' || existing.status === 'PAUSED')) {
      const resumed = await createOrResumeMonitoringSession(
        item.enrollment.id,
        state.student.id
      );
      const next = await updateMonitoringState((prev) => ({
        ...prev,
        activeSession: resumed.session,
        activeEnrollment: resumed.enrollment,
        activeCertification: resumed.certification,
        events: resumed.events,
        requireFullscreen: resumed.certification.monitoring_policy === 'ASSESSMENT',
      }));
      setState(next);
      return;
    }

    setReadinessTarget(item);
  };

  const handleSignOut = async () => {
    await setMonitoringState({ ...EMPTY_MONITORING_STATE });
    setAssignments([]);
    setReadinessTarget(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Loading Certie Student Portal...</p>
      </div>
    );
  }

  if (!state.student) {
    return <StudentLoginView onIdentified={handleIdentified} />;
  }

  if (state.activeSession && state.activeCertification && state.activeEnrollment) {
    return (
      <ActiveSessionView
        state={state}
        onExitToAssignments={() => {
          void loadAssignments(state.student!.id);
        }}
        onEvidenceUpdated={() => {
          void loadAssignments(state.student!.id);
        }}
      />
    );
  }

  if (readinessTarget) {
    return (
      <ReadinessView
        student={state.student}
        enrollment={readinessTarget.enrollment}
        certification={readinessTarget.certification}
        onBack={() => setReadinessTarget(null)}
        onSessionStarted={async ({ session, enrollment, certification, events }) => {
          const next = await updateMonitoringState((prev) => ({
            ...prev,
            activeSession: session,
            activeEnrollment: enrollment,
            activeCertification: certification,
            events,
            requireFullscreen: certification.monitoring_policy === 'ASSESSMENT',
            pausedAt: null,
            totalPausedMs: 0,
          }));
          setReadinessTarget(null);
          setState(next);
        }}
      />
    );
  }

  return (
    <AssignmentsView
      student={state.student}
      assignments={assignments}
      loading={loadingAssignments}
      error={assignmentsError}
      onRefresh={() => void loadAssignments(state.student!.id)}
      onSelectForMonitoring={handleSelectForMonitoring}
      onEvidenceUpdated={() => void loadAssignments(state.student!.id)}
      onSignOut={handleSignOut}
    />
  );
};
