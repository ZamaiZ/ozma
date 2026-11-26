# Local Supabase Startup Design

## Intent

Make the local Ozma Studio and API reachable, keep the Ozma and Tavvi Supabase projects available after Docker Desktop starts, and identify the separate Tavvi Vector restart loop.

## Goals

- Publish Ozma Studio at `http://127.0.0.1:45423` and its API at `http://127.0.0.1:45421`.
- Keep Tavvi's existing local port assignments intact.
- Preserve local database volumes while reconciling the Ozma stack.
- Use each project's Supabase CLI configuration and Docker restart policies.

## Non-goals and constraints

- Do not run git, tests, lint, typecheck, or build commands.
- Do not delete Supabase volumes or stop all local projects.
- Do not introduce a second Compose definition or a scheduled start task unless Docker restart policies prove insufficient.

## Approaches

- **Supabase CLI (selected):** Treat `supabase/config.toml` as the source of truth, correct the Studio API URL, and reconcile only Ozma through `supabase stop` and `supabase start`. The observed containers already use `unless-stopped`; retain that policy.
- **Custom Compose or scheduled task:** Re-declare the generated services or invoke the CLI at login. This duplicates configuration and is unnecessary unless the existing restart policy fails after the port mappings are repaired.

## Design

Set `studio.api_url` to `http://127.0.0.1:45421`, matching Ozma's configured API port. Windows reserves TCP `55400–55499` and uses dynamic ports starting at `49152`; use the checked-free `45420–45425` range. Reconcile only the Ozma stack with the Supabase CLI, without `--no-backup` or `--all`, then inspect effective host port mappings. Set all current containers to `unless-stopped`; reapply that policy to Edge Runtime after a future CLI recreation because the CLI creates it with `restart=no`. Tavvi Vector still cannot reach Docker's HTTP API on port `2375`; keep this separate from Studio/API access and do not expose the unauthenticated daemon.

## Operational acceptance

- Ozma Studio and API ports are published on the Windows host.
- Tavvi's Studio and API ports remain published.
- Docker containers for both projects use a restart policy that brings them back when the Docker daemon starts, provided they were not manually stopped.
- No local data volumes are deleted.
