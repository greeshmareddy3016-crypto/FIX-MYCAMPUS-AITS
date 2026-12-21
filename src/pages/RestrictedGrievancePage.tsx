import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FilePlus2, Lock } from 'lucide-react';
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
import { APP_INFO } from '@/src/lib/constants';
import { fetchMyComplaints, fetchRestrictedGrievances } from '@/src/lib/data';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type { Complaint } from '@/src/types/domain';

export function RestrictedGrievancePage() {
  const { user, isGrievanceOfficer } = useAuth();
  const [items, setItems] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      if (isGrievanceOfficer) {
        const list = await fetchRestrictedGrievances();
        setItems(list);
      } else {
        const mine = await fetchMyComplaints(user.uid, 100);
        setItems(mine.items.filter((c) => c.visibility === 'restricted'));
      }
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user, isGrievanceOfficer]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppLayout
      title={isGrievanceOfficer ? 'Restricted Grievance Queue' : 'Confidential Grievances'}
      subtitle="Segregated access — hidden from public boards, ordinary admins, and AI tools"
    >
      <div className="space-y-6">
        <div className="bg-slate-900 text-slate-100 rounded-xl p-6 space-y-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2 text-sm">
              <h2 className="font-semibold text-white">Confidentiality & statutory notice</h2>
              <p className="text-slate-300 leading-relaxed">
                Reports concerning faculty conduct, harassment, discrimination, ragging, or personal
                safety must never appear in public feeds or normal operational dashboards. Only the
                reporter and explicitly authorized grievance officers can access restricted records.
                AI assistance is disabled for all restricted reports.
              </p>
              <p className="text-slate-300 leading-relaxed">
                This student-developed prototype is <strong>not a replacement</strong> for official
                institutional or statutory grievance redressal mechanisms. For formal action, also
                use AITS Kadapa&apos;s official channel:
              </p>
              <a
                href={APP_INFO.officialGrievanceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-white underline underline-offset-2 hover:text-blue-200"
              >
                {APP_INFO.officialGrievanceUrl}
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            {isGrievanceOfficer ? 'Assigned & unassigned confidential cases' : 'Your confidential submissions'}
          </h3>
          <Link
            to="/report-confidential"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            New Confidential Report
          </Link>
        </div>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Lock className="w-5 h-5" aria-hidden="true" />}
            title={isGrievanceOfficer ? 'No restricted grievances in queue' : 'No confidential reports submitted'}
            description="Confidential records are strictly separated from normal campus maintenance lists and analytics."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {items.map((item) => (
              <Link
                key={item.id}
                to={`/complaints/${item.id}`}
                className="block p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span className="font-mono tabular-nums">{item.ticketId}</span>
                      <span>·</span>
                      <span className="text-amber-800 font-medium">Restricted</span>
                      <span>·</span>
                      <span>{item.createdAt ? format(item.createdAt.toDate(), 'dd MMM yyyy') : '—'}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1 truncate">{item.title}</p>
                    <p className="text-xs text-slate-600 truncate">{item.locationText}</p>
                  </div>
                  <div className="flex sm:flex-col items-start sm:items-end gap-2 sm:gap-1 shrink-0">
                    <StatusText status={item.status} />
                    <PriorityText priority={item.priority} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
