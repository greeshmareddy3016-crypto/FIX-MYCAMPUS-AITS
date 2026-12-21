import { useCallback, useEffect, useMemo, useState } from 'react';
import { Globe, Search } from 'lucide-react';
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
import { fetchOperationalSummaries } from '@/src/lib/data';
import { STATUS_LABELS } from '@/src/lib/constants';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type { ComplaintStatus, OperationalSummary } from '@/src/types/domain';

export function OperationalIssuesPage() {
  const { categories } = useAuth();
  const [summaries, setSummaries] = useState<OperationalSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchOperationalSummaries(100);
      setSummaries(data);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((s) => {
      if (categoryFilter !== 'all' && s.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.ticketId} ${s.title} ${s.locationText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [summaries, search, categoryFilter, statusFilter]);

  return (
    <AppLayout
      title="Operational Campus Issues"
      subtitle="Anonymized, non-sensitive reports explicitly approved by administrators"
    >
      <div className="mb-6 bg-white border border-slate-200 rounded-xl p-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
        This board excludes reporter names, emails, private descriptions, attachments, and all
        confidential grievances. It displays only anonymized maintenance summaries released by an
        administrator.
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ticket, summary title, or location..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
            aria-label="Search operational issues"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ComplaintStatus)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Globe className="w-5 h-5" aria-hidden="true" />}
          title="No approved operational summaries yet"
          description="Non-sensitive issues appear here only after an administrator explicitly approves an anonymized summary for campus visibility."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filtered.map((item) => (
            <div key={item.complaintId} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{item.ticketId}</span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryMap.get(item.categoryId) || item.categoryId}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {item.createdAt ? format(item.createdAt.toDate(), 'dd MMM yyyy') : '—'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">{item.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{item.locationText}</p>
              </div>
              <div className="flex sm:flex-col items-start sm:items-end gap-2 sm:gap-1 shrink-0">
                <StatusText status={item.status} />
                <PriorityText priority={item.priority} />
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
