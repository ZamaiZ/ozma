# Ozma 404 Entrance Experience

**Status:** Approved for implementation in this session.

## Intent

Make the Ozma not-found page feel like a brief, art-directed experience: a path loses its signal, the 404 resolves in distinct gestures, and the page's guidance settles into view.

## Current State

- `app/not-found.tsx` is the root App Router not-found page. It contains the Ozma header, theme selector, 404 copy, return and login links, an orbital brandmark, and footer.
- `RevealGroup` reveals the content and illustration as two blocks with a short stagger. Three CSS keyframes give each digit the same blur, rotate, and rise treatment with small offsets.
- Three orbit rings drift continuously with similar motion. The page already has mobile layout rules, light/dark semantic tokens, and a reduced-motion override.
- `RevealGroup` is shared motion infrastructure. Changing its defaults would affect other pages.

## Goals

- Create a short, ordered entrance that suggests losing and recovering a route.
- Give the three digits distinct but coordinated entrances; use the orbital mark as the second visual anchor.
- Let the copy settle shortly after the first movement, fully opaque and readable, with links visible, focusable, and usable throughout.
- Add a soft, theme-aware field of light and keep continuous orbit movement subtle after the entrance.
- Preserve the existing Portuguese copy, links, logo, theme control, semantic 404 label, desktop/mobile structure, and page footer.
- Show the final composition immediately when reduced motion is requested.

## Non-Goals

- Do not redesign the copy, navigation choices, logo, theme selector, or other pages.
- Do not change shared motion components or global motion tokens.
- Do not add a new animation dependency, canvas, pointer parallax, or page-wide client component.
- Do not add or run automated tests.

## Approaches Considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| Cartography of a lost path: diffuse light, orbital geometry, and individually staged digits | Gives the 404 a small narrative and uses existing Ozma visual language; needs restraint to keep the copy dominant. | Selected. |
| Kinetic typography only | Fast and clear, with fewer visual layers; provides less atmosphere and makes the existing brandmark feel secondary. | Rejected. |
| Optical portal around the mark | Most immersive, but more prone to visual noise and expensive blur effects. | Rejected. |

## Design

- Keep `app/not-found.tsx` a server component and use `app/not-found.module.css` for route-scoped styles and keyframes rather than adding client-side motion code. Remove the page's `RevealGroup` wrappers so its animation has one source of truth; leave shared motion components untouched.
- Add a static radial-gradient field using existing semantic brand tokens. Keep it behind the content and avoid viewport clipping so short screens can scroll.
- Animate the “404” as one key visual with three related gestures: the first 4 rises from a slight offset, the 0 resolves from a soft focus, and the final 4 settles from the side. Use small stagger intervals and a consistent ease-out.
- Reveal the orbital illustration as the second key visual. Let its mark resolve after its rings; keep the existing low-amplitude, long-duration orbit drift as ambient motion.
- Wrap the eyebrow, heading, description, and actions in one details group. Let this group settle soon after the digits using translation only; keep it fully opaque from the first frame, and finish immediately when it receives keyboard focus so links are never blocked by the sequence.
- Keep the diffuse radial field inside the page's bounds so it cannot create document overflow beyond the page content.
- Leave the header and footer static. Respect the existing mobile ordering and use theme variables so both light and dark modes remain legible.
- Extend the reduced-motion rule to every new animated target and force each to its final visible state.

## Constraints

- Use the existing Next.js 16.4.6 App Router route with a colocated CSS Module; keep `app/globals.css` for cross-route styles.
- Add no dependencies and do not modify shared motion tokens or components.
- Do not execute `git`, `typecheck`, `build`, `lint`, or `test`; do not add tests.

## Implementation Scope

- Modify `app/not-found.tsx` only to establish local animation targets and retain semantic behavior.
- Create `app/not-found.module.css` for the diffuse field, staggered motion, responsive behavior, and reduced-motion final state. Remove 404-only selectors from `app/globals.css`, retaining only styles shared with other routes.
- Add this spec and its implementation plan under `docs/superpowers/`.
