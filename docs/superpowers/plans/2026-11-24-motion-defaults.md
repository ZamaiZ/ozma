# Motion Defaults Implementation Plan

> **For agentic workers:** Execute this plan inline in the current workspace. Project instructions prohibit `git`, tests, build, lint, and typecheck commands; use manual review and source inspection.

**Goal:** Establish shared Motion defaults for sequenced page entrances and one-time scroll reveals, then apply them to the current overlay playground.

**Architecture:** A client provider supplies Motion's reduced-motion policy and a reduced feature bundle. Shared `RevealGroup` and `RevealItem` primitives define the visual defaults and per-item viewport behavior; the existing server root layout remains a server component.

**Tech Stack:** Next.js 16 App Router, React 19, `motion@14.14.0`, TypeScript, Tailwind CSS 4.

**Spec:** `docs/superpowers/specs/2026-11-24-motion-defaults-design.md`

## Global Constraints

- Use the installed `motion@14.14.0` dependency; do not install another animation package.
- Standard entrance: opacity plus `10px` vertical offset, `280ms`, ease `[0.22, 1, 0.36, 1]`.
- Stagger interval is `70ms`, capped at four slots; viewport items reveal once with `amount: 0.12`.
- Reduced motion removes vertical movement and stagger delay, with an opacity fade no longer than `160ms`.
- Keep focusable children visible as soon as keyboard focus enters a reveal item.
- Preserve current Base UI overlay open/close behavior and `tw-animate-css` references.
- Do not run `git`, tests, build, lint, or typecheck; do not add tests.

## Review Focus

These are manual review conditions, not automated tests, per the project instructions.

- Reduced-motion preference: reveal has no vertical travel or sequence delay; check the shared hook and provider policy.
- Keyboard focus: tabbing to a control inside a not-yet-revealed card makes that card visible immediately; check `RevealItem` focus handling.
- Long card grid: each card waits for its own viewport entry and delay stays bounded; check the playground grid wiring.
- Semantic lists: animated status and domain rows remain `<li>` elements directly under their lists; check the `as="li"` path.
- Existing overlays: opening dialogs, sheets, popovers, and menus retains their current Base UI state animations; check that the pilot wraps only the page cards.

---

### Task 1: Add shared Motion defaults

**Files:**
- Create: `components/motion/motion-provider.tsx`
- Create: `components/motion/tokens.ts`
- Create: `components/motion/reveal.tsx`
- Modify: `app/layout.tsx`

**Interfaces:**
- `MotionProvider({ children })` applies `LazyMotion`/`MotionConfig` once around the app content.
- `RevealGroup({ children, mode, staggerMs, maxSlots })` provides per-child sequence metadata without adding a DOM wrapper.
- `RevealItem({ children, as, className, delayMs })` applies the shared opacity/offset/viewport behavior and reveals immediately on focus.

- [x] Add a client provider using `LazyMotion` with `domAnimation` and `MotionConfig reducedMotion="user"`; keep `MotionConfig` as a policy/default, not an auto-animate switch.
- [x] Define shared duration, easing, offset, stagger, slot-count, and viewport tokens in `components/motion/tokens.ts`; have both provider and reveal primitives consume them.
- [x] Define `RevealGroup` sequence metadata: `sequence` uses each direct child's index; `viewport` bounds the delay by repeating at most four slots.
- [x] Define `RevealItem` with supported `div`, `li`, and `article` wrappers; use `whileInView`, `viewport={{ once: true, amount: 0.12 }}`, and the exact spec defaults.
- [x] Use `useReducedMotion` to remove y-offset and stagger delay and shorten opacity duration to `160ms`; use focus capture to make descendants visible without waiting for the sequence.
- [x] Wrap `{children}` in the root layout with `MotionProvider` without adding `"use client"` to `app/layout.tsx`.
- [x] Inspect the provider and primitives against the interface and manual-review conditions in the spec; no automated checks were run.

### Task 2: Apply the defaults to the playground

**Files:**
- Modify: `components/overlay-playground.tsx`

**Interfaces:**
- Consumes: `RevealGroup` and `RevealItem` from Task 1.
- Produces: the only current page using the shared sequence and scroll-reveal defaults.

- [x] Sequence the hero eyebrow, title, description, and responsive-sheet note in one short `sequence` group; reveal the theme selector with the same shared primitive.
- [x] Reveal status and domain rows as separate bounded `viewport` groups, using `as="li"` so list semantics stay valid.
- [x] Wrap each overlay demo card in an independently observed `RevealItem` inside one `viewport` group; keep the NavigationMenu card's existing grid spans on the motion wrapper.
- [x] Leave dialog, sheet, drawer, menu, popover, and tooltip portal content outside page-reveal wrappers so Base UI owns those transitions.
- [x] Review the changed JSX and compare all five manual-review conditions in the plan. Reduced-motion and focus behavior were verified from source, not emulated in the browser.

### Task 3: Manual visual review and final inspection

**Files:**
- Review: `app/layout.tsx`
- Review: `components/motion/motion-provider.tsx`
- Review: `components/motion/tokens.ts`
- Review: `components/motion/reveal.tsx`
- Review: `components/overlay-playground.tsx`
- Review: `docs/superpowers/specs/2026-11-24-motion-defaults-design.md`
- Review: `docs/superpowers/plans/2026-11-24-motion-defaults.md`

- [x] Use the already-running development server and visually inspect the initial sequence, scroll reveal, and a dialog open/Escape-close interaction. The browser pass did not emulate reduced motion or keyboard-tab focus; both paths were checked in source.
- [x] Inspect for unintentional Tailwind animation removal, DOM semantics changes, or repeated custom animation values. Existing overlay CSS and list semantics remain in place.
- [x] Record manual review and its limits; no automated checks were run.

**Implementation ruling:** Import the small Motion components with `import * as m from "motion/react-m"`. The installed runtime subpath only re-exports intrinsic component names; a named `{ m }` import raised a Turbopack export error. The namespace import matches Motion's documented usage.
