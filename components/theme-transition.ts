import { flushSync } from "react-dom"

type ThemeName = "light" | "dark"

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> }
}

export type ThemeTransitionAnchor = {
  x: number
  y: number
  isKeyboard: boolean
  bounds?: Pick<DOMRect, "left" | "top" | "width" | "height">
}

export function transitionTheme(
  setTheme: (theme: string) => void,
  nextTheme: ThemeName,
  anchor?: ThemeTransitionAnchor
) {
  const root = document.documentElement
  const viewTransitionDocument = document as ViewTransitionDocument
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  if (
    reduceMotion ||
    typeof viewTransitionDocument.startViewTransition !== "function"
  ) {
    setTheme(nextTheme)
    return
  }

  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const anchorX = anchor?.isKeyboard && anchor.bounds
    ? anchor.bounds.left + anchor.bounds.width / 2
    : anchor && !anchor.isKeyboard
      ? anchor.x
      : viewportWidth / 2
  const anchorY = anchor?.isKeyboard && anchor.bounds
    ? anchor.bounds.top + anchor.bounds.height / 2
    : anchor && !anchor.isKeyboard
      ? anchor.y
      : viewportHeight / 2
  const x = Math.min(Math.max(anchorX, 0), viewportWidth)
  const y = Math.min(Math.max(anchorY, 0), viewportHeight)
  const radius = Math.ceil(
    Math.hypot(Math.max(x, viewportWidth - x), Math.max(y, viewportHeight - y))
  )

  root.style.setProperty("--ozma-theme-reveal-x", `${x}px`)
  root.style.setProperty("--ozma-theme-reveal-y", `${y}px`)
  root.style.setProperty("--ozma-theme-reveal-radius", `${radius}px`)

  const clearRevealOrigin = () => {
    root.style.removeProperty("--ozma-theme-reveal-x")
    root.style.removeProperty("--ozma-theme-reveal-y")
    root.style.removeProperty("--ozma-theme-reveal-radius")
  }

  try {
    const transition = viewTransitionDocument.startViewTransition(() => {
      root.classList.remove(nextTheme === "dark" ? "light" : "dark")
      root.classList.add(nextTheme)
      root.style.colorScheme = nextTheme
      flushSync(() => setTheme(nextTheme))
    })

    void transition.finished.then(clearRevealOrigin, clearRevealOrigin)
  } catch {
    clearRevealOrigin()
    setTheme(nextTheme)
  }
}
