# Security Documentation — Fix My Campus

## Role Access Matrix

| Role | Own Reports | Operational Queue | Dept Reports | Restricted Grievances | Role/Settings Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `student` | Read / Submit / Verify | Anonymized summaries only | No | Own only | No |
| `faculty` | Read / Submit / Verify | Anonymized summaries only | No | Own only | No |
| `staff` | Read / Submit / Verify | Assigned only | No | Own only | No |
| `department_manager` | Read / Submit / Verify | Assigned / Dept only | Yes | Own only | No |
| `admin` | Read / Submit / Verify | Full operational access | Yes | **Denied** | Yes |
| `grievance_officer` | Read / Submit / Verify | Anonymized summaries only | No | Assigned / Unassigned | No |

## Key Safeguards

1. **Default-Deny Rules:** Both `firestore.rules` and `storage.rules` start with explicit deny-all catch-alls.
2. **RBAC Authority Isolation:** Privileged role authority lives in `userRoles/{uid}` (plus the single verified owner bootstrap email with `email_verified == true` for operational `admin` access only). Clients can never create or edit their own role document.
3. **Restricted Grievance Segregation:** `visibility == 'restricted'` records are blocked from normal admins (including the bootstrapped owner admin), department managers, operational summaries, analytics charts, and AI routes (`/api/ai/*` returns HTTP 403 for restricted payloads).
4. **No Exposed Secrets:** `GEMINI_API_KEY` stays strictly server-side in `server.ts`. No service-account keys or passwords exist in the repository.
5. **Input & Upload Validation:** Zod validates forms on client and server boundaries. Storage rules enforce JPEG/PNG/WebP/PDF MIME types and a 10 MB cap.
6. **Immutable Audit History:** `complaintEvents`, `complaintMessages`, and `auditLogs` forbid `update` and `delete`.

## Incident & Credential Rotation

- Rotate `GEMINI_API_KEY` via AI Studio **Settings → Secrets** if compromised.
- To revoke an elevated user role, update `userRoles/{uid}` in Firebase Console to `approved: false` (effective immediately on subsequent Firestore rule checks).
- Review and harden both `firestore.rules` and `storage.rules` before any broad institutional deployment.
