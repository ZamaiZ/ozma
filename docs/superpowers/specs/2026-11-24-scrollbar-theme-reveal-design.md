# Scrollbar Styling and Theme Reveal

**Status:** Approved for implementation in this session.

## Intent

Give Ozma's scrollbars a restrained brand treatment while keeping browser-native scrolling, and make the theme reveal begin at the theme selector for pointer, keyboard, and global-shortcut changes.

## Current State

- Global CSS defines light/dark semantic colors and color-scheme, but no global scrollbar styling or scroll-behavior.
- The app uses the document viewport for page scrolling and has reusable nested scrolling components.
- The theme selector records a pointer location or keyboard bounds. The global hotkey calls the same transition without an anchor, which defaults to viewport center.
- The reveal clamps every origin to the viewport. It uses the existing 800ms circular View Transition with a 2.5px opening blur.
- Theme state, browser theme-color metadata, PWA manifest, and reduced-motion fallback already exist.

## Goals

- Use theme-aware scrollbar colors that are visibly distinct and consistent with Ozma's green/lime palette.
- Preserve native wheel, trackpad, keyboard, touch, and browser scroll behavior.
- Apply the style to the viewport and nested scroll containers, with standards-based CSS and a legacy WebKit fallback.
- Keep classic-scrollbar layout stable where supported without forcing a gutter on overlay-scrollbar platforms.
- Use the selector as the origin for every theme input. Keep pointer input at its tapped point and use the selector center for keyboard and shortcut input.
- Preserve an off-screen selector's viewport-relative position as the reveal origin and calculate a radius that covers the full viewport.
- Keep reduced-motion and unsupported-View-Transition behavior intact.

## Non-Goals

- Do not add Lenis, Motion-based scrolling, or another scroll runtime.
- Do not apply global smooth scrolling to wheel/trackpad input; CSS scroll-behavior does not control that input.
- Do not hide scrollbars, force them to remain visible, or disable native overscroll behavior.
- Do not change the PWA manifest, viewport metadata, theme-color synchronization, selector design, or the reveal's current blur and timing.
- Do not add or run tests.

## Approaches Considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| Native scrolling with global CSS scrollbar styling | Small surface area, platform momentum and accessibility remain native; visual control depends on browser and OS scrollbar presentation. | Selected. |
| Add a global JavaScript smooth-scroll engine | Can change wheel and trackpad momentum, but intercepts scrolling and adds risk around nested scrollers, focus, overlays, reduced motion, and PWA behavior. | Rejected for this scope. |

For theme anchoring, a DOM marker queried by the existing hotkey is selected over adding provider state or a registration context. Current routes render one active selector, so a marker and shared anchor helper are the smaller change. If multiple simultaneous selectors become a product requirement, a registry can replace the query.

## Design

- Define a semantic scrollbar thumb color from the current primary theme color and keep the track transparent. Use the standard scrollbar color and width properties on scroll containers. Use a thin scrollbar for fine pointers and retain the platform width for coarse pointers.
- Use scrollbar-gutter: stable on the root when supported. Overlay-scrollbar platforms retain their native overlay behavior.
- Add WebKit pseudo-element styling only as a fallback when standard scrollbar colors are unsupported. Do not use the non-standard path in browsers that support the standard properties.
- Do not add scroll-behavior or overscroll rules. Native gesture and momentum behavior remains unchanged.
- Mark the ThemeSelector element with a stable data attribute. A shared helper returns its bounding-box center for keyboard and hotkey activation. Pointer activation continues to use the actual pointer coordinates.
- Find a rendered selector even when its rectangle lies outside the viewport. Do not clamp a valid anchor. Compute the reveal radius from the maximum distance to the viewport corners. If no rendered selector exists, retain the centered fallback.
- Keep the current View Transition duration, blur, reduced-motion behavior, theme-color sync, and direct theme update fallback when View Transitions are unavailable.

## Browser and PWA Constraints

- Standards-based scrollbar styling is progressive enhancement; older WebKit browsers receive the pseudo-element fallback, while unsupported properties are ignored elsewhere.
- The operating system may use overlay scrollbars or hide them until interaction. The app will not force a persistent scrollbar or interfere with touch scrolling.
- Coarse-pointer devices keep the platform scrollbar width. Classic desktop scrollbars may reserve a stable gutter; overlay scrollbars do not.
- Theme reveal remains optional browser enhancement. PWA theme metadata and existing safe-area layout stay untouched.

## Implementation Constraints

- Use the existing Next.js 16.4.6 App Router and global CSS entry.
- Add no dependencies and keep theme changes in the existing transition helper/provider/selector path.
- Run the requested typecheck before publishing. Do not add or run tests.
- Publish the scoped changes to the existing GitHub repository on master, as explicitly requested.

## References

- [CSS Scrollbars Styling Module Level 1](https://www.w3.org/TR/css-scrollbars-1/)
- [CSS Overflow Module Level 3, scrollbar gutters and overlay behavior](https://www.w3.org/TR/css-overflow/)
- [WebKit Safari 26.2 CSS scrollbar support notes](https://webkit.org/blog/17640/webkit-features-for-safari-26-2/)
