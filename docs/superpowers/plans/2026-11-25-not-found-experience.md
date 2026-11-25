# Ozma 404 Entrance Experience Implementation Plan

> **For agentic workers:** Execute this plan inline in the current workspace using superpowers:executing-plans. The user authorized implementation in this session. Do not add or run tests.

**Goal:** Turn the Ozma 404 entrance into a short, sequential experience that evokes a lost path resolving into clear guidance.

**Architecture:** Keep the root not-found route a server component. Replace its generic reveal wrappers with page-local animation targets and put all 404-specific layout, motion, responsive, and reduced-motion rules in `app/not-found.module.css`. Keep only genuinely shared styles in `app/globals.css`.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, CSS keyframes and custom properties, existing Ozma theme tokens.

**Spec:** docs/superpowers/specs/2026-11-25-not-found-experience-design.md

## Global Constraints

- Preserve the current Portuguese copy, links, theme selector, logos, footer, semantic 404 label, and mobile ordering.
- Animate the digits with distinct coordinated gestures and the orbital mark as a second visual anchor; keep copy fully opaque, translation-only, short, and controls available throughout.
- Use existing theme tokens and keep all animation rules local to the 404 page.
- Add no dependency or shared motion changes.
- Force all animated targets into their visible final state under `prefers-reduced-motion: reduce`.
- Do not execute `git`, `typecheck`, `build`, `lint`, or `test`; do not add tests.

## Review Focus

These are source-review conditions, not automated tests, per the no-tests constraint.

- The 404 remains correctly labeled to assistive technology and the decorative art stays hidden from it.
- The primary and secondary links remain visible, keyboard-focusable, and usable before the sequence finishes.
- The page uses semantic theme tokens in light and dark modes, with enough contrast for the copy.
- The mobile illustration order and small-screen page flow remain intact without clipping the ambient field or content.
- Reduced-motion rules disable entrance and ambient animations and leave every target fully visible.

---

### Task 1: Extract and scope the 404 styles

**Files:**
- Modify: `app/not-found.tsx`
- Create: `app/not-found.module.css`
- Modify: `app/globals.css` to remove page-only rules and keep shared selectors scoped to their remaining consumers

**Interfaces:**
- Consumes: existing theme and typography tokens, plus shared `auth-eyebrow`, `auth-text-link`, and button styles.
- Produces: colocated CSS Module classes for the route layout, details group, digits, orbital elements, and mark.
- Preserves: the existing 404 aria-label, hidden decorative visual, hrefs, theme selector, text, and page structure.

- [x] Move all 404-specific layout, type, actions, decoration, responsive rules, keyframes, and reduced-motion rules into `app/not-found.module.css`.
- [x] Remove 404-only selectors from `app/globals.css`, retaining the shared auth and home rules for their remaining consumers.
- [x] Remove `RevealGroup` and `RevealItem`; import the CSS Module and bind its classes to semantic page elements.
- [x] Keep the visual container explicitly `aria-hidden="true"` and retain the accessible “Erro 404” text, links, copy, header, and footer.
- [x] Review selectors and source manually against the spec's five review conditions; do not run prohibited commands.
- [x] Check narrow mobile layout dimensions and reduce its vertical margins after finding a 6 px overflow at 375×812.
