import type { ComplaintPriority, ComplaintVisibility } from '@/src/types/domain';

export async function checkAiAvailability(): Promise<boolean> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return false;
    const data = (await res.json()) as { available?: boolean };
    return Boolean(data.available);
  } catch {
    return false;
  }
}

export interface CategorySuggestion {
  categoryId: string;
  suggestedPriority: ComplaintPriority;
  rationale: string;
}

export async function requestCategorySuggestion(payload: {
  title: string;
  description: string;
  visibility: ComplaintVisibility;
  categories: Array<{ id: string; name: string }>;
}): Promise<{ suggestion?: CategorySuggestion; error?: string }> {
  if (payload.visibility === 'restricted') {
    return { error: 'AI assistance is disabled for confidential grievances.' };
  }
  try {
    const res = await fetch('/api/ai/suggest-category', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { suggestion?: CategorySuggestion; error?: string };
    if (!res.ok) {
      return { error: data.error || 'AI suggestion is unavailable right now.' };
    }
    return { suggestion: data.suggestion };
  } catch {
    return { error: 'Unable to reach the AI suggestion service.' };
  }
}

export interface RewriteSuggestion {
  suggestedTitle: string;
  suggestedDescription: string;
}

export async function requestDescriptionRewrite(payload: {
  title: string;
  description: string;
  visibility: ComplaintVisibility;
  language: 'english' | 'telugu_to_english' | 'concise';
}): Promise<{ suggestion?: RewriteSuggestion; error?: string }> {
  if (payload.visibility === 'restricted') {
    return { error: 'AI assistance is disabled for confidential grievances.' };
  }
  try {
    const res = await fetch('/api/ai/rewrite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { suggestion?: RewriteSuggestion; error?: string };
    if (!res.ok) {
      return { error: data.error || 'AI rewrite is unavailable right now.' };
    }
    return { suggestion: data.suggestion };
  } catch {
    return { error: 'Unable to reach the AI rewrite service.' };
  }
}

export async function requestTrendSummary(payload: {
  totalOpen: number;
  totalResolved: number;
  totalOverdue: number;
  totalCritical: number;
  categoryBreakdown: Array<{ name: string; count: number }>;
  topLocations: Array<{ location: string; count: number }>;
}): Promise<{ summary?: string; error?: string }> {
  try {
    const res = await fetch('/api/ai/trend-summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { summary?: string; error?: string };
    if (!res.ok) {
      return { error: data.error || 'AI trend summary is unavailable right now.' };
    }
    return { summary: data.summary };
  } catch {
    return { error: 'Unable to reach the AI trend summary service.' };
  }
}
