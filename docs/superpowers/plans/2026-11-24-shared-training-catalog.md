# Shared Training Catalog Implementation Plan

> **For agentic workers:** Execute tasks inline in this session. Project instructions prohibit git, tests, typecheck, build, and lint commands. Do not apply the database migration.

**Goal:** Build a shared exercise catalog with a single Admin assigned on first email confirmation, authenticated Broadcast updates, and production confirmation redirects.

**Architecture:** A transactional Supabase migration owns the singleton Admin identity, catalog tables, RLS, confirmation trigger, and private Broadcast policy. Next.js server data functions and Server Actions enforce the Admin boundary again, while App Router pages render the shared catalog and Admin forms. A short-lived token endpoint lets the browser authenticate private Realtime without making the existing HttpOnly session cookie readable.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, Supabase Auth/SSR/Realtime, Postgres SQL, Zod, existing Ozma design tokens.

**Spec:** `docs/superpowers/specs/2026-11-24-shared-training-catalog.md`

## Global Constraints

- Never execute `git`, `typecheck`, `build`, `lint`, or `test` commands.
- Do not add or run tests.
- Create the SQL migration artifact, but do not run a migration command or deploy.
- Keep the auth cookie `HttpOnly`; do not expose a service-role key.
- Only the first confirmed email gets the singleton Admin association.

## Review Focus

- Two simultaneous first confirmations must not create two Admins; enforce this with the singleton primary key and conflict handling.
- A later user must not be able to claim, edit, delete, or reopen the Admin slot through Data API, Server Action, or RPC.
- A normal user must not write to catalog tables by calling a Server Action directly; verify authorization both in the data layer and RLS.
- Anonymous clients must not subscribe to the private catalog Broadcast topic.
- A session token used by Realtime must be short-lived, non-cacheable, and never include a refresh token.
- Confirmation redirects on Vercel must use the canonical Vercel production domain and a configured Supabase redirect.

---

### Task 1: Write the Supabase migration

**Files:**
- Create: `supabase/migrations/20261124120000_shared_training_catalog.sql`

- [x] Create the singleton Admin table, first-confirmed-user trigger, and existing-confirmed-user backfill.
- [x] Add `is_platform_admin()` as a restricted `SECURITY DEFINER` check based only on `auth.uid()`.
- [x] Create global `muscle_groups` and `exercises` tables with normalized unique indexes and a restrictive exercise-to-group foreign key.
- [x] Enable RLS and grant authenticated read access; permit catalog inserts only when `is_platform_admin()` is true.
- [x] Add private Broadcast triggers for both tables and a `realtime.messages` receive policy scoped to the exact global topic.
- [x] Revoke client execution of trigger functions and all client writes to the Admin identity table.

### Task 2: Preserve SSR auth and configure the production URL

**Files:**
- Modify: `lib/supabase/config.ts`
- Create: `lib/supabase/browser.ts`
- Create: `app/api/realtime/access-token/route.ts`
- Modify: `.env.example`
- Modify: `.env.local` without printing other environment values
- Modify: `supabase/config.toml`

- [x] Resolve the canonical production origin from Vercel's production host when deployed; use the configured site URL locally.
- [x] Create a browser Supabase client with persistence disabled and a cached `accessToken` callback that requests the current short-lived token from the same-origin route.
- [x] Validate the session server-side before returning an access token; respond with `no-store` headers and never return refresh tokens.
- [x] Set the local app URL to `https://ozma-app-mocha.vercel.app`; add the exact callback and local development redirects to local Supabase config.
- [x] Pass only the public Supabase URL and publishable key from Server Components to the Realtime client; do not add or expose a service key.

### Task 3: Add catalog data access and protected mutations

**Files:**
- Create: `features/catalog/schema.ts`
- Create: `features/catalog/state.ts`
- Create: `features/catalog/server.ts`
- Create: `app/actions/catalog.ts`

- [x] Add server-only reads for groups and exercises using the authenticated Supabase SSR client.
- [x] Add a reusable verified Admin check using `auth.getClaims()` plus `is_platform_admin()`.
- [x] Validate group and exercise creation with Zod; reject duplicates, missing groups, unauthenticated callers, and non-admin callers.
- [x] Revalidate `/` and `/admin` after successful inserts.

### Task 4: Build catalog, Admin, and Broadcast screens

**Files:**
- Modify: `app/page.tsx`
- Create: `app/admin/page.tsx`
- Create: `components/catalog/catalog-realtime-provider.tsx`
- Create: `components/catalog/catalog-view.tsx`
- Create: `components/catalog/catalog-manager.tsx`
- Modify: `app/globals.css`

- [x] Route the first confirmed Admin to `/admin`; render the catalog for other authenticated users.
- [x] Protect direct `/admin` access in the page and every mutation independently.
- [x] Render global exercises grouped by muscle group; show clear empty and connection states.
- [x] Add accessible forms to create muscle groups and exercises with inline validation and mutation feedback.
- [x] Subscribe to the private topic with the short-lived token callback; refresh server-rendered catalog data on changes and reconnects.
- [x] Reuse existing Ozma colors, typography, motion conventions, and responsive patterns.

### Task 5: Manual source review

**Files:**
- Review all files created or modified above; do not run prohibited commands.

- [x] Read the migration, auth/token path, Server Actions, and pages manually for the Review Focus cases.
- [x] Confirm no migration, test, build, lint, typecheck, or git command was executed.
- [x] Report the remaining hosted Supabase URL Configuration action; do not claim the production email redirect is live until that dashboard setting is updated.
