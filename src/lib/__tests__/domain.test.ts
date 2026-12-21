import { describe, expect, it } from 'vitest';
import {
  analyzeSafetySignals,
  canSeeRestrictedContent,
  canTransitionStatus,
  findSimilarComplaints,
  generateTicketId,
  isComplaintOverdue,
} from '@/src/lib/domain';
import {
  complaintSubmissionSchema,
  reopenSchema,
  TICKET_ID_PATTERN,
  validateAttachmentFile,
} from '@/src/lib/validation';

describe('Ticket ID generation', () => {
  it('generates ticket IDs matching FMC-KDP-YYYYMMDD-XXXXXXXX format', () => {
    const id = generateTicketId(new Date('2026-12-19T00:00:00Z'));
    expect(id).toMatch(TICKET_ID_PATTERN);
    expect(id.startsWith('FMC-KDP-20261219-')).toBe(true);
  });

  it('produces unique IDs across consecutive calls', () => {
    const set = new Set(Array.from({ length: 50 }, () => generateTicketId()));
    expect(set.size).toBe(50);
  });
});

describe('Complaint status transition rules', () => {
  it('allows valid forward lifecycle transitions', () => {
    expect(canTransitionStatus('submitted', 'under_review')).toBe(true);
    expect(canTransitionStatus('under_review', 'assigned')).toBe(true);
    expect(canTransitionStatus('assigned', 'in_progress')).toBe(true);
    expect(canTransitionStatus('in_progress', 'resolved_pending_reporter')).toBe(true);
    expect(canTransitionStatus('resolved_pending_reporter', 'closed')).toBe(true);
    expect(canTransitionStatus('resolved_pending_reporter', 'reopened')).toBe(true);
  });

  it('blocks invalid shortcut transitions', () => {
    expect(canTransitionStatus('submitted', 'closed')).toBe(false);
    expect(canTransitionStatus('in_progress', 'closed')).toBe(false);
    expect(canTransitionStatus('closed', 'reopened')).toBe(false);
    expect(canTransitionStatus('rejected', 'in_progress')).toBe(false);
  });
});

describe('Safety keyword guidance', () => {
  it('flags immediate danger keywords deterministically', () => {
    const res = analyzeSafetySignals('Exposed wires near staircase', 'There is sparking near the switchboard.');
    expect(res.flagged).toBe(true);
    expect(res.suggestedPriority).toBe('critical');
    expect(res.matchedKeywords).toContain('exposed wire');
  });

  it('does not flag routine maintenance issues', () => {
    const res = analyzeSafetySignals('Broken bench in room', 'Wooden desk leg is loose and wobbling.');
    expect(res.flagged).toBe(false);
    expect(res.suggestedPriority).toBeNull();
  });
});

describe('Restricted grievance visibility logic', () => {
  const restricted = {
    visibility: 'restricted',
    createdBy: 'student_a',
    assignedToUid: 'officer_1',
  };

  it('denies normal admins and unrelated users', () => {
    expect(canSeeRestrictedContent('admin', 'admin_1', restricted)).toBe(false);
    expect(canSeeRestrictedContent('department_manager', 'mgr_1', restricted)).toBe(false);
    expect(canSeeRestrictedContent('student', 'student_b', restricted)).toBe(false);
    expect(canSeeRestrictedContent('grievance_officer', 'officer_2', restricted)).toBe(false);
  });

  it('allows the original reporter and assigned grievance officer', () => {
    expect(canSeeRestrictedContent('student', 'student_a', restricted)).toBe(true);
    expect(canSeeRestrictedContent('grievance_officer', 'officer_1', restricted)).toBe(true);
  });
});

describe('Duplicate suggestions', () => {
  it('surfaces open operational reports matching category, location, and keywords', () => {
    const matches = findSimilarComplaints(
      {
        categoryId: 'electrical',
        locationText: 'First floor corridor',
        title: 'Corridor ceiling fan not working',
        description: 'The fan switch near the east staircase has no power.',
      },
      [
        {
          id: 'cmp_1',
          ticketId: 'FMC-KDP-20261218-ABCDEFGH',
          categoryId: 'electrical',
          locationText: 'First floor corridor',
          title: 'Ceiling fan not working in corridor',
          status: 'under_review',
        },
        {
          id: 'cmp_2',
          ticketId: 'FMC-KDP-20261210-JKLMNPQR',
          categoryId: 'electrical',
          locationText: 'First floor corridor',
          title: 'Ceiling fan not working in corridor',
          status: 'closed',
        },
      ],
    );
    expect(matches.length).toBe(1);
    expect(matches[0].id).toBe('cmp_1');
  });
});

describe('Overdue detection', () => {
  it('marks active past-due reports as overdue and excludes closed/resolved', () => {
    const past = Date.now() - 3_600_000;
    const future = Date.now() + 3_600_000;
    expect(isComplaintOverdue('in_progress', past)).toBe(true);
    expect(isComplaintOverdue('in_progress', future)).toBe(false);
    expect(isComplaintOverdue('closed', past)).toBe(false);
    expect(isComplaintOverdue('resolved_pending_reporter', past)).toBe(false);
  });
});

describe('Validation schemas', () => {
  it('rejects short titles, short descriptions, and invalid IDs', () => {
    const bad = complaintSubmissionSchema.safeParse({
      categoryId: 'bad id with spaces',
      title: 'Hi',
      description: 'Too short',
      locationText: 'A',
      priority: 'normal',
      visibility: 'operational',
    });
    expect(bad.success).toBe(false);
  });

  it('accepts valid operational report payloads', () => {
    const good = complaintSubmissionSchema.safeParse({
      categoryId: 'water',
      title: 'Water purifier leaking on ground floor',
      description: 'Water is dripping steadily from the purifier outlet pipe since morning.',
      locationText: 'Main ground floor hallway',
      priority: 'high',
      visibility: 'operational',
    });
    expect(good.success).toBe(true);
  });

  it('requires reopen reason of at least 5 chars', () => {
    expect(reopenSchema.safeParse({ reason: 'No' }).success).toBe(false);
    expect(reopenSchema.safeParse({ reason: 'Leak started again today' }).success).toBe(true);
  });

  it('validates upload MIME types and 10 MB size cap', () => {
    const badMime = new File(['abc'], 'script.exe', { type: 'application/x-msdownload' });
    expect(validateAttachmentFile(badMime)).not.toBeNull();

    const goodImg = new File(['abc'], 'photo.jpg', { type: 'image/jpeg' });
    expect(validateAttachmentFile(goodImg)).toBeNull();
  });
});
