# Scrollbar Styling and Theme Reveal Implementation Plan

> **For agentic workers:** Execute this plan inline in the current workspace. The user authorized typecheck and a direct push to master. Do not add or run tests.

**Goal:** Give native scrollbars a theme-aware, cross-browser Ozma treatment and anchor every theme reveal to the rendered selector.

**Architecture:** Add global CSS scrollbar styling from existing theme tokens, with standards-based properties, a legacy WebKit fallback, and coarse-pointer sizing. Reuse the existing theme transition function and pass it a shared selector anchor for keyboard and hotkey input while preserving pointer coordinates and off-screen positions.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, TypeScript, CSS custom properties, next-themes, browser View Transitions API.

**Spec:** docs/superpowers/specs/2026-11-24-scrollbar-theme-reveal-design.md

## Global Constraints

- Keep native wheel, trackpad, keyboard, and touch scrolling.
- Add no scroll runtime or other dependency.
- Keep a transparent scrollbar track and a primary-color thumb; use thin width for fine pointers and platform width for coarse pointers.
- Preserve off-screen selector coordinates and calculate the reveal radius through the farthest viewport corner.
- Keep current reduced-motion and unsupported-View-Transition fallbacks.
- Do not add or run tests.
- Run pnpm typecheck, fix relevant errors, and publish the scoped changes directly to master.

## Review Focus

These are source-review conditions, not automated tests, per the no-tests constraint.

- Standard scrollbar properties apply to the root viewport and nested scroll containers; the older WebKit fallback is isolated behind feature detection.
- Coarse-pointer rules preserve the platform scrollbar width and native touch scrolling.
- Theme colors follow both root theme palettes without hard-coded route-specific colors.
- Pointer activation uses the event point; keyboard and hotkey activation use the selector center.
- An off-screen selector remains the origin and its computed circle reaches every viewport corner; no-selector and reduced-motion fallbacks remain intact.

---

### Task 1: Add global theme-aware scrollbar styling

**Files:**
- Modify: app/globals.css

**Interfaces:**
- Consumes: existing --primary, --background, and theme class/color-scheme tokens.
- Produces: standards-based colors and width for all scroll containers, stable root gutter where supported, and a legacy WebKit fallback.

- [x] Use the existing primary theme color for the thumb and keep the track transparent.
- [x] Apply scrollbar-color and scrollbar-width to the root and nested scroll containers.
- [x] Retain platform width for coarse pointers and use thin width for fine pointers.
- [x] Add scrollbar-gutter: stable to the root only when supported.
- [x] Add rounded WebKit thumb styling under a feature query that only targets browsers without standard scrollbar-color support.
- [x] Inspect declarations for unsupported-property fallback, reduced touch target, and theme token consistency.

### Task 2: Unify theme transition origins

**Files:**
- Modify: components/theme-transition.ts
- Modify: components/theme-selector.tsx
- Modify: components/theme-provider.tsx

**Interfaces:**
- Produces: getThemeTransitionAnchor(element: Pick<HTMLElement, "getBoundingClientRect">): ThemeTransitionAnchor and getThemeSelectorAnchor(): ThemeTransitionAnchor | undefined, plus a data-theme-selector marker on the rendered switch.
- Consumes: the existing ThemeTransitionAnchor { x, y } contract for transitionTheme.

- [x] Simplify ThemeTransitionAnchor to viewport-relative x/y coordinates and add the shared bounding-box-center helper.
- [x] Mark the ThemeSelector switch and keep pointer activation anchored to event.clientX/event.clientY.
- [x] Use the helper for keyboard activation and for the selector found by the global hotkey.
- [x] Choose a rendered selector even when it is off-screen; use the viewport center only when none is rendered.
- [x] Remove origin clamping and compute the radius as the distance to the farthest viewport corner.
- [x] Preserve existing transition timing, blur, reduced-motion handling, theme update, and no-API fallback.
- [x] Inspect all input paths and ensure the selector thumb state still updates in the same theme change.

### Task 3: Typecheck and publish

**Files:**
- Review: app/globals.css
- Review: components/theme-transition.ts
- Review: components/theme-selector.tsx
- Review: components/theme-provider.tsx
- Review: docs/superpowers/specs/2026-11-24-scrollbar-theme-reveal-design.md
- Review: docs/superpowers/plans/2026-11-24-scrollbar-theme-reveal.md

- [x] Run pnpm typecheck and read the complete output.
- [x] Fix typecheck errors caused by this change; none were reported. Do not add tests or run unrelated commands.
- [x] Review the scoped diff and current branch status so no unrelated files are included.
- [x] Commit the spec, plan, and implementation changes on master with a focused message.
- [x] Push master to origin and confirm the push result.

**Typecheck result:** pnpm typecheck completed with exit code 0. No tests were added or run.
