export type CatalogMediaKind = "image" | "gif" | "video"

export type ConvertedWebmAsset = {
  bytes: Buffer
  size: number
  digest: string
}

export function mediaKindFromMime(mimeType: string): CatalogMediaKind
export function webmFilename(name: string): string
export function convertCatalogMediaToWebm(
  input: Uint8Array,
  mimeType: string
): Promise<{
  media: ConvertedWebmAsset
  thumbnail: ConvertedWebmAsset | null
  kind: CatalogMediaKind
}>
