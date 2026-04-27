# Fix Note Generation 500 Error

## What & Why
Note generation is broken due to two bugs in the advanced transcription endpoint that cause a 500 error every time a note is created.

## Done looks like
- Creating a note completes successfully and the generated SOAP note is returned to the user without error
- No 500 errors on `POST /api/transcriptions/advanced`

## Out of scope
- Changes to the SOAP note content or AI generation logic

## Tasks
1. **Fix `soapNoteId` scope bug** — Move the `soapNoteId` variable declaration outside the `if (result.soapNote)` block in the `/api/transcriptions/advanced` route (around line 5933 of `server/routes.ts`) so it is in scope when used in `res.json({ ...result, soapNoteId })` at line 5974. Right now it throws `ReferenceError: soapNoteId is not defined` and returns a 500 to the client.

2. **Add missing storage methods to the interface** — `storage.getClinicSettings` and `storage.getUserById` are called in `server/services/advanced-ai-scribe.ts` and `server/routes.ts` but are absent from the storage interface (`server/storage.ts` re-exports from `db-storage.ts`). Add these methods to the `IStorage` interface so the calls resolve correctly at runtime.

## Relevant files
- `server/routes.ts:5868-5979`
- `server/services/advanced-ai-scribe.ts:80-94`
- `server/storage.ts`
- `server/db-storage.ts`
- `server/firebase-storage.ts`
