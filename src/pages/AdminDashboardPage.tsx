import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { AppLayout } from '@/src/components/Layout';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PriorityText,
  StatusText,
} from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import { checkAiAvailability, requestTrendSummary } from '@/src/lib/ai';
import { APP_INFO, ROLE_LABELS, STATUS_LABELS } from '@/src/lib/constants';
import {
  assignUserRole,
  createCampusLocation,
  createDepartment,
  fetchAllRoleRequests,
  fetchAllUserRoles,
  fetchAllUsers,
  fetchAuditLogs,
  fetchCampusLocations,
  fetchDepartments,
  fetchOperationalComplaints,
  initializeGenericCategories,
  reviewRoleRequest,
  saveAppConfig,
  saveCategory,
  toggleDepartmentActive,
} from '@/src/lib/data';
import { formatResolutionHours, isComplaintOverdue } from '@/src/lib/domain';
import { db, FIREBASE_META, getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type {
  AuditLog,
  CampusLocation,
  Complaint,
  ComplaintStatus,
  Department,
  RoleRequest,
  UserProfile,
  UserRoleDoc,
  UserRoleName,
} from '@/src/types/domain';

type AdminTab = 'overview' | 'queue' | 'catalog' | 'roles' | 'audit' | 'settings';

export function AdminDashboardPage() {
  const { user, isAdmin, roleReady, categories, appConfig, refreshConfigAndCategories } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<UserRoleDoc[]>([]);
  const [roleRequests, setRoleRequests] = useState<RoleRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Queue filters
  const [queueSearch, setQueueSearch] = useState('');
  const [queueStatus, setQueueStatus] = useState<'all' | ComplaintStatus>('all');
  const [queueCategory, setQueueCategory] = useState('all');

  // Catalog forms
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptDesc, setNewDeptDesc] = useState('');
  const [newLocName, setNewLocName] = useState('');
  const [newLocArea, setNewLocArea] = useState('');
  const [newCatId, setNewCatId] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Settings form
  const [prototypeEnabled, setPrototypeEnabled] = useState(true);
  const [prototypeText, setPrototypeText] = useState<string>(APP_INFO.defaultPrototypeNotice);
  const [slaLow, setSlaLow] = useState('168');
  const [slaNormal, setSlaNormal] = useState('72');
  const [slaHigh, setSlaHigh] = useState('24');
  const [slaCritical, setSlaCritical] = useState('6');
  const [allowedDomains, setAllowedDomains] = useState('');

  // Optional AI trend summary
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [depts, locs, logs, allUsers, allRoles, reqs] = await Promise.all([
        fetchDepartments(),
        fetchCampusLocations(),
        fetchAuditLogs(100),
        fetchAllUsers(),
        fetchAllUserRoles(),
        fetchAllRoleRequests(),
      ]);
      setDepartments(depts);
      setLocations(locs);
      setAuditLogs(logs);
      setUsers(allUsers);
      setRoles(allRoles);
      setRoleRequests(reqs);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Real-time operational complaint feed so admins watch submitted problems and progress live
  useEffect(() => {
    if (!roleReady || !isAdmin || !user) return;
    const liveQuery = query(
      collection(db, 'complaints'),
      where('visibility', '==', 'operational'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const unsub = onSnapshot(
      liveQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint);
        setComplaints(list);
        setLastDoc(snap.docs.length === 100 ? snap.docs[snap.docs.length - 1] : null);
      },
      (err) => {
        setError(getUserFriendlyErrorMessage(err));
      },
    );
    return unsub;
  }, [roleReady, isAdmin, user]);

  useEffect(() => {
    if (!roleReady) return;
    void loadAll();
    void checkAiAvailability().then(setAiAvailable);
  }, [roleReady, loadAll]);

  useEffect(() => {
    if (!appConfig) return;
    setPrototypeEnabled(appConfig.prototypeNoticeEnabled);
    setPrototypeText(appConfig.prototypeNoticeText || APP_INFO.defaultPrototypeNotice);
    if (appConfig.slaHoursLow) setSlaLow(String(appConfig.slaHoursLow));
    if (appConfig.slaHoursNormal) setSlaNormal(String(appConfig.slaHoursNormal));
    if (appConfig.slaHoursHigh) setSlaHigh(String(appConfig.slaHoursHigh));
    if (appConfig.slaHoursCritical) setSlaCritical(String(appConfig.slaHoursCritical));
    setAllowedDomains((appConfig.allowedEmailDomains || []).join(', '));
  }, [appConfig]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const roleMap = useMemo(() => new Map(roles.map((r) => [r.uid, r])), [roles]);

  // Real operational analytics (strictly excludes restricted grievances)
  const metrics = useMemo(() => {
    let open = 0;
    let unassigned = 0;
    let inProgress = 0;
    let resolved = 0;
    let overdue = 0;
    let critical = 0;
    const resolutionDurations: number[] = [];
    const byCat = new Map<string, number>();
    const byMonth = new Map<string, number>();
    const byLoc = new Map<string, number>();
    const byDept = new Map<string, number>();

    const byStatus: Record<ComplaintStatus, number> = {
      submitted: 0,
      under_review: 0,
      assigned: 0,
      in_progress: 0,
      resolved_pending_reporter: 0,
      closed: 0,
      reopened: 0,
      rejected: 0,
    };

    for (const c of complaints) {
      byStatus[c.status] += 1;
      const isClosedOrResolved = c.status === 'closed' || c.status === 'resolved_pending_reporter';
      if (!isClosedOrResolved && c.status !== 'rejected') {
        open += 1;
        if (!c.assignedToUid && !c.assignedDepartmentId) unassigned += 1;
      }
      if (c.status === 'in_progress') inProgress += 1;
      if (isClosedOrResolved) resolved += 1;
      if (isComplaintOverdue(c.status, c.dueAt?.toMillis())) overdue += 1;
      if (c.priority === 'critical' && !isClosedOrResolved && c.status !== 'rejected') critical += 1;

      if (c.resolvedAt && c.createdAt) {
        const hrs = (c.resolvedAt.toMillis() - c.createdAt.toMillis()) / 3_600_000;
        if (hrs >= 0) resolutionDurations.push(hrs);
      }

      const catLabel = categoryMap.get(c.categoryId) || c.categoryId;
      byCat.set(catLabel, (byCat.get(catLabel) ?? 0) + 1);

      const locKey = c.locationText.trim().slice(0, 40) || 'Unspecified';
      byLoc.set(locKey, (byLoc.get(locKey) ?? 0) + 1);

      if (c.assignedDepartmentId) {
        const dName = departments.find((d) => d.id === c.assignedDepartmentId)?.name || c.assignedDepartmentId;
        byDept.set(dName, (byDept.get(dName) ?? 0) + 1);
      }

      if (c.createdAt) {
        const month = format(c.createdAt.toDate(), 'MMM yyyy');
        byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
      }
    }

    const avgResolutionHours =
      resolutionDurations.length > 0
        ? resolutionDurations.reduce((a, b) => a + b, 0) / resolutionDurations.length
        : null;

    return {
      total: complaints.length,
      open,
      unassigned,
      inProgress,
      resolved,
      overdue,
      critical,
      byStatus,
      avgResolutionHours,
      resolvedWithDurationCount: resolutionDurations.length,
      categoryChart: Array.from(byCat.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      monthlyChart: Array.from(byMonth.entries()).map(([month, count]) => ({ month, count })),
      topLocations: Array.from(byLoc.entries())
        .map(([location, count]) => ({ location, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      deptDistribution: Array.from(byDept.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
    };
  }, [complaints, categoryMap, departments]);

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return complaints.filter((c) => {
      if (queueStatus !== 'all' && c.status !== queueStatus) return false;
      if (queueCategory !== 'all' && c.categoryId !== queueCategory) return false;
      if (q) {
        const hay = `${c.ticketId} ${c.title} ${c.locationText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, queueSearch, queueStatus, queueCategory]);

  if (!roleReady) {
    return (
      <AppLayout title="Admin Portal">
        <LoadingSkeleton rows={4} />
      </AppLayout>
    );
  }

  // Honest non-admin bootstrap view (never fakes an admin session)
  if (!isAdmin) {
    return (
      <AppLayout title="Administrator Access Required" subtitle="Protected by Firestore Security Rules">
        <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Administrator access not configured for this account
              </h2>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                For security, public accounts can never elevate themselves to administrator inside
                the browser. An approved administrator document must exist in Firestore.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
            <p className="font-semibold text-slate-900">First-admin bootstrap procedure (Firebase Console)</p>
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>Open Firebase Console for project <code className="font-mono font-semibold">{FIREBASE_META.projectId}</code>.</li>
              <li>Open Firestore Database <code className="font-mono font-semibold">{FIREBASE_META.firestoreDatabaseId}</code>.</li>
              <li>
                Create collection <code className="font-mono">userRoles</code> and add a document
                with ID equal to your Authentication UID:
                <div className="mt-1 p-2 bg-white border border-slate-200 rounded font-mono text-slate-900 select-all break-all">
                  {user?.uid || 'Sign in first to view your UID'}
                </div>
              </li>
              <li>
                Add fields: <code className="font-mono">role: "admin"</code> (string),{' '}
                <code className="font-mono">approved: true</code> (boolean),{' '}
                <code className="font-mono">approvedBy: "console-bootstrap"</code> (string),{' '}
                <code className="font-mono">createdAt</code> (timestamp), and{' '}
                <code className="font-mono">updatedAt</code> (timestamp).
              </li>
              <li>Sign out and sign back in to refresh your role.</li>
            </ol>
          </div>
        </div>
      </AppLayout>
    );
  }

  const handleLoadMore = async () => {
    if (!lastDoc) return;
    setBusy(true);
    try {
      const res = await fetchOperationalComplaints(100, lastDoc);
      setComplaints((prev) => [...prev, ...res.items]);
      setLastDoc(res.lastDoc);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleInitCategories = async () => {
    if (!user) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await initializeGenericCategories(user.uid, 'admin');
      await refreshConfigAndCategories();
      setNotice('Initialized generic categories in Firestore.');
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || newDeptName.trim().length < 2) return;
    setBusy(true);
    setNotice('');
    try {
      await createDepartment(newDeptName, newDeptDesc, user.uid, 'admin');
      setNewDeptName('');
      setNewDeptDesc('');
      setNotice('Department added.');
      await loadAll();
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || newLocName.trim().length < 2) return;
    setBusy(true);
    setNotice('');
    try {
      await createCampusLocation(newLocName, newLocArea, user.uid, 'admin');
      setNewLocName('');
      setNewLocArea('');
      setNotice('Verified campus location added.');
      await loadAll();
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || newCatName.trim().length < 2) return;
    const id = (newCatId.trim() || newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 64);
    setBusy(true);
    setNotice('');
    try {
      await saveCategory(
        id,
        {
          name: newCatName,
          description: newCatDesc,
          active: true,
          sortOrder: categories.length + 1,
        },
        user.uid,
        'admin',
      );
      setNewCatId('');
      setNewCatName('');
      setNewCatDesc('');
      await refreshConfigAndCategories();
      setNotice('Category saved.');
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await saveAppConfig(
        {
          prototypeNoticeEnabled: prototypeEnabled,
          prototypeNoticeText: prototypeText,
          allowedEmailDomains: allowedDomains
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          slaHoursLow: Number(slaLow) || undefined,
          slaHoursNormal: Number(slaNormal) || undefined,
          slaHoursHigh: Number(slaHigh) || undefined,
          slaHoursCritical: Number(slaCritical) || undefined,
        },
        user.uid,
        'admin',
      );
      await refreshConfigAndCategories();
      setNotice('Settings and SLA policy saved.');
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAiSummary = async () => {
    setAiBusy(true);
    setAiSummary('');
    const res = await requestTrendSummary({
      totalOpen: metrics.open,
      totalResolved: metrics.resolved,
      totalOverdue: metrics.overdue,
      totalCritical: metrics.critical,
      categoryBreakdown: metrics.categoryChart,
      topLocations: metrics.topLocations,
    });
    setAiBusy(false);
    if (res.summary) {
      setAiSummary(res.summary);
    } else if (res.error) {
      setError(res.error);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'queue', label: `Operational Queue (${complaints.length})` },
    { id: 'catalog', label: 'Categories & Locations' },
    { id: 'roles', label: `Roles (${roleRequests.filter((r) => r.status === 'pending').length})` },
    { id: 'audit', label: 'Audit Logs' },
    { id: 'settings', label: 'Settings & SLA' },
  ];

  return (
    <AppLayout
      title="Admin Portal"
      subtitle="Live view of submitted operational problems and resolution progress (restricted grievances excluded)"
      actions={
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      {/* Tabs */}
      <div className="mb-6 flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setNotice('');
            }}
            className={`px-3.5 py-2 text-sm font-medium rounded-t-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-white text-blue-900 border border-b-white border-slate-200 -mb-px'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-5">
          <ErrorState message={error} onRetry={() => void loadAll()} />
        </div>
      )}
      {notice && (
        <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : tab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total operational', value: metrics.total },
              { label: 'Open', value: metrics.open },
              { label: 'Unassigned', value: metrics.unassigned },
              { label: 'In progress', value: metrics.inProgress },
              { label: 'Resolved / closed', value: metrics.resolved },
              { label: 'Overdue / critical', value: `${metrics.overdue} / ${metrics.critical}` },
            ].map((m) => (
              <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive Progress Pipeline */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Progress pipeline (click any stage to filter queue)
              </h2>
              <span className="text-xs text-slate-500">Live Firestore sync</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setQueueStatus(st);
                    setTab('queue');
                  }}
                  className="p-3 text-left rounded-lg border border-slate-200 hover:border-blue-900 hover:bg-blue-50/40 transition-colors cursor-pointer"
                >
                  <p className="text-xs text-slate-600 leading-tight min-h-[2rem]">
                    {st === 'resolved_pending_reporter' ? 'Awaiting confirm' : STATUS_LABELS[st]}
                  </p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {metrics.byStatus[st]}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Latest Submitted Problems & Progress */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Latest submitted problems & progress
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any ticket to inspect evidence, assign a department/staff member, or update progress
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQueueStatus('all');
                  setTab('queue');
                }}
                className="text-xs font-semibold text-blue-900 hover:underline whitespace-nowrap cursor-pointer"
              >
                Open full queue
              </button>
            </div>
            {complaints.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 px-6 text-center">
                No operational problems have been submitted yet. New submissions will appear here live.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Ticket</th>
                      <th className="py-3 px-4">Problem & Location</th>
                      <th className="py-3 px-4 hidden md:table-cell">Category</th>
                      <th className="py-3 px-4 hidden lg:table-cell">Submitted</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {complaints.slice(0, 10).map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <Link to={`/complaints/${c.id}`} className="text-blue-900 font-medium hover:underline">
                            {c.ticketId}
                          </Link>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <Link to={`/complaints/${c.id}`} className="font-semibold text-slate-900 block truncate hover:text-blue-900">
                            {c.title}
                          </Link>
                          <span className="text-xs text-slate-500 block truncate">{c.locationText}</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 hidden md:table-cell">
                          {categoryMap.get(c.categoryId) || c.categoryId}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-500 tabular-nums hidden lg:table-cell whitespace-nowrap">
                          {c.createdAt ? format(c.createdAt.toDate(), 'dd MMM, HH:mm') : 'Just now'}
                        </td>
                        <td className="py-3 px-4"><PriorityText priority={c.priority} /></td>
                        <td className="py-3 px-4">
                          <StatusText status={c.status} overdue={isComplaintOverdue(c.status, c.dueAt?.toMillis())} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">
                Operational issues by category
              </h2>
              {metrics.categoryChart.length === 0 ? (
                <p className="text-sm text-slate-500 py-10 text-center">
                  No operational reports recorded yet.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.categoryChart} layout="vertical" margin={{ left: 20, right: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1e3a8a" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <p className="text-xs text-slate-500">Resolution time</p>
                {metrics.avgResolutionHours !== null ? (
                  <>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                      {formatResolutionHours(metrics.avgResolutionHours)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Average across {metrics.resolvedWithDurationCount} resolved operational record(s)
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500 mt-1">
                    No resolved records with timestamps yet.
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-800 mb-2">
                  Top free-text locations
                </p>
                {metrics.topLocations.length === 0 ? (
                  <p className="text-xs text-slate-500">No location data yet.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {metrics.topLocations.slice(0, 5).map((l) => (
                      <li key={l.location} className="flex justify-between gap-2">
                        <span className="text-slate-700 truncate">{l.location}</span>
                        <span className="font-mono tabular-nums text-slate-500">{l.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {departments.length > 0 && metrics.deptDistribution.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-800 mb-2">By department</p>
                  <ul className="space-y-1.5 text-xs">
                    {metrics.deptDistribution.map((d) => (
                      <li key={d.name} className="flex justify-between gap-2">
                        <span className="text-slate-700 truncate">{d.name}</span>
                        <span className="font-mono tabular-nums text-slate-500">{d.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {aiAvailable && metrics.total > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleGenerateAiSummary}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-800" aria-hidden="true" />
                    {aiBusy ? 'Summarizing...' : 'Draft operational summary'}
                  </button>
                  {aiSummary && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                      <span className="font-semibold block mb-1">AI-generated suggestion:</span>
                      {aiSummary}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : tab === 'queue' ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Search ticket ID, title, or location..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={queueCategory}
              onChange={(e) => setQueueCategory(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={queueStatus}
              onChange={(e) => setQueueStatus(e.target.value as 'all' | ComplaintStatus)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">All statuses</option>
              {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>

          {filteredQueue.length === 0 ? (
            <EmptyState
              title="No operational complaints in queue"
              description="Submitted non-sensitive campus reports will appear here for triage and assignment."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Ticket</th>
                      <th className="py-3 px-4">Title / Location</th>
                      <th className="py-3 px-4 hidden md:table-cell">Category</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredQueue.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <Link to={`/complaints/${c.id}`} className="text-blue-900 font-medium hover:underline">
                            {c.ticketId}
                          </Link>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <Link to={`/complaints/${c.id}`} className="font-semibold text-slate-900 block truncate hover:text-blue-900">
                            {c.title}
                          </Link>
                          <span className="text-xs text-slate-500 block truncate">{c.locationText}</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 hidden md:table-cell">
                          {categoryMap.get(c.categoryId) || c.categoryId}
                        </td>
                        <td className="py-3 px-4"><PriorityText priority={c.priority} /></td>
                        <td className="py-3 px-4">
                          <StatusText status={c.status} overdue={isComplaintOverdue(c.status, c.dueAt?.toMillis())} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {lastDoc && (
                <div className="p-4 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLoadMore}
                    className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    Load more reports
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : tab === 'catalog' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Departments */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Departments</h2>
            <p className="text-xs text-slate-500">
              Empty by default — add only verified institutional departments.
            </p>
            <form onSubmit={handleAddDepartment} className="space-y-2.5">
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="Department name"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={newDeptDesc}
                onChange={(e) => setNewDeptDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={busy || newDeptName.trim().length < 2}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add department
              </button>
            </form>
            <ul className="divide-y divide-slate-100 text-sm">
              {departments.map((d) => (
                <li key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{d.name}</p>
                    <p className="text-xs text-slate-500">{d.active ? 'Active' : 'Inactive'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => user && void toggleDepartmentActive(d, user.uid, 'admin').then(loadAll)}
                    className="text-xs text-blue-900 hover:underline shrink-0 cursor-pointer"
                  >
                    {d.active ? 'Disable' : 'Enable'}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Verified Locations */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Verified locations</h2>
            <p className="text-xs text-slate-500">
              Empty by default — add only verified AITS Kadapa buildings or areas.
            </p>
            <form onSubmit={handleAddLocation} className="space-y-2.5">
              <input
                type="text"
                value={newLocName}
                onChange={(e) => setNewLocName(e.target.value)}
                placeholder="Building / block / area name"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={newLocArea}
                onChange={(e) => setNewLocArea(e.target.value)}
                placeholder="Campus zone or floor (optional)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={busy || newLocName.trim().length < 2}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add location
              </button>
            </form>
            <ul className="divide-y divide-slate-100 text-sm">
              {locations.map((l) => (
                <li key={l.id} className="py-2.5">
                  <p className="font-medium text-slate-900">{l.name}</p>
                  {l.area && <p className="text-xs text-slate-500">{l.area}</p>}
                </li>
              ))}
            </ul>
          </section>

          {/* Categories */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Issue categories</h2>
                <p className="text-xs text-slate-500 mt-0.5">Generic operational categories.</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleInitCategories}
                className="text-xs font-medium text-blue-900 hover:underline shrink-0 cursor-pointer"
              >
                Sync generic defaults
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="space-y-2.5">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category display name"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={newCatId}
                onChange={(e) => setNewCatId(e.target.value)}
                placeholder="ID slug (optional, e.g. parking)"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short description"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={busy || newCatName.trim().length < 2}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Save category
              </button>
            </form>
            <ul className="divide-y divide-slate-100 text-xs max-h-60 overflow-y-auto">
              {categories.map((c) => (
                <li key={c.id} className="py-2 flex justify-between gap-2">
                  <span className="font-medium text-slate-900">{c.name}</span>
                  <span className="font-mono text-slate-400">{c.id}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : tab === 'roles' ? (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Pending faculty / staff role requests</h2>
            {roleRequests.filter((r) => r.status === 'pending').length === 0 ? (
              <p className="text-sm text-slate-500">No pending role upgrade requests.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {roleRequests
                  .filter((r) => r.status === 'pending')
                  .map((req) => (
                    <div key={req.uid} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {req.displayName} · {req.email}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Requested: <strong>{ROLE_LABELS[req.requestedRole]}</strong>
                          {req.note && ` · "${req.note}"`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            user &&
                            void reviewRoleRequest({
                              request: req,
                              decision: 'approved',
                              adminUid: user.uid,
                            }).then(loadAll)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            user &&
                            void reviewRoleRequest({
                              request: req,
                              decision: 'rejected',
                              adminUid: user.uid,
                            }).then(loadAll)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Registered users & RBAC roles</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Name / Email</th>
                    <th className="py-3 px-4">Current role</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Update role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => {
                    const r = roleMap.get(u.uid);
                    const currentRole: UserRoleName = r?.approved ? r.role : 'student';
                    return (
                      <tr key={u.uid}>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{u.displayName}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-700">
                          {ROLE_LABELS[currentRole]}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {r?.departmentId
                            ? departments.find((d) => d.id === r.departmentId)?.name || r.departmentId
                            : '—'}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Change role for ${u.displayName}`}
                            value={currentRole}
                            disabled={u.uid === user?.uid || busy}
                            onChange={(e) => {
                              if (!user) return;
                              const next = e.target.value as UserRoleName;
                              void assignUserRole({
                                targetUid: u.uid,
                                role: next,
                                approved: true,
                                departmentId: r?.departmentId ?? null,
                                adminUid: user.uid,
                              }).then(loadAll);
                            }}
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md disabled:opacity-50"
                          >
                            {(Object.keys(ROLE_LABELS) as UserRoleName[]).map((rn) => (
                              <option key={rn} value={rn}>{ROLE_LABELS[rn]}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : tab === 'audit' ? (
        auditLogs.length === 0 ? (
          <EmptyState
            title="No audit events yet"
            description="Privileged administrative actions are logged append-only here."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{log.summary}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Action: {log.action} · Role: {log.actorRole} · Target: {log.targetType}/{log.targetId}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                  {log.createdAt ? format(log.createdAt.toDate(), 'dd MMM yyyy, HH:mm') : '—'}
                </span>
              </div>
            ))}
          </div>
        )
      ) : (
        <form onSubmit={handleSaveSettings} className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">Platform notice & SLA policy</h2>
          <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={prototypeEnabled}
              onChange={(e) => setPrototypeEnabled(e.target.checked)}
              className="mt-1 rounded border-slate-300"
            />
            <span>Display student-developed prototype notice banner across the site</span>
          </label>
          <div>
            <label htmlFor="prototypeText" className="block text-xs font-medium text-slate-700 mb-1">
              Banner notice text
            </label>
            <input
              id="prototypeText"
              type="text"
              maxLength={300}
              value={prototypeText}
              onChange={(e) => setPrototypeText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="allowedDomains" className="block text-xs font-medium text-slate-700 mb-1">
              Allowed email domains (comma-separated, leave blank to allow any verified email)
            </label>
            <input
              id="allowedDomains"
              type="text"
              value={allowedDomains}
              onChange={(e) => setAllowedDomains(e.target.value)}
              placeholder="Optional, e.g. example.edu"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Low SLA (hrs)', val: slaLow, set: setSlaLow },
              { label: 'Normal SLA (hrs)', val: slaNormal, set: setSlaNormal },
              { label: 'High SLA (hrs)', val: slaHigh, set: setSlaHigh },
              { label: 'Critical SLA (hrs)', val: slaCritical, set: setSlaCritical },
            ].map((field) => (
              <div key={field.label}>
                <label className="block text-xs font-medium text-slate-700 mb-1">{field.label}</label>
                <input
                  type="number"
                  min={1}
                  max={2160}
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
            ))}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Save configuration
          </button>
        </form>
      )}
    </AppLayout>
  );
}
