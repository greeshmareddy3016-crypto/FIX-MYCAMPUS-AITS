import { z } from 'zod';
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_ATTACHMENTS_PER_COMPLAINT,
  MAX_UPLOAD_SIZE_BYTES,
} from '@/src/lib/constants';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const TICKET_ID_PATTERN = /^FMC-KDP-[0-9]{8}-[A-Z0-9]{8}$/;

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Display name must be at least 2 characters.')
  .max(120, 'Display name must be 120 characters or fewer.');

export const emailSchema = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .max(254, 'Email address is too long.');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be 128 characters or fewer.');

export const complaintSubmissionSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .min(1, 'Select a category.')
    .max(64, 'Category ID is too long.')
    .regex(ID_PATTERN, 'Invalid category identifier.'),
  title: z
    .string()
    .trim()
    .min(5, 'Title must be at least 5 characters.')
    .max(140, 'Title must be 140 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(15, 'Description must be at least 15 characters.')
    .max(4000, 'Description must be 4,000 characters or fewer.'),
  locationText: z
    .string()
    .trim()
    .min(2, 'Enter a building, block, room, or area.')
    .max(200, 'Location must be 200 characters or fewer.'),
  locationId: z.string().max(128).nullable().optional(),
  priority: z.enum(['low', 'normal', 'high', 'critical']),
  visibility: z.enum(['operational', 'restricted']),
});

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(2000, 'Message must be 2,000 characters or fewer.'),
  isClarificationRequest: z.boolean().default(false),
});

export const reopenSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Provide a brief reason for reopening (at least 5 characters).')
    .max(1000, 'Reason must be 1,000 characters or fewer.'),
});

export const statusUpdateSchema = z.object({
  status: z.enum([
    'submitted',
    'under_review',
    'assigned',
    'in_progress',
    'resolved_pending_reporter',
    'closed',
    'reopened',
    'rejected',
  ]),
  note: z
    .string()
    .trim()
    .min(3, 'Add a short note describing this update.')
    .max(1000, 'Note must be 1,000 characters or fewer.'),
  resolutionSummary: z.string().trim().max(2000).optional(),
  rejectionReason: z.string().trim().max(1000).optional(),
});

export const roleRequestSchema = z.object({
  requestedRole: z.enum(['faculty', 'staff']),
  note: z
    .string()
    .trim()
    .max(500, 'Note must be 500 characters or fewer.')
    .default(''),
});

export function validateAttachmentFile(file: File): string | null {
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.type as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number])) {
    return `${file.name}: Only JPEG, PNG, WebP images or PDF files are allowed.`;
  }
  if (file.size <= 0) {
    return `${file.name}: File appears to be empty.`;
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return `${file.name}: File exceeds the 10 MB limit.`;
  }
  return null;
}

export function validateAttachmentSelection(existingCount: number, newFiles: File[]): string | null {
  if (existingCount + newFiles.length > MAX_ATTACHMENTS_PER_COMPLAINT) {
    return `You can attach up to ${MAX_ATTACHMENTS_PER_COMPLAINT} files per report.`;
  }
  for (const file of newFiles) {
    const err = validateAttachmentFile(file);
    if (err) return err;
  }
  return null;
}
