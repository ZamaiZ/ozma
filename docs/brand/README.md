# Ozma Vital — Brand assets

The complete static asset library lives in [`public/brand`](../../public/brand/). Its directory groups preserve the source catalog: `brandmark/`, `wordmark/`, `lockup/`, `favicon/`, `app-icons/`, and `preview/`.

Use the identity preview in `public/brand/preview/` and the specifications in `guidelines/`. All exports share the approved geometry; dark is the primary variant.

For logos rendered in React, import `OzmaLogo`, `OzmaBrandmark`, or `OzmaWordmark` from `@/components/brand`. The app's runtime theme tokens are maintained in `app/styles/tokens.css`; `theme="auto"` honors optional `--ozma-brandmark` and `--ozma-wordmark` overrides before falling back to `--primary` and `--foreground`. `guidelines/color-tokens.css` is a preserved reference and is not imported by the app.
