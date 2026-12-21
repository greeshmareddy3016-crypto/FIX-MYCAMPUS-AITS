import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FilePlus2, Lock, MailWarning } from 'lucide-react';
import { format } from 'date-fns';
import { AppLayout } from '@/src/components/Layout';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PriorityText,
  StatusText,
} from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import { fetchMyComplaints } from '@/src/lib/data';
import { isComplaintOverdue } from '@/src/lib/domain';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type { Complaint } from '@/src/types/domain';

export function DashboardPage() {
  const { user, profile, isAdmin, categories, resendVerification } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchMyComplaints(user.uid, 100);
      setComplaints(res.items);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const counts = useMemo(() => {
    let submitted = 0;
    let underReview = 0;
    let inProgress = 0;
    let resolved = 0;
    let reopened = 0;
    let overdue = 0;

    for (const c of complaints) {
      if (c.status === 'submitted') submitted += 1;
      if (c.status === 'under_review' || c.status === 'assigned') underReview += 1;
      if (c.status === 'in_progress') inProgress += 1;
      if (c.status === 'resolved_pending_reporter' || c.status === 'closed') resolved += 1;
      if (c.status === 'reopened') reopened += 1;
      if (isComplaintOverdue(c.status, c.dueAt?.toMillis())) overdue += 1;
    }

    return { submitted, underReview, inProgress, resolved, reopened, overdue };
  }, [complaints]);

  const recent = complaints.slice(0, 6);
  const displayName = profile?.displayName || user?.displayName || 'Campus Member';

  const handleResend = async () => {
    try {
      await resendVerification();
      setVerificationSent(true);
    } catch {
      // handled quietly
    }
  };

  return (
    <AppLayout
      title={`Welcome, ${displayName}`}
      subtitle="Personal overview of reports submitted under your account"
      actions={
        isAdmin ? (
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            Admin Portal
          </Link>
        ) : undefined
      }
    >
      {user && !user.emailVerified && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <MailWarning className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your email address is not yet verified. Verify it to strengthen account security.
            </span>
          </div>
          <button
            type="button"
            onClick={handleResend}
            disabled={verificationSent}
            className="text-xs font-semibold text-amber-900 underline underline-offset-2 whitespace-nowrap cursor-pointer disabled:no-underline disabled:opacity-70"
          >
            {verificationSent ? 'Verification email sent' : 'Resend verification email'}
          </button>
        </div>
      )}

      {/* Real Firestore KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
        {[
          { label: 'Submitted', value: counts.submitted },
          { label: 'Under review', value: counts.underReview },
          { label: 'In progress', value: counts.inProgress },
          { label: 'Resolved / closed', value: counts.resolved },
          { label: 'Reopened', value: counts.reopened },
          { label: 'Overdue', value: counts.overdue },
        ].map((metric) => (
          <div key={metric.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">{metric.label}</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {loading ? '—' : metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Recent reports */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Recent reports</h2>
          {complaints.length > 0 && (
            <Link
              to="/complaints"
              className="text-sm font-medium text-blue-900 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              View all <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : recent.length === 0 ? (
          <EmptyState
            title="No reports submitted yet"
            description="Reports you submit will appear here with real-time status tracking, immutable history, and resolution verification."
            action={
              <Link
                to="/report"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors"
              >
                <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                Report an Issue
              </Link>
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {recent.map((item) => {
              const overdue = isComplaintOverdue(item.status, item.dueAt?.toMillis());
              const createdLabel = item.createdAt
                ? format(item.createdAt.toDate(), 'dd MMM yyyy')
                : 'Just now';
              return (
                <Link
                  key={item.id}
                  to={`/complaints/${item.id}`}
                  className="block p-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">{item.ticketId}</span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryMap.get(item.categoryId) || item.categoryId}</span>
                        {item.visibility === 'restricted' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Confidential
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.locationText} · {createdLabel}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-start sm:items-end gap-2 sm:gap-1 shrink-0">
                      <StatusText status={item.status} overdue={overdue} />
                      <PriorityText priority={item.priority} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </AppLayout>
  );
}
