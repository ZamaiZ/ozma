import type { SVGProps } from "react"

export type OzmaVariant = "horizontal" | "vertical" | "brandmark" | "wordmark"
export type OzmaTheme =
  | "auto"
  | "light"
  | "dark"
  | "inverse"
  | "mineral"
  | "mono-white"
  | "mono-black"
  | "monochrome"

export type OzmaLogoProps = Omit<SVGProps<SVGSVGElement>, "width" | "height"> & {
  variant?: OzmaVariant
  theme?: OzmaTheme
  size?: number | string
}

type LogoColors = readonly [brandmark: string, wordmark: string]
type LogoViewBox = readonly [width: number, height: number]

const colors: Record<OzmaTheme, LogoColors> = {
  auto: [
    "var(--ozma-brandmark, var(--primary, #4B47A8))",
    "var(--ozma-wordmark, var(--foreground, #17171A))",
  ],
  light: ["#4B47A8", "#17171A"],
  dark: ["#A8A4F4", "#ECEBE8"],
  inverse: ["#0E0E11", "#0E0E11"],
  mineral: ["#A8A4F4", "#F7F6F3"],
  "mono-white": ["#FFFFFF", "#FFFFFF"],
  "mono-black": ["#000000", "#000000"],
  monochrome: ["currentColor", "currentColor"],
}

const viewBoxes: Record<OzmaVariant, LogoViewBox> = {
  horizontal: [270, 64],
  vertical: [202, 138],
  brandmark: [64, 64],
  wordmark: [202, 54],
}

function BrandmarkShape({ color }: { color: string }) {
  return (
    <g fill="none" stroke={color} strokeWidth="7" strokeLinecap="round">
      <circle
        cx="32"
        cy="32"
        r="25"
        strokeDasharray="127 30"
        transform="rotate(-45 32 32)"
      />
      <path
        d="M14 24 H48 L16 40 H48"
        transform="rotate(-35 32 32)"
      />
    </g>
  )
}

function WordmarkShape({ color }: { color: string }) {
  return (
    <g
      fill="none"
      stroke={color}
      strokeWidth="11"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="24" cy="27" r="17" />
      <path d="M51 10 H82 L51 44 H83" />
      <path d="M96 44 V10 M96 23 C96 5 122 5 122 23 V44 M122 23 C122 5 148 5 148 23 V44" />
      <circle cx="177" cy="27" r="17" />
      <path d="M194 10 V44" />
    </g>
  )
}

export function OzmaLogo({
  variant = "horizontal",
  theme = "auto",
  size = 120,
  ...props
}: OzmaLogoProps) {
  const [brandmarkColor, wordmarkColor] = colors[theme]
  const [viewBoxWidth, viewBoxHeight] = viewBoxes[variant]
  const height = typeof size === "number" ? (size * viewBoxHeight) / viewBoxWidth : "auto"

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
      width={size}
      height={height}
      role="img"
      aria-label="Ozma"
      {...props}
    >
      {variant === "brandmark" ? (
        <BrandmarkShape color={brandmarkColor} />
      ) : variant === "wordmark" ? (
        <WordmarkShape color={wordmarkColor} />
      ) : variant === "horizontal" ? (
        <>
          <BrandmarkShape color={brandmarkColor} />
          <g transform="translate(72 5) scale(.96)">
            <WordmarkShape color={wordmarkColor} />
          </g>
        </>
      ) : (
        <>
          <g transform="translate(69 4)">
            <BrandmarkShape color={brandmarkColor} />
          </g>
          <g transform="translate(0 78)">
            <WordmarkShape color={wordmarkColor} />
          </g>
        </>
      )}
    </svg>
  )
}
