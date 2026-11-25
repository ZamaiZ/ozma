# Skeleton Diffuso e Exemplo Admin — Implementation Plan

> **For agentic workers:** Follow this plan in the current session and track the checkboxes as work completes.

**Goal:** Replace the gray pulsing skeleton with a restrained diffused gradient animation, emphasize it in dark mode, and show a live preview on `/admin`.

**Architecture:** Keep the `Skeleton` API unchanged and implement its clipped diffused gradient in a CSS Module pseudo-element. Move the repeating light continuously to the right with linear easing and a fixed `0.8s` duration. Put the admin preview presentation in a separate CSS Module and let both preview and skeleton follow the global theme.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, Tailwind CSS 4, CSS Modules, global theme tokens.

**Spec:** `docs/superpowers/specs/2026-11-25-skeleton-diffused-gradient-design.md`

## Global Constraints

- Preserve the `Skeleton` component API and its caller-controlled dimensions and rounding.
- Use existing Ozma color tokens; make the dark-mode accent more luminous but restrained.
- Use CSS Modules for component presentation and animation; keep the flow static under `prefers-reduced-motion`.
- Do not add dependencies or automated tests.
- Do not run `git`, `typecheck`, `build`, `lint`, or `test`.

## Review Focus

- Reduced motion: the gradient is static when `prefers-reduced-motion: reduce` is active.
- Flow motion: the light moves continuously to the right with linear easing, without a visible reset, pause, reversal, spiral, or scale pulse; it uses `0.8s` duration.
- Dark theme: the lime light is clear and travels over the mineral base without becoming neon or washing out the skeleton.
- Light theme: the full preview follows the global theme, while the gradient stays low contrast against the page.
- Custom shape and dimensions: `className` continues to set widths, heights, and radii.
- Admin preview: the sample follows the active theme, fits small screens, reads as a visual preview, and does not interfere with catalog management.

---

### Task 1: Diffused Skeleton Surface

**Files:**
- Modify: `components/ui/skeleton.tsx`
- Create: `components/ui/skeleton.module.css`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: existing theme tokens `--muted`, `--brand-mineral`, and `--brand-lime`.
- Produces: the locally scoped `.skeleton` class, `skeleton-flow` keyframes, and reduced-motion fallback.

- [x] Replace `animate-pulse bg-muted` with the local CSS Module class and token-based surface; preserve `rounded-md`, `className`, `data-slot`, and forwarded div props.
- [x] Define component-scoped theme values and a clipped diffused gradient layer in `skeleton.module.css`; move it continuously to the right for exactly `0.8s` with a seamless repeated cycle.
- [x] Keep the flow static under `prefers-reduced-motion` in the module and remove skeleton-specific rules and tokens from `app/globals.css`.
- [x] Review theme variants, inherited shape utilities, and confirm the motion path has no horizontal sweep or layout change.

### Task 2: Admin Loading Preview

**Files:**
- Modify: `components/catalog/catalog-view.tsx`
- Create: `components/catalog/admin-skeleton-preview.module.css`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: the public `Skeleton` component and global theme tokens.
- Produces: an admin-only `AdminSkeletonPreview` section in `AdminCatalogView` with a compact catalog loading composition.

- [x] Add a small preview section after the catalog manager, using `Skeleton` for a catalog heading, group rows, and icon placeholders.
- [x] Style the preview in `admin-skeleton-preview.module.css` with active-theme surfaces and concise explanatory copy; let the app's dark tokens provide the brighter mineral/lime treatment.
- [x] Add responsive styles so the preview stacks cleanly on narrow screens and the loading sample is exposed as a labeled visual example to assistive technology.
- [x] Remove preview-specific rules from `app/globals.css` and review the page structure to confirm the preview is admin-only and leaves catalog creation and the existing catalog listing intact.

## Final Review

- Independent static review: widened the light range in dark mode; the CSS Module separation, theme-following preview, and reduced-motion handling had no reported issues.
- Minor deferred: the always-visible admin preview has no local pause control. Its continuous motion is intentional for the live sample; users who prefer reduced motion receive a static sample. Cost if this is wrong: the preview may distract while the admin page is open.
- Visual confirmation of the final rightward flow was not captured after the last CSS Module change.
