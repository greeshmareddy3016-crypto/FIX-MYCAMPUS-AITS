import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { AppLayout } from '@/src/components/Layout';
import { FieldError, StatusText } from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import {
  checkAiAvailability,
  requestCategorySuggestion,
  requestDescriptionRewrite,
} from '@/src/lib/ai';
import {
  APP_INFO,
  MAX_ATTACHMENTS_PER_COMPLAINT,
  PRIORITY_LABELS,
  ROLE_LABELS,
} from '@/src/lib/constants';
import {
  createComplaintReport,
  fetchCampusLocations,
  fetchOperationalSummaries,
} from '@/src/lib/data';
import { analyzeSafetySignals, findSimilarComplaints } from '@/src/lib/domain';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import { complaintSubmissionSchema, validateAttachmentSelection } from '@/src/lib/validation';
import type {
  CampusLocation,
  ComplaintPriority,
  ComplaintVisibility,
  OperationalSummary,
} from '@/src/types/domain';

export function ReportIssuePage({
  defaultVisibility = 'operational',
}: {
  defaultVisibility?: ComplaintVisibility;
}) {
  const { user, effectiveRole, categories } = useAuth();
  const navigate = useNavigate();

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories],
  );

  const [categoryId, setCategoryId] = useState(activeCategories[0]?.id || 'infrastructure');
  const [locationId, setLocationId] = useState<string>('');
  const [locationText, setLocationText] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('normal');
  const [visibility, setVisibility] = useState<ComplaintVisibility>(defaultVisibility);
  const [files, setFiles] = useState<File[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{ id: string; ticketId: string } | null>(null);

  const [verifiedLocations, setVerifiedLocations] = useState<CampusLocation[]>([]);
  const [operationalPool, setOperationalPool] = useState<OperationalSummary[]>([]);

  // Optional server-side AI assistance (never enabled for restricted grievances)
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiCategoryHint, setAiCategoryHint] = useState<{
    categoryId: string;
    suggestedPriority: ComplaintPriority;
    rationale: string;
  } | null>(null);
  const [aiRewriteHint, setAiRewriteHint] = useState<{
    suggestedTitle: string;
    suggestedDescription: string;
  } | null>(null);

  useEffect(() => {
    setVisibility(defaultVisibility);
  }, [defaultVisibility]);

  useEffect(() => {
    let active = true;
    void fetchCampusLocations().then((locs) => {
      if (active) setVerifiedLocations(locs.filter((l) => l.active));
    });
    void fetchOperationalSummaries(100)
      .then((sums) => {
        if (active) setOperationalPool(sums);
      })
      .catch(() => {
        // Non-blocking for reporting
      });
    void checkAiAvailability().then((ok) => {
      if (active) setAiAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const safetyAnalysis = useMemo(
    () => analyzeSafetySignals(title, description),
    [title, description],
  );

  const duplicateCandidates = useMemo(() => {
    if (visibility === 'restricted') return [];
    if (title.trim().length < 5 && locationText.trim().length < 3) return [];
    return findSimilarComplaints(
      { categoryId, locationText, title, description },
      operationalPool.map((o) => ({
        id: o.complaintId,
        complaintId: o.complaintId,
        ticketId: o.ticketId,
        categoryId: o.categoryId,
        locationText: o.locationText,
        title: o.title,
        status: o.status,
      })),
    );
  }, [visibility, categoryId, locationText, title, description, operationalPool]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;
    const validationErr = validateAttachmentSelection(files.length, selected);
    if (validationErr) {
      setFieldErrors((prev) => ({ ...prev, files: validationErr }));
      return;
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.files;
      return next;
    });
    setFiles((prev) => [...prev, ...selected]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleVerifiedLocationChange = (id: string) => {
    setLocationId(id);
    const match = verifiedLocations.find((l) => l.id === id);
    if (match) {
      setLocationText(match.area ? `${match.name} (${match.area})` : match.name);
    }
  };

  const handleAiSuggestCategory = async () => {
    setAiError('');
    setAiCategoryHint(null);
    if (title.trim().length < 3 || description.trim().length < 5) {
      setAiError('Enter a short title and description first so the suggestion has context.');
      return;
    }
    setAiLoading(true);
    const res = await requestCategorySuggestion({
      title,
      description,
      visibility,
      categories: activeCategories.map((c) => ({ id: c.id, name: c.name })),
    });
    setAiLoading(false);
    if (res.error) {
      setAiError(res.error);
      return;
    }
    if (res.suggestion) {
      setAiCategoryHint(res.suggestion);
    }
  };

  const handleAiRewrite = async (language: 'concise' | 'telugu_to_english') => {
    setAiError('');
    setAiRewriteHint(null);
    if (title.trim().length < 3 || description.trim().length < 10) {
      setAiError('Write at least a short title and description before requesting a rewrite.');
      return;
    }
    setAiLoading(true);
    const res = await requestDescriptionRewrite({
      title,
      description,
      visibility,
      language,
    });
    setAiLoading(false);
    if (res.error) {
      setAiError(res.error);
      return;
    }
    if (res.suggestion) {
      setAiRewriteHint(res.suggestion);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError('');
    setFieldErrors({});

    const parsed = complaintSubmissionSchema.safeParse({
      categoryId,
      title,
      description,
      locationText,
      locationId: locationId || null,
      priority,
      visibility,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createComplaintReport({
        uid: user.uid,
        reporterRole: effectiveRole,
        categoryId: parsed.data.categoryId,
        title: parsed.data.title,
        description: parsed.data.description,
        locationText: parsed.data.locationText,
        locationId: parsed.data.locationId,
        priority: parsed.data.priority,
        visibility: parsed.data.visibility,
        files,
      });
      setSuccessInfo(created);
    } catch (err) {
      setFormError(getUserFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (successInfo) {
    return (
      <AppLayout title="Report Submitted" subtitle="Your report has been persisted to Firestore">
        <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Report recorded</h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Your {visibility === 'restricted' ? 'confidential grievance' : 'campus issue report'} has
            been saved with an initial timeline entry.
          </p>
          <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500">Ticket identifier</p>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5 select-all">
              {successInfo.ticketId}
            </p>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/complaints/${successInfo.id}`)}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors cursor-pointer"
            >
              View Ticket & Timeline
            </button>
            <Link
              to="/complaints"
              className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Go to My Complaints
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout
      title={visibility === 'restricted' ? 'Submit Confidential Grievance' : 'Report a Campus Issue'}
      subtitle={`Submitting as ${ROLE_LABELS[effectiveRole]} · All fields validated before storage`}
    >
      <div className="max-w-3xl space-y-6">
        {/* Emergency Disclaimer */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-950 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Not an emergency response service</p>
            <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
              For immediate danger such as fire, electric shock hazards, serious injury, or
              structural collapse, contact campus security or emergency services directly right away.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6" noValidate>
          {formError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800" role="alert">
              {formError}
            </div>
          )}

          {/* Visibility toggle */}
          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">Report visibility</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setVisibility('operational')}
                className={`p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                  visibility === 'operational'
                    ? 'border-blue-900 bg-blue-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">Operational campus issue</p>
                <p className="text-xs text-slate-600 mt-1">
                  Maintenance, electrical, labs, classrooms, water, Wi-Fi, or facilities.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setVisibility('restricted')}
                className={`p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                  visibility === 'restricted'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <p className={`text-sm font-semibold flex items-center gap-1.5 ${visibility === 'restricted' ? 'text-white' : 'text-slate-900'}`}>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Confidential / restricted grievance
                </p>
                <p className={`text-xs mt-1 ${visibility === 'restricted' ? 'text-slate-300' : 'text-slate-600'}`}>
                  Hidden from normal admins, public boards, analytics, and AI tools.
                </p>
              </button>
            </div>
            {visibility === 'restricted' && (
              <div className="mt-3 p-3.5 rounded-lg bg-slate-900 text-slate-200 text-xs leading-relaxed">
                Confidential reports are accessible only to you and explicitly authorized grievance
                officers. This student-developed prototype does not replace statutory institutional
                redressal. You may also report directly through the{' '}
                <a
                  href={APP_INFO.officialGrievanceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white underline underline-offset-2 inline-flex items-center gap-1"
                >
                  official AITS grievance portal <ExternalLink className="w-3 h-3" />
                </a>
                .
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="categoryId" className="block text-sm font-medium text-slate-800 mb-1">
                Category
              </label>
              <select
                id="categoryId"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors.categoryId} />
            </div>

            <div>
              <label htmlFor="priority" className="block text-sm font-medium text-slate-800 mb-1">
                Suggested urgency
              </label>
              <select
                id="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {(['low', 'normal', 'high', 'critical'] as ComplaintPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Final priority is reviewed by an authorized administrator.
              </p>
            </div>
          </div>

          {/* Location */}
          <div className="space-y-3">
            {verifiedLocations.length > 0 && (
              <div>
                <label htmlFor="verifiedLocation" className="block text-sm font-medium text-slate-800 mb-1">
                  Verified campus location (optional)
                </label>
                <select
                  id="verifiedLocation"
                  value={locationId}
                  onChange={(e) => handleVerifiedLocationChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Enter location manually below</option>
                  {verifiedLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.area ? `${loc.name} — ${loc.area}` : loc.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="locationText" className="block text-sm font-medium text-slate-800 mb-1">
                Location details (building, area, floor, or room)
              </label>
              <input
                id="locationText"
                type="text"
                maxLength={200}
                value={locationText}
                onChange={(e) => {
                  setLocationText(e.target.value);
                  if (locationId) setLocationId('');
                }}
                placeholder="Describe the exact building/block, floor, room, or outdoor area"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              />
              <FieldError message={fieldErrors.locationText} />
            </div>
          </div>

          {/* Title */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="title" className="block text-sm font-medium text-slate-800">
                Short title
              </label>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {title.length}/140
              </span>
            </div>
            <input
              id="title"
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Concise summary of the issue"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
            />
            <FieldError message={fieldErrors.title} />
          </div>

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="description" className="block text-sm font-medium text-slate-800">
                Description
              </label>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {description.length}/4000
              </span>
            </div>
            <textarea
              id="description"
              rows={5}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, when you noticed it, and any helpful details for locating or resolving it."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg resize-y"
            />
            <FieldError message={fieldErrors.description} />
          </div>

          {/* Deterministic Safety Signal Alert */}
          {safetyAnalysis.flagged && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                Potential safety hazard detected
              </p>
              <p className="text-xs mt-1 leading-relaxed">
                Your description mentions:{' '}
                <span className="font-medium">{safetyAnalysis.matchedKeywords.join(', ')}</span>.
                Consider contacting campus security immediately.
              </p>
              {priority !== 'critical' && (
                <button
                  type="button"
                  onClick={() => setPriority('critical')}
                  className="mt-2 text-xs font-semibold text-red-900 underline underline-offset-2 cursor-pointer"
                >
                  Set suggested urgency to Critical
                </button>
              )}
            </div>
          )}

          {/* Optional AI Assistant (operational only) */}
          {visibility === 'operational' && aiAvailable && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-800" aria-hidden="true" />
                  Optional AI drafting suggestions
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleAiSuggestCategory}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                  >
                    Suggest category
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => handleAiRewrite('concise')}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                  >
                    Polish wording
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => handleAiRewrite('telugu_to_english')}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                  >
                    Translate to English
                  </button>
                </div>
              </div>
              {aiLoading && (
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating suggestion...
                </p>
              )}
              {aiError && <p className="text-xs text-red-700">{aiError}</p>}
              {aiCategoryHint && (
                <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 space-y-2">
                  <p>
                    <span className="font-semibold">AI suggestion:</span>{' '}
                    {activeCategories.find((c) => c.id === aiCategoryHint.categoryId)?.name ||
                      aiCategoryHint.categoryId}{' '}
                    · Urgency: {PRIORITY_LABELS[aiCategoryHint.suggestedPriority]}
                  </p>
                  <p className="text-slate-600">{aiCategoryHint.rationale}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeCategories.some((c) => c.id === aiCategoryHint.categoryId)) {
                        setCategoryId(aiCategoryHint.categoryId);
                      }
                      setPriority(aiCategoryHint.suggestedPriority);
                      setAiCategoryHint(null);
                    }}
                    className="font-semibold text-blue-900 underline underline-offset-2 cursor-pointer"
                  >
                    Apply suggestion
                  </button>
                </div>
              )}
              {aiRewriteHint && (
                <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 space-y-2">
                  <p className="font-semibold">AI wording suggestion (your original text is unchanged):</p>
                  <p className="font-medium text-slate-900">{aiRewriteHint.suggestedTitle}</p>
                  <p className="text-slate-600 whitespace-pre-wrap">{aiRewriteHint.suggestedDescription}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setTitle(aiRewriteHint.suggestedTitle.slice(0, 140));
                      setDescription(aiRewriteHint.suggestedDescription.slice(0, 4000));
                      setAiRewriteHint(null);
                    }}
                    className="font-semibold text-blue-900 underline underline-offset-2 cursor-pointer"
                  >
                    Replace with suggestion
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Possible Duplicate Matches (Operational only) */}
          {duplicateCandidates.length > 0 && (
            <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2">
              <p className="text-xs font-semibold text-blue-950">
                Similar open operational reports (you can still submit your own report)
              </p>
              <div className="divide-y divide-blue-100">
                {duplicateCandidates.map((cand) => (
                  <div key={cand.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono text-blue-900">{cand.ticketId}</span>
                      <span className="mx-1.5 text-blue-400">·</span>
                      <span className="text-slate-900 font-medium truncate">{cand.title}</span>
                      <span className="block text-slate-600 truncate">{cand.locationText}</span>
                    </div>
                    <StatusText status={cand.status} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attachments */}
          <div>
            <label htmlFor="attachments" className="block text-sm font-medium text-slate-800 mb-1">
              Supporting photographs or PDF (optional)
            </label>
            <p className="text-xs text-slate-500 mb-2">
              Up to {MAX_ATTACHMENTS_PER_COMPLAINT} files · JPEG, PNG, WebP, or PDF · Max 10 MB per file.
            </p>
            <label
              htmlFor="attachments"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-50 border border-dashed border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Choose files
            </label>
            <input
              id="attachments"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="sr-only"
            />
            <FieldError message={fieldErrors.files} />
            {files.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {files.map((file, idx) => (
                  <li key={`${file.name}-${idx}`} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-slate-800 font-medium truncate">{file.name}</p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        {(file.size / 1024).toFixed(0)} KB · {file.type}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              A unique ticket ID and immutable initial event are created on submission.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
