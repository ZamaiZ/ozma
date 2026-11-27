export const mediaLimits = {
  items: 25,
  image: 10 * 1024 ** 2,
  video: 50 * 1024 ** 2,
  total: 250 * 1024 ** 2,
} as const

export const maxThumbnailBytes = 2 * 1024 ** 2
export const uploadChunkBytes = 6 * 1024 ** 2
export const catalogThumbnailMimeType = "image/jpeg" as const

export const catalogMimeTypes: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
]
