import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Inbox,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  PRIORITY_LABELS,
  PRIORITY_TEXT_COLORS,
  STATUS_LABELS,
  STATUS_TEXT_COLORS,
} from '@/src/lib/constants';
import type { ComplaintPriority, ComplaintStatus } from '@/src/types/domain';

export function StatusText({ status, overdue = false }: { status: ComplaintStatus; overdue?: boolean }) {
  const Icon =
    status === 'closed' || status === 'resolved_pending_reporter'
      ? CheckCircle2
      : status === 'rejected'
        ? AlertCircle
        : status === 'reopened'
          ? RotateCcw
          : Clock;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${STATUS_TEXT_COLORS[status]}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{STATUS_LABELS[status]}</span>
      {overdue && (
        <span className="text-red-700 font-semibold">· Overdue</span>
      )}
    </span>
  );
}

export function PriorityText({ priority }: { priority: ComplaintPriority }) {
  const Icon = priority === 'critical' ? ShieldAlert : priority === 'high' ? AlertTriangle : null;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${PRIORITY_TEXT_COLORS[priority]}`}>
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{PRIORITY_LABELS[priority]}</span>
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
      <div className="w-11 h-11 mx-auto rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
        {icon ?? <Inbox className="w-5 h-5" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-slate-900 mb-1.5">{title}</h3>
      <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Unable to load records</h3>
          <p className="text-sm text-slate-600 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100" aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
          <div className="space-y-2 flex-1">
            <div className="h-3.5 bg-slate-200 rounded w-1/3" />
            <div className="h-3 bg-slate-100 rounded w-2/3" />
          </div>
          <div className="h-3 bg-slate-100 rounded w-24 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  loading?: 'lazy' | 'eager';
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-900 text-slate-200 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-8 h-8 text-slate-400" aria-hidden="true" />
        <p className="text-sm font-medium">{fallbackTitle}</p>
        <p className="text-xs text-slate-400">Awaiting authorized campus photograph</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-red-700 mt-1.5 flex items-center gap-1" role="alert">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
