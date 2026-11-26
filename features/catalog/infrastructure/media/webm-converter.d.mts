export type CatalogMediaKind = "image" | "gif" | "video"

export type CatalogMediaAsset = {
  bytes: Buffer
  size: number
  digest: string
}

export type ConvertedWebmAsset = CatalogMediaAsset

export function mediaKindFromMime(mimeType: string): CatalogMediaKind
export function webmFilename(name: string): string
export function catalogUploadMediaFormat(mimeType: string): {
  mimeType: string
  extension: string
}
export function convertCatalogMediaToWebm(
  input: Uint8Array,
  mimeType: string
): Promise<{
  media: CatalogMediaAsset
  thumbnail: CatalogMediaAsset | null
  kind: CatalogMediaKind
}>
export function prepareCatalogMediaUpload(
  input: Uint8Array,
  mimeType: string
): Promise<{
  media: CatalogMediaAsset
  mediaMimeType: string
  mediaExtension: string
  thumbnail: CatalogMediaAsset | null
  kind: CatalogMediaKind
}>
