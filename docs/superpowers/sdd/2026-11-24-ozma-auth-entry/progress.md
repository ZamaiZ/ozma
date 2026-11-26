# SDD ledger — plan: docs/superpowers/plans/2026-11-24-ozma-auth-entry.md

## Rulings

- Ruling: execute no workspace atual — `git` is explicitly forbidden; the user authorized implementation in this session — no isolated worktree/commit.
- Ruling: omit automated tests and all prohibited verification commands — repository instructions forbid tests/build/lint/typecheck — no automated regression signal in this session.
- Ruling: use server-only Supabase client with publishable key and HttpOnly cookie — user requires all calls through Next and per-user isolation — validate SSR cookie handling through code review only.
- Ruling: create no public data tables — user limited this release to Auth, home, and 404 — ownership RLS policies are specified for future domain data, not executed now.
- Ruling: use the existing shadcn `Switch` for theme control — the prior combobox did not fit the requested interaction — light/dark is indicated with Sun/Moon and keyboard state.
- Ruling: use the View Transitions API for the theme wipe — user asked for a fluid reveal from the control to the screen corners — 800 ms reveal and 480 ms switch travel, with instant fallback for reduced motion or unsupported browsers.
- Correction: dark-mode thumb traveled outside its track because the shadcn checked-state `translate-x` utility stacked with the theme CSS `transform` — the theme selector now opts out of the primitive's automatic thumb positioning, leaving one travel source.

## Progress

- Task 1: complete — local Supabase configuration, server environment validation, SSR client, cookie policy and Next 16 proxy.
- Task 2: complete — login, signup, email confirmation, resend, recovery, password update, callback and local logout.
- Task 3: complete — responsive auth pages, shadcn forms, Manrope, theme switch and radial theme transition.
- Task 4: complete — server-protected personalized empty home.
- Task 5: complete — custom 404, sequential digits, viewport reveals, ambient motion and reduced-motion behavior.
- Task 6: complete by source review — routes/security/data flow and setup needs recorded; prohibited validation commands were not run.

## Local setup and production handoff

- Copy `.env.example` to `.env.local`; fill `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` using the local Supabase CLI output, and keep `SITE_URL=http://localhost:3000`.
- The local Auth config requires email confirmation. Development emails are captured by the local Supabase mail UI on port `45424`.
- Vercel Production needs server-only `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SITE_URL`. Add `${SITE_URL}/auth/callback` to the remote Supabase redirect allowlist and configure SMTP before sending real confirmation/recovery email.
- Do not point Vercel Preview at the production Supabase project. Real Preview auth requires a separate staging project.
- No RLS migration was applied because this phase creates no product tables. Future user-owned tables must use `user_id` and `auth.uid() = user_id` in `USING` and `WITH CHECK` policies.

## Review and limitations

- No browser Supabase client, `NEXT_PUBLIC_*` Supabase variables, service-role key, profile table or training data was added.
- Login errors remain generic; signup confirmation, resend and password recovery avoid distinguishing known from unknown e-mail addresses.
- The local visual preview could not be opened: a stale Next development lock reported PID `16976`, while ports `3000` and `3010` had no listener. No running process was stopped.
- No test, build, lint, typecheck or Git command was run. Dependency installation reported the existing `@tanstack/zod-form-adapter` peer expectation for Zod 3 while this app uses Zod 4; that unrelated adapter was not changed.
