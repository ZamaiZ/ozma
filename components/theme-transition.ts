import { flushSync } from "react-dom"

type ThemeName = "light" | "dark"

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> }
}

export type ThemeTransitionAnchor = {
  x: number
  y: number
}

export function getThemeTransitionAnchor(
  element: Pick<HTMLElement, "getBoundingClientRect">
): ThemeTransitionAnchor {
  const bounds = element.getBoundingClientRect()

  return {
    x: bounds.left + bounds.width / 2,
    y: bounds.top + bounds.height / 2,
  }
}

export function getThemeSelectorAnchor(): ThemeTransitionAnchor | undefined {
  const selectors = document.querySelectorAll<HTMLElement>(
    "[data-theme-selector]"
  )

  for (const selector of selectors) {
    if (selector.getClientRects().length > 0) {
      return getThemeTransitionAnchor(selector)
    }
  }

  return undefined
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
  const x = anchor?.x ?? viewportWidth / 2
  const y = anchor?.y ?? viewportHeight / 2
  const farthestX = Math.max(Math.abs(x), Math.abs(viewportWidth - x))
  const farthestY = Math.max(Math.abs(y), Math.abs(viewportHeight - y))
  const radius = Math.ceil(
    Math.hypot(farthestX, farthestY)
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
