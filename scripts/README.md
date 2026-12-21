# Safe Bootstrap Helpers

Fix My Campus intentionally omits any hardcoded admin seed script, static password, or embedded service-account JSON.

To grant the first administrator role safely on project `stone-racer-vc43l` / database `ai-studio-2421e9fb-9996-4cb1-b7aa-55108bbc22d1`:

1. Create and sign in with your real account via Firebase Authentication.
2. Copy the account's UID from `/profile` or Firebase Console → Authentication.
3. In Firestore Console, create document `userRoles/<YOUR_UID>`:

```json
{
  "role": "admin",
  "approved": true,
  "approvedBy": "console-bootstrap",
  "createdAt": "<SERVER_TIMESTAMP>",
  "updatedAt": "<SERVER_TIMESTAMP>"
}
```

4. Sign out and sign back in to refresh role access.
