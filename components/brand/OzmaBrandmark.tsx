import { OzmaLogo, type OzmaLogoProps } from "./OzmaLogo"

export function OzmaBrandmark(props: Omit<OzmaLogoProps, "variant">) {
  return <OzmaLogo {...props} variant="brandmark" />
}
