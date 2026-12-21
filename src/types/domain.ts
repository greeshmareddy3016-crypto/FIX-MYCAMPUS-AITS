import type { Timestamp } from 'firebase/firestore';

export type UserRoleName =
  | 'student'
  | 'faculty'
  | 'staff'
  | 'department_manager'
  | 'admin'
  | 'grievance_officer';

export type ComplaintPriority = 'low' | 'normal' | 'high' | 'critical';

export type ComplaintStatus =
  | 'submitted'
  | 'under_review'
  | 'assigned'
  | 'in_progress'
  | 'resolved_pending_reporter'
  | 'closed'
  | 'reopened'
  | 'rejected';

export type ComplaintVisibility = 'operational' | 'restricted';

export type ComplaintEventType =
  | 'created'
  | 'status_changed'
  | 'assigned'
  | 'due_date_updated'
  | 'clarification_requested'
  | 'reporter_confirmed'
  | 'reporter_reopened'
  | 'resolution_attached'
  | 'duplicate_linked'
  | 'visibility_updated';

export type NotificationType =
  | 'submitted'
  | 'assigned'
  | 'status_changed'
  | 'clarification_requested'
  | 'resolved'
  | 'verification'
  | 'reopened';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  accountStatus: 'active' | 'suspended';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserRoleDoc {
  uid: string;
  role: UserRoleName;
  approved: boolean;
  departmentId?: string | null;
  assignedLocationIds?: string[] | null;
  approvedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RoleRequest {
  uid: string;
  displayName: string;
  email: string;
  requestedRole: 'faculty' | 'staff';
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AttachmentMetadata {
  path: string;
  url: string;
  name: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  size: number;
  kind: 'evidence' | 'resolution';
}

export interface Complaint {
  id: string;
  ticketId: string;
  createdBy: string;
  reporterRole: UserRoleName;
  categoryId: string;
  title: string;
  description: string;
  locationText: string;
  locationId?: string | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  visibility: ComplaintVisibility;
  publicApproved: boolean;
  safetyFlagged: boolean;
  assignedDepartmentId?: string | null;
  assignedToUid?: string | null;
  dueAt?: Timestamp | null;
  resolvedAt?: Timestamp | null;
  closedAt?: Timestamp | null;
  resolutionSummary?: string | null;
  rejectionReason?: string | null;
  reopenReason?: string | null;
  relatedComplaintIds: string[];
  attachments: AttachmentMetadata[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OperationalSummary {
  complaintId: string;
  ticketId: string;
  categoryId: string;
  title: string;
  locationText: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  resolvedAt?: Timestamp | null;
}

export interface ComplaintEvent {
  id: string;
  complaintId: string;
  actorUid: string;
  actorRole: UserRoleName;
  eventType: ComplaintEventType;
  fromStatus: string;
  toStatus: string;
  note: string;
  createdAt?: Timestamp | null;
}

export interface ComplaintMessage {
  id: string;
  complaintId: string;
  senderUid: string;
  senderRole: UserRoleName;
  body: string;
  isClarificationRequest: boolean;
  createdAt?: Timestamp | null;
}

export interface Department {
  id: string;
  name: string;
  description?: string | null;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CampusLocation {
  id: string;
  name: string;
  area?: string | null;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  active: boolean;
  sortOrder: number;
  updatedAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  complaintId: string;
  ticketId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt?: Timestamp | null;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: Timestamp | null;
}

export interface AppConfig {
  prototypeNoticeEnabled: boolean;
  prototypeNoticeText: string;
  allowedEmailDomains?: string[];
  slaHoursLow?: number;
  slaHoursNormal?: number;
  slaHoursHigh?: number;
  slaHoursCritical?: number;
  updatedAt?: Timestamp | null;
  updatedBy?: string | null;
}
