# Fieldline — Telecom Contractor Ops Platform

Phase 1 scaffold: React 19 + TypeScript + Tailwind v4 + Supabase, offline-first
via IndexedDB (Dexie).

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your Supabase project URL + anon key
```

Then run the schema migration: open the Supabase SQL editor and paste in
`supabase/schema.sql` (or `supabase db push` if you're using the CLI).

```bash
npm run dev
```

## What's built (Phase 1 + start of Phase 2)

- **Employees, Teams, Projects** — full CRUD, offline-first
- **Attendance** — GPS geofenced clock-in against a project's registered
  coordinates, with a manual fallback (+ required reason) for underground or
  low-signal sites. Works fully offline.
- **Offline sync engine** (`src/db/sync.ts`, `src/db/localDb.ts`) — every
  write lands in IndexedDB first and is queued; a background process pushes
  to Supabase on reconnect, in order, one at a time, so failed writes don't
  get reordered. The header's signal-bar indicator shows sync state.
- **Tools & PPE** — full tool asset register with issue/return workflow
  (tracks condition on both ends), a configurable PPE catalog (per-role
  requirements), a PPE issue register, and a compliance banner that flags
  any active employee missing a required item or holding an expired one.
- **Petty cash** — open a float per team/project, submit expenses against it,
  admin approve/reject, running balance computed from approved transactions.
  Receipt photo upload isn't wired up yet (`receipt_url` column exists, no
  upload UI).
- **Job cards** — 4-tab field service report (customer info, equipment
  details, fault/work report, customer acceptance with on-device signature).
  Save persists offline-first like everything else; Print uses the browser's
  print dialog with a clean print-only layout; Share opens either a `mailto:`
  draft or a `wa.me` WhatsApp link pre-filled with a plain-text summary —
  both are just OS-level handoffs, not integrations, so whatever mail/WhatsApp
  client is set as default on the device takes over from there.
- **Stub pages** for Payroll/Advances, Invoicing — routed, styled, not yet
  functional.
- **Auth** — Supabase email/password sign in and sign up, gating all routes.
  On first sign-up, an `employees` row is auto-created for that user with
  role `field` (see "Bootstrapping the first admin" below).

## Bootstrapping the first admin

RLS requires every authenticated user to have a matching row in `employees`
before they can do much of anything. New sign-ups get one created
automatically, but it defaults to role `field`. To make yourself the first
admin:

1. Sign up in the app once (creates your `auth.users` row + a `field`-role
   `employees` row).
2. In the Supabase dashboard, go to **Table Editor → employees**, find your
   row (matched by email you can cross-reference in **Authentication →
   Users**), and change `role` to `admin`.
3. Refresh the app.

After that, promoting further admins/supervisors can be done from within the
app once an Employees "edit role" action exists (not built yet — currently
Employees.tsx only supports adding new employees, not editing existing ones).

## Still to build

1. **Overtime calculation** from attendance records + advance requests with
   on-device signature capture — `src/components/SignatureCapture.tsx` is
   already built and used by Job Cards, so the advance request form reuses
   it directly rather than wiring `signature_pad` up again from scratch
2. **Payroll export** — CSV/Excel in whatever format your payroll system needs
3. **Invoicing**
4. **Role management UI** — editing an existing employee's role/active status
   from within the app (currently a Supabase table-editor manual step)
5. **Receipt photo upload** for petty cash expenses

## Known issue: auto-create-on-signup is unreliable

New sign-ups are supposed to get an `employees` row created automatically
(see `useEnsureEmployeeRecord.ts`), but this has been failing silently for
at least one account — the row simply never appears. Workaround in use for
now: manually insert the row via the Supabase SQL editor:

```sql
insert into employees (user_id, name, phone, role, hire_date, active)
values ('<user-uid-from-auth-users>', 'Employee Name', '', 'field', current_date, true);
```

Root cause not yet diagnosed — check the browser console for a
`[bootstrap] could not create employee row` warning on a fresh sign-up to
find the actual error when this gets picked back up.

## Open decisions that affect the schema

See the bottom of `supabase/schema.sql` and the original spec doc for the
RLS policy gaps — specifically: whether petty cash/advance approvals can
happen offline, and whether field employees get individual logins or are
managed entirely by their supervisor.

Note: right now only `admin`-role users can approve/reject petty cash
transactions (both in the UI and in RLS) — team leads/supervisors can submit
expenses but not approve their own team's. If supervisors should be able to
approve within some limit, that needs a policy + UI change.

## Architecture notes

- **Never read from Supabase directly in a component.** Always read from
  `src/db/localDb.ts` (Dexie) via `useLiveQuery`. Writes go through
  `queueWrite()` in `src/db/sync.ts`, which handles both the local write and
  the sync queue.
- Conflict policy is last-write-wins with a full audit trail — records are
  never overwritten in place from the sync engine's perspective, which
  matters for petty cash and attendance disputes.
- **Pull sync**: `pullAll()` in `src/db/sync.ts` refreshes localDb from
  Supabase — runs on sign-in, every 30s, and on regaining connectivity. This
  is what makes the app usable across multiple devices/users: without it,
  each browser's IndexedDB would be its own silo. Current limitation: pull
  is additive only (`bulkPut`) and doesn't propagate deletions — a record
  removed on one device won't disappear on another until a soft-delete
  column (e.g. `deleted_at`) is added. Fine for now since nothing in the app
  hard-deletes records yet.
