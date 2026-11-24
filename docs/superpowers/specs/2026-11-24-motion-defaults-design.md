# Motion Defaults and Sequential Reveals

**Status:** Approved for implementation in this session.

## Intent

Make Motion the shared system for page and content entrance animations so that new screens get a consistent, sequential reveal without repeating animation values in each component. The current overlay playground is the pilot, and the pattern must be reusable as the app gains routes.

## Current State

- `motion@14.14.0` is installed but not imported by application code.
- The App Router has one page route, `/`, which renders `OverlayPlayground`.
- The page content is currently a client component. The root layout remains a Server Component and already hosts client providers.
- Nineteen files under `components/ui` contain CSS animation/state classes. Dialogs, sheets, menus, and other overlays use Base UI lifecycle attributes, while `app/globals.css` imports `tw-animate-css`.

## Goals

- Use Motion for page entrance and scroll-reveal behavior across page content.
- Put timing, easing, movement distance, reduced-motion behavior, and stagger rules in shared primitives.
- Sequence meaningful visual units in short groups; do not animate every text node or delay access to controls.
- Reveal below-the-fold content when it enters the viewport, once per mount.
- Respect the user's reduced-motion preference and keep keyboard-focused content visible.
- Keep the root layout server-rendered and avoid spreading Motion configuration across routes.

## Non-Goals

- Do not install another animation library.
- Do not automatically instrument arbitrary DOM nodes. A global DOM observer or recursive wrapper would not know which controls are interactive, how Base UI portals work, or which wrappers alter layout and semantics.
- Do not animate focus rings, keyboard feedback, urgent messages, or every child inside a card.
- Do not rewrite Base UI open/close lifecycle animations as part of this foundation. Existing `data-open`, `data-starting-style`, and `data-ending-style` behavior remains intact until those interaction transitions are reviewed separately.
- Do not remove `tw-animate-css` until all existing utility references have been deliberately migrated.

## Approaches Considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| Global DOM scanning and automatic animation | Avoids JSX markers, but is brittle for portals, dynamic content, focus, and semantic layout; can hide controls. | Rejected. |
| Add Motion props to every page and component | Direct control, but repeats values and drifts over time. | Rejected. |
| Shared provider plus `RevealGroup`/`RevealItem` primitives used at visual boundaries | Centralizes the behavior while keeping grouping intentional and DOM semantics reviewable. | Selected. |

## Design

- Add a client `MotionProvider` around the existing page providers in `app/layout.tsx`; keep the layout itself a Server Component.
- Load Motion features through `LazyMotion` and `motion/react-m` where supported, with `domAnimation`; use `MotionConfig reducedMotion="user"` as the app-wide policy.
- Keep shared values in `components/motion/tokens.ts` and consume those tokens from both the provider and reveal primitives.
- Add a `RevealGroup` context-only component that assigns short sequence delays to its direct reveal items without inserting a layout wrapper.
- Add a `RevealItem` component with semantic wrapper options needed by the pilot (`div`, `li`, and `article`). Each item observes its own viewport so a long grid does not animate unseen cards as soon as its first row appears.
- Standard entrance: opacity `0 → 1`, vertical offset `10px → 0`, duration `280ms`, ease `[0.22, 1, 0.36, 1]`.
- Sequence interval: `70ms`; cap long sequences at four delay slots. For viewport groups, repeat the short delay pattern within each local cluster so later rows do not wait behind earlier off-screen items.
- Viewport reveal: `once: true`, `amount: 0.12`.
- Reduced motion: no vertical offset and no stagger delay; retain at most a brief `160ms` opacity fade. The shared item must also become visible immediately when focus enters one of its descendants.
- In the playground, sequence the hero copy, reveal palette content in small groups, and reveal each overlay card only as its own card enters view. Keep overlay open/close transitions under Base UI's existing state lifecycle for this change.

## Constraints

- Use the existing `motion@14.14.0` dependency and existing App Router structure.
- Do not run `git`, `typecheck`, `build`, `lint`, or tests. Do not add tests.
- Verify the UI through source inspection and, if the local dev server is available, manual browser review only.
- Follow the installed Next.js 16.4.6 App Router guidance in `node_modules/next/dist/docs/` before changing framework code.

## Calls Left to the Implementer

- Keep the reveal API small and typed; add no generic polymorphic machinery beyond the semantic tags required by the current screen.
- Keep sequence wrappers layout-neutral at the group boundary and give each item only a small motion wrapper.
- If the browser review exposes a visible focus or layout issue, fix the primitive rather than adding page-specific animation values.

## Implementation Notes

- The installed `motion/react-m` runtime entry re-exports the intrinsic `m` components; consume it as `import * as m` (the named `{ m }` import fails in this project's Turbopack graph).
- Browser review also reported a hydration mismatch in the existing theme selector: the server's fallback icon differs from the client-resolved theme icon, and a Chrome extension adds an attribute to `<body>`. That issue predates this motion work and is outside this change's scope.
