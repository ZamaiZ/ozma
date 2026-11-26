import { OzmaLogo, type OzmaLogoProps } from "./OzmaLogo"

export function OzmaWordmark(props: Omit<OzmaLogoProps, "variant">) {
  return <OzmaLogo {...props} variant="wordmark" />
}
