# FIX MY CAMPUS — Google AI Studio End-to-End Build Specification

**Project:** Fix My Campus  
**Institution:** Annamacharya Institute of Technology & Sciences (AITS), Kadapa, Andhra Pradesh, India  
**Tagline:** Report It. Track It. Get It Fixed.  
**Purpose:** Build a real, secure, full-stack campus issue reporting and resolution platform. This is a student-developed prototype unless and until AITS formally authorizes it.

---

## How to use this file

1. Open **Google AI Studio → Build** and create a **Web app** (not an Android app).
2. Attach this Markdown file using the file attachment control, or paste the entire content from **MASTER BUILD PROMPT** below into the Build prompt box.
3. When Google AI Studio offers **Enable Firebase**, review the project and database location, then enable it. Choose the location carefully: Google documents that the first selected location applies to the connected Firebase/Google Cloud resources and cannot be changed later through the AI Studio integration.
4. Do not accept a frontend-only mockup. The agent must implement and verify the database, authentication, security rules, uploads, and workflows described here.
5. Complete the **Manual Firebase setup still required** section before treating the site as production-ready.

> Important: Google AI Studio can provision Firebase Authentication and Cloud Firestore through its integration, but it cannot bypass project-owner approvals, account permissions, policy restrictions, or external service setup. A deployment is not proof that security rules and real workflows work. This specification requires evidence for every test and requires the agent to disclose anything it could not test.

---

# MASTER BUILD PROMPT

You are the lead full-stack engineer, product designer, Firebase architect, security engineer, and QA engineer for **Fix My Campus**. Build the complete working application in the current Google AI Studio Build workspace. Do not merely describe a plan, create a static prototype, or return code snippets. Inspect the existing project first, then implement the application in the workspace, run it, test it, fix failures, and report verifiable results.

## 0. Non-negotiable engineering rules

1. **No fake data.** Never hardcode sample complaints, users, departments, buildings, room numbers, issue counts, performance metrics, reviews, names, or activity-feed entries. Do not seed demo data into the real Firebase project. The production database must start empty and the UI must show accurate empty states.
2. **No fake functionality.** Every visible button, form, filter, status action, upload control, dashboard metric, and navigation item must work. Remove any control that cannot be implemented rather than making it appear functional.
3. **No fake test claims.** Do not say a test passed unless it was actually executed. Record the command, result, and any limitation. Never claim Firebase is connected simply because Firebase config files exist.
4. **Persistent backend required.** Use Firebase Authentication, Cloud Firestore, Firebase Storage for complaint images, and Firestore Security Rules. Use the Google AI Studio full-stack Node.js runtime only where server-side functionality is needed. A browser-only local array, `localStorage`, mock API, JSON file, or in-memory store is not an acceptable production backend.
5. **Secure by default.** Enforce authorization in Firebase Security Rules and trusted server code. Hiding a button or guarding a React route is not security.
6. **No exposed secrets.** Never place Firebase Admin credentials, service-account keys, Gemini API keys, or other secrets in browser code, committed files, console output, or public environment variables. Use the platform's supported server-side secret/environment-variable mechanism.
7. **Fail honestly.** If a required Firebase integration, credential, permission, emulator, or deployment action is unavailable, implement what can safely be implemented, state exactly what is blocked, and provide the smallest exact action required from the project owner. Do not replace the blocked integration with a mock.
8. **Do not invent AITS facts.** Use only verified AITS Kadapa information and official Kadapa-domain assets. Do not mix content or photos from AITS Rajampet, Tirupati, Hyderabad, or unrelated colleges.
9. **Protect sensitive grievances.** Complaints about faculty conduct, harassment, discrimination, ragging, safety, or other personal matters must never appear in public feeds or normal operational dashboards. Provide restricted handling and a clear link to the institution's official grievance channels. Do not represent this student-developed app as a replacement for statutory/institutional grievance channels.
10. **Build for mobile and desktop.** The reporting workflow must be easy to use on a phone; the administration experience must work on desktop and tablet.

## 1. Product definition

Build **Fix My Campus**, a centralized campus issue reporting and resolution management system for **Annamacharya Institute of Technology & Sciences (AITS), Kadapa**.

The platform connects:

- **Students:** create reports, attach evidence, follow progress, confirm resolution, or reopen an unresolved issue.
- **Faculty and staff:** report campus issues and follow their submitted reports.
- **Authorized administrators:** triage issues, assign them to the appropriate department/person, set due dates, update progress, communicate with reporters, and review real operational analytics.
- **Restricted grievance officers:** handle confidential reports only when explicitly authorized for that purpose.

The central workflow is:

**Report submitted → reviewed → assigned → work in progress → marked resolved → reporter verifies → closed**

A report must have a traceable history. No report may silently disappear or be marked closed without an auditable state change.

## 2. Technology and architecture

Use the current supported stack in the Google AI Studio workspace. Preferred architecture:

- Frontend: React + TypeScript.
- Styling: Tailwind CSS or the styling system already configured in the workspace. Do not replace a working project setup without a reason.
- Routing: React Router or an equivalent maintained router.
- Backend/data: Firebase Authentication + Cloud Firestore.
- Evidence images: Firebase Storage.
- Authorization: Firestore Security Rules and Storage Security Rules, backed by protected role documents.
- Server runtime: Node.js for server-only integrations, secure Gemini calls, or other operations that require secrets. Do not create unnecessary server endpoints for ordinary Firestore client SDK operations.
- Validation: Zod or equivalent schema validation on both client and trusted server boundaries.
- Testing: project-native unit tests, Firebase Rules Unit Testing with emulators where available, and browser-level end-to-end tests (Playwright or an equivalent supported tool).

Keep the implementation modular. Separate UI, data access, authentication, role checks, validation, and domain logic. Use typed models and avoid `any` unless unavoidable and documented.

### Firebase provisioning requirement

The application needs real Firebase Authentication and Cloud Firestore. Trigger the Google AI Studio Firebase integration. When the Firebase enablement card appears, ask the project owner to enable it rather than creating a fake local alternative. Confirm that the actual project configuration is connected. Configure Firebase Storage as required for complaint photographs and provide exact setup steps if the integration does not provision it automatically.

For web apps, prefer the Firebase client SDK protected by strict Security Rules. Do not assume Firebase Admin SDK calls work in AI Studio preview: Google's documentation notes that Admin SDK code can fail with `PERMISSION_DENIED` in preview unless the preview service account is granted project access, which is only possible for projects the user owns. Do not work around this by weakening access rules.

## 3. Institutional identity and campus imagery

The website must clearly identify the intended campus as **AITS Kadapa**, not the Rajampet campus.

Use these official sources as the source of truth:

- Official Kadapa site: `https://aitskadapa.ac.in/`
- Official Kadapa gallery: `https://aitskadapa.ac.in/gallery`
- Official AITS Kadapa brochure PDF: `https://aitskadapa.ac.in/img/pdf/aits-kadapa-brochures_compressed-English-Version.pdf`
- Official grievance redressal link shown by the AITS website: `https://aitskadapa.edugrievance.com/` (link out; do not claim to integrate with it unless an authorized integration exists).

### Required image workflow

1. Inspect the official Kadapa gallery and the official Kadapa brochure. The brochure contains identifiable Kadapa campus exterior/aerial photographs and facility photographs.
2. Extract or download individual usable photographs from these official AITS Kadapa sources. Do not use a screenshot of the entire brochure page as a hero image. Crop individual photos cleanly and preserve their aspect ratio.
3. Store the downloaded image files locally in a clearly named public asset folder such as `public/images/aits-kadapa/`. Do not hotlink fragile image URLs if the assets can be stored locally.
4. Maintain `public/images/aits-kadapa/ATTRIBUTION.md` listing the original official source URL, the source page or brochure, date accessed, and any permission/usage caveat. Do not claim the college has endorsed the site.
5. Use the main campus exterior as the hero image and other verified Kadapa photos in the About/ campus section. Add meaningful alt text. Use optimized WebP/AVIF derivatives where supported, retaining a copy of the source image.
6. Verify that each image actually depicts AITS Kadapa. Do not use AITS Rajampet content from `aitsrajampet.ac.in`, campus photographs from other Annamacharya campuses, random stock photos, or AI-generated campus images.
7. If a source image cannot be fetched or usage permission is unclear, do not silently substitute a different campus or invented image. Use a polished neutral background, mark the asset as awaiting an authorized photo, and explain the exact missing asset to the owner.

The official site identifies the Kadapa campus at Utukur (Post), Chinthakomma Dinne (V&M), Kadapa, Andhra Pradesh – 516003. Use this only as the campus identity/address context; do not invent building names, block numbers, or room lists.

### Visual design direction

Create a premium, credible campus SaaS product rather than a generic admin template:

- Brand: **Fix My Campus**.
- Tagline: **Report It. Track It. Get It Fixed.**
- Color direction: deep navy/blue as the primary brand color, white and soft neutral surfaces, restrained teal/green success states, amber pending states, and accessible red critical states. Maintain contrast and do not rely on color alone.
- Use the actual AITS Kadapa campus photograph as the visual anchor on the landing page.
- Use a polished typography scale, generous whitespace, consistent spacing, rounded but restrained cards, clear hierarchy, subtle motion, skeleton loading, and well-designed empty/error states.
- Use an accessible icon set such as Lucide. Do not use emoji as interface icons.
- Include a clear visual distinction between public/operational campus issues and confidential grievances.
- Make every view responsive and test at mobile, tablet, and desktop widths.
- Do not copy the AITS official website's layout. Build a distinct Fix My Campus product identity. Do not display AITS logo unless sourced from the official Kadapa site and its use is appropriate; the product must not imply formal institutional endorsement.

## 4. User roles, identity, and onboarding

Implement these roles:

- `student`
- `faculty`
- `staff`
- `department_manager`
- `admin`
- `grievance_officer`

Rules:

1. A person can register/sign in using Firebase Authentication. Support email/password. Add Google sign-in only if it is fully configured and works; otherwise leave it out rather than showing a broken option.
2. Do not invent or hardcode an AITS email domain. Make allowed domains and account approval policy configurable by the owner. Do not assume all students/staff have institutional email accounts.
3. New public signups must never become admin, department manager, or grievance officer automatically. Default new accounts to a restricted/basic state (student or pending approval, based on the chosen onboarding design). Faculty/staff role requests must be approved by an administrator.
4. Store application roles in a protected `userRoles/{uid}` collection. Users may read their own role, but cannot create or update their own role document. The initial admin role must be assigned through the trusted Firebase Console/bootstrap procedure or a properly secured trusted server action. Never implement a client-side “become admin” button, shared static admin password, or hardcoded admin UID.
5. Route guards are for usability only. Every read/write still needs Security Rules enforcement.
6. Provide an owner-facing setup guide explaining how to create the first administrator safely: create/sign in the real account, copy its Firebase Auth UID, create `userRoles/{uid}` in Firestore Console with `role: "admin"`, `approved: true`, and the required timestamps/fields, then sign out and sign back in. Do not invent the admin user or credentials.
7. If admin role provisioning cannot be done from the current environment, do not fake an admin session. Display the correct “administrator access not configured” state and give the owner the exact steps.

## 5. Core pages and navigation

Create these pages with working navigation and role-specific visibility:

### Public landing page

- Strong hero area with an official AITS Kadapa campus image.
- Clear one-sentence explanation of the service.
- Primary CTA: “Report an Issue” (takes unauthenticated users to sign in/register, then returns to the report flow).
- Secondary CTA: “Track a Complaint” (requires authentication; do not expose private complaint records by guessable ticket ID).
- How it works: report, review/assignment, resolution, verification.
- Categories overview, privacy note, footer, institutional grievance link.
- A visible notice: “Student-developed prototype; not an official AITS service unless formally authorized.” Keep this notice configurable and do not remove it by default.

### Authentication pages

- Register, sign in, sign out, password reset, and session persistence.
- Helpful validation and actionable error messages.
- No fabricated users or prefilled credentials.

### Student/faculty/staff dashboard

- Personalized greeting based on the authenticated profile, not fake names.
- Real counts from Firestore: submitted, under review, in progress, resolved, reopened/overdue where applicable.
- Recent reports belonging only to the signed-in user.
- Quick “Report an Issue” CTA.
- Empty state when there are no reports.
- Never show another reporter's private complaint details.

### Report an issue page

Required fields:

- Category (admin-manageable category list).
- Location (allow free text for building/block/area and optional floor/room; do not fabricate AITS building names).
- Short title.
- Description.
- Optional photograph(s), with file type/size validation.
- Reporter type based on the approved account role.
- Optional request for confidentiality where applicable.

Categories should start with a small, useful generic list: Infrastructure/Building, Electrical, Classroom, Laboratory/Equipment, Washroom/Cleanliness, Drinking Water, Internet/Wi-Fi, Furniture, Transport, Canteen, Safety/Security, Academic/Administrative, Other. Administrators can modify the category list. Do not claim these categories are official AITS departments.

Priorities: `low`, `normal`, `high`, `critical`. The reporter may suggest urgency, but the system/admin must validate it. Use deterministic safety keyword guidance for immediate danger (e.g. exposed wires, structural collapse risk, fire, serious injury); AI may assist but must not make an unsupported safety assessment. Provide an emergency disclaimer: immediate threats should be reported directly to campus security/emergency services as well; the website is not an emergency response service.

On submit:

- Validate the complete payload.
- Upload images to Firebase Storage under a path scoped to the uploader and complaint.
- Create the complaint document in Firestore.
- Generate a unique, non-guessable ticket ID such as `FMC-KDP-YYYYMMDD-XXXXXXXX` using a secure random/UUID-derived suffix; do not depend on sequential IDs.
- Record an initial immutable timeline event.
- Show success only after the database write and uploads have actually succeeded.
- If an upload or database operation fails, show an actionable error and do not claim submission succeeded. Clean up orphaned uploads where safe.

### My complaints

- Search and filter the signed-in user's own complaints by ticket, category, status, date, and location.
- Sort by newest/oldest and priority.
- Complaint detail with timeline, assigned department/person when allowed, messages/updates, attachments, and status history.
- Reporter can add a clarification/comment through a separate validated message workflow.
- Reporter cannot directly change administrative status or assigned owner.
- Reporter can confirm resolution or request reopening with a reason. Keep an auditable history.

### Operational campus issues page

- Show only non-sensitive complaints explicitly approved for operational visibility.
- Default to aggregate/anonymized information; never reveal reporter identity, email, student number, private descriptions, or original attachments publicly.
- Provide filters by category, status, date, and location.
- Do not make it a public “wall of shame” for faculty or staff.
- Do not show confidential grievances in this page or its counts.

### Admin dashboard

Use real Firestore data only. Dashboard cards and charts must calculate from actual records. When the database is empty, show zero and an empty state—not example values.

Required views:

- Overview: total open, unassigned, in progress, resolved, overdue, and critical operational issues.
- Complaint queue with search, filters, pagination, and sorting.
- Complaint detail with full permitted record, attachments, reporter details, and timeline.
- Assign to a department/approved staff account.
- Update status with a mandatory note for important transitions.
- Set/adjust due date based on an administrator-configured SLA; do not invent SLA promises.
- Request clarification from reporter.
- Mark resolved and attach an after-repair photo when relevant.
- Review reporter confirmation/reopen requests.
- Manage categories, approved locations, departments, and staff assignments.
- Manage role approval requests only through a secure trusted path or explicitly documented Firebase Console procedure. Never permit self-elevation.
- Audit log of all administrative actions.

### Department/staff dashboard

- Show only records the signed-in staff member/department is authorized to access.
- Allow status progress, work notes, and resolution evidence according to permissions.
- Do not allow reassignment outside authorized scope.

### Restricted grievance workflow

- Separate route and clearly labeled confidentiality warning.
- Restrict read access to the reporter and explicitly assigned grievance officers/authorized recipients. A normal administrator or department manager must not automatically gain access to confidential records.
- Store a restricted visibility flag and enforce it in Security Rules, not merely in the UI.
- Do not display restricted titles, details, names, media, or identifying metadata in public operational dashboards, maps, ordinary admin lists, notification previews, or analytics.
- Include a link to the official AITS grievance redressal channel: `https://aitskadapa.edugrievance.com/`.
- Clearly state that urgent/sensitive cases may need to use the institution's official channels and that this prototype is not a replacement for formal statutory mechanisms.

## 6. Complaint lifecycle and accountability

Implement an explicit state machine. Suggested statuses:

- `submitted`
- `under_review`
- `assigned`
- `in_progress`
- `resolved_pending_reporter`
- `closed`
- `reopened`
- `rejected` (requires a reason and authorized role)

Enforce valid transitions in trusted code and/or Security Rules as appropriate. Store an immutable event for every transition with actor UID, timestamp, old status, new status, and a short note. The event creator must be authorized. Do not allow a reporter to write an event that impersonates an administrator.

Resolution verification:

- Authorized assignee/admin marks the report as resolved and adds a resolution summary and optional after-photo.
- Reporter gets the option to confirm or request reopening with a reason.
- If no confirmation flow is configured, keep it visibly as “Resolved — awaiting reporter confirmation”; do not silently close it.
- Keep all previous status events. Do not overwrite history.

Escalation:

- Use admin-configured SLAs and due dates only.
- An overdue flag is computed from real timestamps and configured policy.
- Do not promise automatic emails/SMS/push notifications until an actual provider is configured and tested. In-app notifications may be implemented with Firestore.

## 7. Duplicate issue handling

Implement duplicate suggestions without automatically merging or deleting reports:

- First compare normalized category + location + title/description tokens.
- Optionally use Gemini server-side to suggest semantically similar open reports after the core app works.
- Show candidate matches to the reporter before submission or to the admin during triage.
- Only an authorized admin can link reports as duplicates/related issues.
- Preserve each reporter's ticket and history. Do not discard a complaint because it resembles another.
- No fake duplicate counts or AI-generated matches should be displayed as facts.

## 8. AI assistant — optional enhancement, never a dependency

The core complaint and resolution workflow must work even when Gemini is unavailable.

If implemented:

- Call Gemini only from trusted server-side code using a server-side secret/environment variable. Never expose the API key to the browser.
- Validate inputs and enforce request limits.
- Use AI only to suggest a category, rewrite/translate a description, identify possible duplicates, or summarize non-sensitive operational trends.
- Keep user-entered original text intact; show AI suggestions for confirmation before saving.
- Do not send confidential grievance content, personal identifiers, or sensitive attachments to Gemini unless a separate lawful/approved policy exists. Default to no AI processing for restricted grievances.
- AI must never automatically close, reject, assign, or make final disciplinary decisions on complaints.
- Clearly label generated content as a suggestion.
- If the Gemini secret is missing or API call fails, show a graceful unavailable state and preserve the user's ability to submit normally.

## 9. Firestore data model

Design and document a typed schema. At minimum, use collections equivalent to:

### `users/{uid}`

Safe profile fields only: `displayName`, `email` (only where necessary), `createdAt`, `updatedAt`, `accountStatus`, optional `phone` only if truly needed. Do not collect student ID, phone, department, or other personal data unless required by the approved workflow. Do not store privileged role authority here.

### `userRoles/{uid}`

Trusted fields: `role`, `approved`, optional `departmentId`, optional `assignedLocationIds`, `createdAt`, `updatedAt`, `approvedBy`. Users cannot write their own role document.

### `complaints/{complaintId}`

At minimum: `ticketId`, `createdBy`, `reporterRole`, `categoryId`, `title`, `description`, `locationText`, optional verified `locationId`, `priority`, `status`, `visibility` (`operational` or `restricted`), `assignedDepartmentId`, `assignedToUid`, `createdAt`, `updatedAt`, `dueAt` (only when set by an authorized admin), `resolvedAt`, `closedAt`, `resolutionSummary`, `relatedComplaintIds`, and attachment metadata. Add only fields actually used.

### `complaintEvents/{eventId}`

`complaintId`, `actorUid`, `actorRole`, `eventType`, `fromStatus`, `toStatus`, `note`, `createdAt`. Immutable to clients after creation; no delete from the normal app.

### `complaintMessages/{messageId}`

`complaintId`, `senderUid`, `body`, `createdAt`, `visibility` where necessary. Enforce that only authorized participants can read/write.

### `departments/{departmentId}`

Admin-managed list; do not prepopulate unverified AITS organizational units. Empty state and owner setup are acceptable.

### `campusLocations/{locationId}`

Admin-managed verified buildings/areas/rooms. Do not invent these. Until configured, allow safe free-text location.

### `categories/{categoryId}`

Admin-managed categories using the generic initial list specified above.

### `notifications/{notificationId}`

Per-user notifications with read state and timestamps. Read/write only by the intended user and authorized system actors.

### `auditLogs/{logId}`

Append-only records of privileged operations. Prevent ordinary users from creating or deleting administrative audit entries.

Use Firestore transactions/batched writes where a complaint plus timeline event must be created atomically. Define required compound indexes and include the index configuration file. Paginate lists; do not load the entire database for a dashboard.

## 10. Security Rules and storage controls

Create and test strict `firestore.rules` and `storage.rules`.

Security requirements:

1. Deny by default.
2. Require Firebase Authentication for private app features.
3. Users can read/update only their own limited profile fields. They cannot update `role`, `approved`, or other privileged fields.
4. User role documents are readable only by their owner and authorized administrators; only an existing trusted admin may manage them in the app, or the owner may manage them through Firebase Console during initial setup.
5. Complaint creation requires `createdBy == request.auth.uid`, valid schema/field types, an approved account, and safe field limits. Clients cannot choose privileged status, assigned UID, or admin-only fields.
6. Reporters can read only their own reports, except approved operational summaries intentionally exposed by the app.
7. Assignees/department managers can read only the complaints assigned to them or their authorized department. Keep restricted records inaccessible unless role is `grievance_officer` and assignment/authorization is explicit.
8. Only authorized admins/assignees can change operational status/assignment. Enforce allowed fields and transitions; do not rely on front-end checks.
9. Complaint events and audit logs are append-only from the user-facing client; users cannot impersonate another actor or delete history.
10. Storage uploads must be authenticated, scoped to the reporter/complaint, limited to permitted MIME types (JPEG, PNG, WebP; PDF only if deliberately supported), and size-limited (target 10 MB per file unless a stricter limit is chosen). Storage downloads must respect complaint visibility and access rules.
11. Block unauthenticated list/read access to complaints, users, messages, attachments, and role data.
12. Do not include test-only allow-all rules in deployment. Do not deploy rules containing `if true`, `allow read, write: if request.auth != null` for every collection, or broad public access.
13. Add rate limiting/abuse safeguards where supported. At minimum constrain upload sizes, text lengths, attachment counts, and repeated submission behavior.
14. Keep secret-bearing server endpoints protected and validate all input.

Write automated security tests proving both allowed and denied cases. At minimum test: anonymous read denied; user A cannot read user B's private complaint; user cannot self-promote; ordinary admin cannot read restricted grievance unless specifically authorized; assigned staff can only access permitted records; unauthorized user cannot change status/assignment; non-owner cannot download private attachments.

## 11. Dashboard analytics — real data only

Admin analytics should include:

- Total operational complaints.
- Open/unassigned/in-progress/resolved/overdue/critical counts.
- Category distribution.
- Department distribution only after departments are configured.
- Location distribution only from verified configured locations or normalized free-text location grouping with clear labeling.
- Resolution time based on actual created/resolved timestamps.
- Monthly trend based on actual records.

Requirements:

- Exclude restricted grievances from operational charts and totals by default.
- Query the database; do not derive metrics from a static array or hardcoded numbers.
- Show `0` and a meaningful empty state when no data exists.
- Distinguish “no data yet” from “failed to load”.
- Use pagination and server-supported count/aggregation queries where suitable.
- Do not label a metric as “average resolution time” until there are valid resolved records.

## 12. Notifications

Implement in-app notifications for:

- Complaint submitted.
- Complaint acknowledged/assigned.
- Status changed.
- Clarification requested.
- Resolution marked.
- Reporter verification/reopen request.

Ensure notifications reveal minimal information, especially for restricted complaints. External email/SMS/push notifications are optional and must not show as active until a provider is actually configured and tested.

## 13. Error handling, accessibility, and performance

- Provide loading, success, empty, offline, permission-denied, and retry states.
- Handle expired sessions and missing user-role documents cleanly.
- Validate forms both client-side and at the trusted boundary.
- Use accessible labels, keyboard navigation, visible focus, semantic HTML, and WCAG-conscious color contrast.
- Compress and lazy-load campus images; avoid oversized image bundles.
- Prevent duplicate submissions by disabling the submit action while in flight and using idempotent request handling where appropriate.
- Avoid exposing raw stack traces or database errors to end users. Log safe diagnostic details without logging personal/sensitive complaint text.

## 14. Required automated tests and verification

Create a `TESTING.md` with exact commands and results. Add automated tests for:

### Unit/component tests

- Validation of required fields and length limits.
- Ticket ID uniqueness format.
- Complaint status transition rules.
- Priority suggestion rules.
- Restricted-complaint visibility logic.
- Empty, loading, error, and success states.

### Firebase security tests

Use Firebase Emulator Suite and `@firebase/rules-unit-testing` where the environment supports it. Include tests for Firestore and Storage rules. If emulator execution is blocked in AI Studio, do not fake the outcome; include the exact command and clearly mark “not executed in this environment”.

### End-to-end browser tests

Use a real browser test runner if available. Test at minimum:

1. Registration creates a real Firebase Auth account.
2. User signs in and session survives reload.
3. A permitted user submits a complaint with a real image upload.
4. The complaint and event persist in Firestore after page reload and a new sign-in.
5. A second user cannot view the first user's private complaint.
6. Admin role provisioning works only through the trusted bootstrap path.
7. Admin can review and assign a complaint.
8. Authorized assignee can update status and add a resolution note.
9. Reporter can confirm resolution or request reopening.
10. Restricted grievance cannot be read by normal admin, staff, or another user.
11. Dashboard metrics reflect the actual test records in the test environment.
12. No test records are written into the production project.

Use Firebase emulators or a dedicated non-production Firebase project for destructive tests. Do not create fake users/complaints in the real production database. Clean up test data after tests.

### Build and runtime checks

Run and report (adapt to the actual package scripts):

- dependency installation with lockfile preservation;
- TypeScript check;
- lint;
- unit tests;
- Firebase Rules tests;
- production build;
- browser smoke test against the running preview;
- verify no uncaught console errors and no failed network requests for core workflows.

Fix all errors found. Do not suppress TypeScript errors or tests just to obtain a green result. Do not weaken security rules to make tests pass.

## 15. Required project files and documentation

Create or update, as applicable:

- `README.md` — project overview, architecture, setup, run, deploy, first-admin bootstrap, and known limitations.
- `.env.example` — variable names only; no secrets.
- `firestore.rules`.
- `storage.rules`.
- `firestore.indexes.json`.
- `TESTING.md` — exact tests, commands, results, and blockers.
- `SECURITY.md` — roles, access matrix, data retention/privacy notes, threat assumptions, and incident/credential rotation notes.
- `DATA_SCHEMA.md` — collections, fields, indexes, and lifecycle.
- `public/images/aits-kadapa/ATTRIBUTION.md` — official image source record and usage caveat.
- `scripts/` — safe test/bootstrap helpers only; never hardcode a service account or production credential.

Add an explicit `.gitignore` for secrets, local environment files, build outputs, emulator data, and test reports as appropriate.

## 16. Implementation order — work in milestones, but complete the full app

Do not stop after producing a plan. Implement in this order and continue through every milestone that the environment permits:

1. Inspect existing workspace, identify framework, inspect current files, and preserve valid existing work.
2. Establish the brand system and responsive application shell.
3. Fetch/verify official AITS Kadapa campus photographs and store local assets with source notes.
4. Connect Firebase Authentication and Firestore using the AI Studio integration. Confirm actual connection.
5. Implement role bootstrap, protected routes, and role-aware navigation.
6. Implement complaint submission and Storage image upload.
7. Implement complaint lists, details, timeline, messages, and reporter verification/reopening.
8. Implement admin queue, assignment, status workflow, staff views, and audit trail.
9. Implement restricted grievance handling and official channel link.
10. Implement real-data analytics, notifications, and duplicate suggestions.
11. Implement optional Gemini enhancements only after the core workflow works.
12. Write and run automated tests; fix issues.
13. Run production build and browser smoke test.
14. Review Firestore and Storage Security Rules for privilege escalation and data leaks.
15. Update all documentation with exact setup steps and honest test results.

## 17. Definition of done — do not claim completion until all applicable items are evidenced

- [ ] Real Firebase project is connected (not mocked).
- [ ] Firebase Authentication works with real test accounts in a non-production/test environment.
- [ ] Firestore persists real documents across reload and sign-in.
- [ ] Firebase Storage upload and authorized download work.
- [ ] Firestore rules and Storage rules are present, restrictive, and tested.
- [ ] First-admin bootstrap instructions are documented; no hardcoded admin credentials exist.
- [ ] Role permissions are enforced in the backend, not just in React.
- [ ] A user cannot access another user's private complaint.
- [ ] Restricted grievance data is inaccessible to normal admins/assignees unless explicitly authorized.
- [ ] Complaint timeline is auditable and status transitions are enforced.
- [ ] No fake users, complaint records, metrics, or activity feed entries appear in production.
- [ ] Campus images are verified as AITS Kadapa images and their official source is recorded.
- [ ] Mobile, tablet, and desktop layouts work.
- [ ] Build, lint, unit tests, security tests, and available browser tests are run with truthful results.
- [ ] `README.md`, `TESTING.md`, `SECURITY.md`, and `DATA_SCHEMA.md` are complete.
- [ ] Any remaining owner action or untested item is plainly listed.

## 18. Final response required from you, the coding agent

When implementation and tests are complete, give a concise engineering handoff containing:

1. What was actually built.
2. Firebase project/services actually connected (state which are not connected).
3. Exact Firestore collections and Storage paths created.
4. Security rules files created and which tests ran.
5. Build/test commands executed and their real results.
6. Campus images obtained and their official source URLs; list any missing assets.
7. Exact remaining manual actions for the owner, including Firebase enablement, first admin provisioning, Storage setup, environment secrets, and publishing.
8. A direct statement of anything not tested or not implemented.

Do not say “fully functional”, “production-ready”, or “all tests passed” unless the evidence above supports that exact claim.

---

# Owner checklist after the coding agent finishes

Google AI Studio can generate and connect much of the code, but the project owner must still verify project settings and access:

1. **Enable Firebase** when AI Studio presents the Firebase integration card. Choose the data location carefully before provisioning.
2. Confirm Authentication providers are enabled in Firebase Console.
3. Confirm Firestore database exists and the generated `firestore.rules` are deployed.
4. Create/enable Firebase Storage if it was not provisioned automatically; deploy `storage.rules`.
5. Create the first real admin account, copy its Firebase Authentication UID, and create its protected `userRoles/{uid}` document using the documented bootstrap fields. Never share the password or place it in source code.
6. Configure actual AITS departments, approved campus locations, and staff accounts with the institution's authorization. Do not populate invented building/department data.
7. Add Gemini server secret only if AI enhancements are enabled; the core platform must work without it.
8. Test with at least two ordinary accounts and one authorized admin in a non-production/test project before uploading real complaints.
9. Review privacy, retention, grievance handling, permissions, and institutional approval before collecting real student/staff data.
10. Publish only after reviewing the Firebase rules, environment variables, access controls, and actual deployment URL.

## Official references checked for this specification

- Google AI Studio Build mode: `https://ai.google.dev/gemini-api/docs/aistudio-build-mode`
- Firebase integration for Google AI Studio: `https://firebase.google.com/docs/ai-assistance/ai-studio-integration`
- AITS Kadapa official site: `https://aitskadapa.ac.in/`
- AITS Kadapa official photo gallery: `https://aitskadapa.ac.in/gallery`
- AITS Kadapa official brochure: `https://aitskadapa.ac.in/img/pdf/aits-kadapa-brochures_compressed-English-Version.pdf`
- AITS official grievance redressal portal: `https://aitskadapa.edugrievance.com/`

