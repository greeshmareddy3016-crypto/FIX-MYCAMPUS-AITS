# Data Schema — Fix My Campus

All Firestore collections are defined in `firebase-blueprint.json` and enforced by `firestore.rules`.

## Collections

| Collection Path | Purpose | Read Access | Write Access |
| :--- | :--- | :--- | :--- |
| `users/{uid}` | Safe profile (`displayName`, `email`, `accountStatus`, timestamps) | Owner or approved admin | Owner (displayName only); admin (`accountStatus`) |
| `userRoles/{uid}` | Protected RBAC authority (`role`, `approved`, `departmentId`, `approvedBy`) | Owner or approved admin | Approved admin only (never self-write) |
| `roleRequests/{uid}` | Self-submitted request for `faculty` or `staff` | Owner or approved admin | Owner creates `pending`; admin approves/rejects |
| `complaints/{complaintId}` | Operational issues & restricted grievances | Reporter, assigned staff, dept manager (operational), admin (operational only), grievance officer (restricted only) | Reporter creates `submitted`; state machine updates via named actions |
| `operationalSummaries/{complaintId}` | Anonymized non-sensitive summaries (zero reporter PII) | Signed-in users | Admin only; verified `visibility == 'operational'` |
| `complaintEvents/{eventId}` | Immutable timeline events | Authorized complaint participants | Append-only via atomic batch or participant |
| `complaintMessages/{messageId}` | Participant message thread | Authorized complaint participants | Append-only |
| `departments/{departmentId}` | Admin-managed departments (starts empty) | Signed-in users | Admin only |
| `campusLocations/{locationId}` | Admin-managed verified locations (starts empty) | Signed-in users | Admin only |
| `categories/{categoryId}` | Admin-managed generic categories | Signed-in users | Admin only |
| `notifications/{notificationId}` | Minimal-preview per-user alerts | Recipient UID only | Authorized participants create; recipient marks read/deletes |
| `auditLogs/{logId}` | Append-only privileged action log | Admin only | Admin or grievance officer creates; immutable |
| `settings/{settingId}` | Prototype notice, allowed domains, SLA hours | Signed-in users | Admin only |

## Storage Paths (`storage.rules`)

- `/complaints/{complaintId}/evidence/{uploaderUid}/{fileName}` — JPEG, PNG, WebP, or PDF ≤ 10 MB.
- `/complaints/{complaintId}/resolution/{uploaderUid}/{fileName}` — After-repair evidence uploaded by authorized assignee, admin, or grievance officer.

## Complaint Lifecycle State Machine

`submitted` → `under_review` → `assigned` → `in_progress` → `resolved_pending_reporter` → `closed` (reporter confirmed) OR `reopened` (reporter reason required) → `under_review` / `assigned` / `in_progress` / `resolved_pending_reporter`.
Authorized admins/grievance officers may transition open items to `rejected` with a mandatory reason.
