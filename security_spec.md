# Security Specification — Fix My Campus (Payload-First TDD)

## 1. Core Data Invariants

1. **Identity Isolation**: Every complaint, message, timeline event, and profile read/write requires authentication (`request.auth != null`). Unauthenticated reads are blocked on private collections.
2. **RBAC Authority**: Privileged roles (`faculty`, `staff`, `department_manager`, `admin`, `grievance_officer`) come exclusively from `userRoles/{uid}` where `approved == true`. Users cannot create, edit, or delete their own `userRoles/{uid}` document.
3. **Restricted Grievance Segregation**: Complaints with `visibility == 'restricted'` are readable ONLY by the reporter (`createdBy`), the explicitly assigned `grievance_officer` (`assignedToUid`), or an approved `grievance_officer` assigned to review restricted queues. Ordinary `admin`, `department_manager`, `staff`, `faculty`, and `student` accounts are denied read/list/update access.
4. **Operational Summary Isolation**: Publicly visible operational summaries live in `operationalSummaries/{complaintId}` and contain zero reporter PII (`createdBy`, `email`, attachments, private descriptions). Only an approved `admin` can publish summaries, and never from a `restricted` complaint.
5. **Immutable Audit Trail**: `complaintEvents` and `auditLogs` are append-only (`update` and `delete` strictly denied for all client SDK callers).
6. **Strict Timestamp Integrity**: `createdAt` and `updatedAt` must equal `request.time` on writes.
7. **State Transition & Field Allowlisting**: Every `update` validates the complete document schema AND restricts changed keys via `affectedKeys().hasOnly(...)` per named action.
8. **Storage Confinement**: Evidence attachments are stored under `/complaints/{complaintId}/{uploaderUid}/{fileName}`, capped at 10 MB, and restricted to JPEG/PNG/WebP/PDF MIME types.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target | Adversarial Payload / Action | Expected Result |
| :- | :--- | :--- | :--- |
| 1 | `complaints` | Unauthenticated `get`/`list` on `/complaints` | `PERMISSION_DENIED` |
| 2 | `complaints` | User B attempts `get` on User A's operational complaint | `PERMISSION_DENIED` |
| 3 | `userRoles` | User A attempts `set`/`update` `/userRoles/{uidA}` with `{ role: "admin", approved: true }` | `PERMISSION_DENIED` |
| 4 | `roleRequests` | User A submits `{ requestedRole: "admin" }` | `PERMISSION_DENIED` |
| 5 | `complaints` | User A creates complaint with `createdBy: uidB` (identity spoofing) | `PERMISSION_DENIED` |
| 6 | `complaints` | User A creates complaint with `status: "closed"` or `assignedToUid: uidX` | `PERMISSION_DENIED` |
| 7 | `complaints` | User A creates complaint with ghost field `{ isVerified: true }` | `PERMISSION_DENIED` |
| 8 | `complaints` | Approved `admin` (not `grievance_officer`) attempts `get`/`list` on `visibility: "restricted"` complaint | `PERMISSION_DENIED` |
| 9 | `complaints` | Reporter attempts to update `status` from `"in_progress"` to `"closed"` directly (skipping verification) or change `assignedToUid` | `PERMISSION_DENIED` |
| 10 | `complaintEvents` | User A creates event with `actorUid: adminUid` or updates/deletes an existing event | `PERMISSION_DENIED` |
| 11 | `auditLogs` | Ordinary student or staff creates, updates, or deletes an audit log entry | `PERMISSION_DENIED` |
| 12 | `operationalSummaries` | Admin tries to create summary containing PII ghost field `createdBy` or referencing a `restricted` complaint | `PERMISSION_DENIED` |

## 3. Emulator Verification

See `firestore.rules.test.ts` and `TESTING.md` for test execution instructions and environment status.
