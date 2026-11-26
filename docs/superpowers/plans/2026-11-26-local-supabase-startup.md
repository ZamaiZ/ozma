# Local Supabase Startup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore Ozma's host port publication and keep both local Supabase projects available when Docker starts.

**Architecture:** Keep `supabase/config.toml` and the Supabase CLI as the source of truth. Reconcile only Ozma, preserve volumes, and rely on Docker's existing `unless-stopped` restart policy.

**Tech Stack:** Supabase CLI, Docker Desktop, TOML.

**Spec:** `docs/superpowers/specs/2026-11-26-local-supabase-startup-design.md`

## Global Constraints

- Do not run `git`, tests, lint, typecheck, or build.
- Do not use `supabase stop --all` or `--no-backup`.
- Keep Ozma ports `45421` (API), `45422` (database), and `45423` (Studio); keep Tavvi's currently published ports.

## Review Focus

- Ozma's Studio API URL must include its custom API port `45421`.
- Ozma's Docker endpoint must actually publish the configured ports, not only retain them in `HostConfig.PortBindings`.
- Restart policy should apply to each running service container in both stacks.
- Tavvi Vector's restart loop should be diagnosed separately and must not trigger deletion of project data.

---

### Task 1: Correct and reconcile Ozma configuration

**Files:**
- Modify: `supabase/config.toml`, `[studio].api_url`

- [x] Set the Ozma API/DB/shadow/Studio/mail ports to `45421`/`45422`/`45420`/`45423`/`45424` (SMTP `45425`) and set `studio.api_url = "http://127.0.0.1:45421"`.
- [x] Run `npx --yes supabase stop` followed by `npx --yes supabase start` from the Ozma project directory; the stop preserved the local backup.
- [x] Confirm the resulting Ozma Studio, API, and database host port mappings using Docker inspection.

### Task 2: Confirm startup policies and inspect Tavvi Vector

**Files:**
- No additional project configuration expected.

- [x] Inspect restart policies for all active `ozma` and `tavvi-app` Supabase containers; set both Edge Runtime containers to `unless-stopped` and document that CLI recreation resets this for Edge Runtime.
- [x] Read the recent `supabase_vector_tavvi-app` logs. It cannot reach `host.docker.internal:2375`; leave Docker's unauthenticated API unexposed.
- [x] Confirm the published Tavvi Studio/API ports remain `54323` and `54321`.

### Task 3: Verify local availability and startup readiness

**Files:**
- No additional project configuration expected.

- [x] Confirm `supabase status`, key/URL alignment, and effective Docker port mappings for Ozma and Tavvi.
- [x] Request both projects' local Studio and API endpoints; all returned HTTP `200`.
- [x] Configure Docker Desktop to start at this user's Windows sign-in and keep current containers at `unless-stopped`; no scheduled task is needed.
