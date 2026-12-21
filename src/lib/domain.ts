import { SAFETY_KEYWORDS } from '@/src/lib/constants';
import type { ComplaintPriority, ComplaintStatus } from '@/src/types/domain';

export const ALLOWED_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  submitted: ['under_review', 'assigned', 'rejected'],
  under_review: ['assigned', 'in_progress', 'rejected'],
  assigned: ['in_progress', 'resolved_pending_reporter', 'rejected', 'under_review'],
  in_progress: ['resolved_pending_reporter', 'assigned', 'rejected'],
  resolved_pending_reporter: ['closed', 'reopened'],
  closed: [],
  reopened: ['under_review', 'assigned', 'in_progress', 'resolved_pending_reporter', 'rejected'],
  rejected: [],
};

export function canTransitionStatus(fromStatus: ComplaintStatus, toStatus: ComplaintStatus): boolean {
  if (fromStatus === toStatus) return true;
  return ALLOWED_TRANSITIONS[fromStatus].includes(toStatus);
}

/**
 * Generates a unique, non-guessable ticket ID: FMC-KDP-YYYYMMDD-XXXXXXXX
 * Uses cryptographically secure randomness from Web Crypto API.
 */
export function generateTicketId(date: Date = new Date()): string {
  const yyyy = date.getUTCFullYear().toString();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `FMC-KDP-${yyyy}${mm}${dd}-${suffix}`;
}

/**
 * Generates a Firestore-safe document ID containing only [a-zA-Z0-9_-].
 */
export function generateDocId(prefix = 'id'): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export interface SafetyAnalysis {
  flagged: boolean;
  matchedKeywords: string[];
  suggestedPriority: ComplaintPriority | null;
}

/**
 * Deterministic safety keyword check for immediate hazard guidance.
 * Does not replace emergency services or human review.
 */
export function analyzeSafetySignals(title: string, description: string): SafetyAnalysis {
  const haystack = `${title} ${description}`.toLowerCase();
  const matched = SAFETY_KEYWORDS.filter((kw) => haystack.includes(kw));
  return {
    flagged: matched.length > 0,
    matchedKeywords: [...matched],
    suggestedPriority: matched.length > 0 ? 'critical' : null,
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'near', 'into', 'our', 'your', 'about', 'there',
  'been', 'please', 'issue', 'problem', 'campus', 'aits', 'kadapa',
]);

export function tokenizeText(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

export interface DuplicateCandidate {
  id: string;
  ticketId: string;
  title: string;
  categoryId: string;
  locationText: string;
  status: ComplaintStatus;
  score: number;
}

/**
 * Compares normalized category, location, and title/description tokens to surface
 * possible duplicate open operational reports. Never merges or discards reports automatically.
 */
export interface DuplicateCandidateInput {
  id?: string;
  complaintId?: string;
  ticketId: string;
  categoryId: string;
  locationText: string;
  title: string;
  description?: string;
  status: ComplaintStatus;
}

export function findSimilarComplaints(
  input: { categoryId: string; locationText: string; title: string; description?: string },
  candidates: DuplicateCandidateInput[],
): DuplicateCandidate[] {
  const inputTokens = tokenizeText(`${input.title} ${input.description ?? ''}`);
  const inputLocTokens = tokenizeText(input.locationText);
  if (inputTokens.size === 0 && inputLocTokens.size === 0) return [];

  const results: DuplicateCandidate[] = [];

  for (const cand of candidates) {
    if (cand.status === 'closed' || cand.status === 'rejected') continue;
    const candId = cand.complaintId ?? cand.id ?? cand.ticketId;
    let score = 0;

    if (cand.categoryId === input.categoryId) {
      score += 0.3;
    }

    const candLocTokens = tokenizeText(cand.locationText);
    if (inputLocTokens.size > 0 && candLocTokens.size > 0) {
      let locOverlap = 0;
      for (const tok of inputLocTokens) {
        if (candLocTokens.has(tok)) locOverlap += 1;
      }
      score += 0.25 * (locOverlap / Math.max(inputLocTokens.size, candLocTokens.size));
    }

    const candTokens = tokenizeText(`${cand.title} ${cand.description ?? ''}`);
    if (inputTokens.size > 0 && candTokens.size > 0) {
      let overlap = 0;
      for (const tok of inputTokens) {
        if (candTokens.has(tok)) overlap += 1;
      }
      const union = new Set([...inputTokens, ...candTokens]).size;
      score += 0.45 * (overlap / union);
    }

    if (score >= 0.42) {
      results.push({
        id: candId,
        ticketId: cand.ticketId,
        title: cand.title,
        categoryId: cand.categoryId,
        locationText: cand.locationText,
        status: cand.status,
        score: Math.round(score * 100) / 100,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function isComplaintOverdue(
  status: ComplaintStatus,
  dueAtMillis: number | null | undefined,
  nowMillis: number = Date.now(),
): boolean {
  if (!dueAtMillis) return false;
  if (status === 'closed' || status === 'rejected' || status === 'resolved_pending_reporter') {
    return false;
  }
  return dueAtMillis < nowMillis;
}

export function priorityWeight(priority: ComplaintPriority): number {
  switch (priority) {
    case 'critical':
      return 4;
    case 'high':
      return 3;
    case 'normal':
      return 2;
    case 'low':
      return 1;
  }
}

export function canSeeRestrictedContent(
  role: string,
  uid: string,
  complaint: { visibility: string; createdBy: string; assignedToUid?: string | null },
): boolean {
  if (complaint.visibility !== 'restricted') return true;
  if (complaint.createdBy === uid) return true;
  if (role === 'grievance_officer') {
    return !complaint.assignedToUid || complaint.assignedToUid === uid;
  }
  return false;
}

export function formatResolutionHours(hours: number): string {
  if (hours < 24) {
    return `${hours.toFixed(1)} hrs`;
  }
  return `${(hours / 24).toFixed(1)} days`;
}
