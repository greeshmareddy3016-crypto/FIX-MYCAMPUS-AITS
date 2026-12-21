# Fix My Campus — AITS Kadapa

**Report It. Track It. Get It Fixed.**

A full-stack campus issue reporting and resolution management platform built for **Annamacharya Institute of Technology & Sciences (AITS), Kadapa** (`Utukur (Post), Chinthakomma Dinne (V&M), Kadapa, Andhra Pradesh – 516003`).

> **Important Notice:** Fix My Campus is a **student-developed prototype** and is **not** an official AITS Kadapa institutional service or replacement for statutory grievance mechanisms unless formally authorized. For formal grievances, also use the official AITS grievance redressal portal: https://aitskadapa.edugrievance.com/

## Architecture

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, React Router, Recharts, Lucide icons.
- **Validation:** Zod schemas synchronized with Firestore security rule boundaries.
- **Database & Auth:** Firebase Authentication + Cloud Firestore (named database `ai-studio-2421e9fb-9996-4cb1-b7aa-55108bbc22d1`, project `stone-racer-vc43l`).
- **Evidence Storage:** Firebase Storage with `storage.rules` (must be enabled in Firebase Console before uploading files).
- **Optional Server Runtime:** `server.ts` (Express + Vite middleware) providing optional server-side Gemini AI suggestions (`gemini-helium` via `@google/genai` Interactions API) when `GEMINI_API_KEY` is configured. Core workflows operate fully without AI.

## Project Scripts

- `npm run dev` — Starts Express + Vite on port 3000.
- `npm run build` — Produces the production client bundle in `dist/`.
- `npm run lint` — Runs `tsc --noEmit`.
- `npm run lint:rules` — Validates `firestore.rules` with `@firebase/eslint-plugin-security-rules`.
- `npm test` — Runs Vitest unit tests.

## Administrator Access & Bootstrap

The verified project owner email (`greeshmareddy3016@gmail.com` with `email_verified == true`, e.g. via Google Sign-In) is bootstrapped as an operational **Admin Portal** (`/admin`) administrator in `firestore.rules`, `storage.rules`, and `AuthContext.tsx`. Restricted confidential grievances remain segregated from normal admin access.

Public signups never become administrators automatically. To grant additional admins or roles via Firestore directly:

1. Sign in once with the target Google or Email/Password account.
2. Copy its Firebase Authentication **UID** from **Profile & Role** (or Firebase Console → Authentication).
3. Open Firebase Console → project `stone-racer-vc43l` → Firestore Database `ai-studio-2421e9fb-9996-4cb1-b7aa-55108bbc22d1`.
4. Create collection `userRoles` and add a document whose ID is that exact UID with fields:
   - `role`: `"admin"` (string)
   - `approved`: `true` (boolean)
   - `approvedBy`: `"console-bootstrap"` (string)
   - `createdAt`: current server timestamp
   - `updatedAt`: current server timestamp
5. Sign out and sign back in. Use **Admin Portal** (`/admin`) to watch submitted operational problems and live progress, configure verified departments, locations, generic categories, SLA targets, and approve faculty/staff/officer roles.

## Manual Owner Setup Still Required

1. **Enable Email/Password Auth provider** (if desired) in Firebase Console → Authentication → Sign-in method. Google sign-in is configured automatically by the AI Studio Firebase provisioning step.
2. **Enable Firebase Storage** in Firebase Console if not already active, then deploy `storage.rules`.
3. **Deploy Firestore indexes** from `firestore.indexes.json` (`firebase deploy --only firestore:indexes`) so the live Admin Portal feed query (`visibility == 'operational'`, ordered by `createdAt desc`) runs smoothly.
4. **Confirm campus photo permissions** with AITS Kadapa administration (see `public/images/aits-kadapa/ATTRIBUTION.md`).
5. **Optional Gemini AI secret:** Add `GEMINI_API_KEY` in AI Studio **Settings → Secrets** to enable optional category/rewrite/trend suggestions for non-sensitive operational reports.

## Known Limitations

- External email/SMS/push notifications are not configured; notifications are in-app Firestore records only.
- Firebase Emulator Suite tests require Java and the Firebase CLI and could not execute in this container.
- The database starts empty with zero seeded demo data.
