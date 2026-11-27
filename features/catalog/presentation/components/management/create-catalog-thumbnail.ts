import { maxThumbnailBytes } from "@/features/catalog/config/media"

function waitForMediaEvent(
  media: HTMLMediaElement,
  eventName: "loadedmetadata" | "loadeddata" | "seeked"
) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => finish(new Error("timeout")), 8000)
    const finish = (error?: Error) => {
      window.clearTimeout(timer)
      media.removeEventListener(eventName, onSuccess)
      media.removeEventListener("error", onError)
      if (error) reject(error)
      else resolve()
    }
    const onSuccess = () => finish()
    const onError = () => finish(new Error("decode"))
    media.addEventListener(eventName, onSuccess, { once: true })
    media.addEventListener("error", onError, { once: true })
  })
}

function canvasThumbnail(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const scale = Math.min(1, 480 / width, 480 / height)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("canvas")
  draw(context)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || !blob.size || blob.size > maxThumbnailBytes) reject(new Error("size"))
      else resolve(blob)
    }, "image/jpeg", 0.84)
  })
}

export async function createCatalogThumbnail(file: File): Promise<File | null> {
  if (file.type === "image/gif") {
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      const blob = await canvasThumbnail(image.naturalWidth, image.naturalHeight, (context) => {
        context.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight)
      })
      return new File([blob], "poster.jpg", { type: "image/jpeg", lastModified: Date.now() })
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  if (!file.type.startsWith("video/")) return null
  const url = URL.createObjectURL(file)
  const video = document.createElement("video")
  video.muted = true
  video.playsInline = true
  video.preload = "auto"
  try {
    const loadedMetadata = waitForMediaEvent(video, "loadedmetadata")
    video.src = url
    await loadedMetadata
    if (!video.videoWidth || !video.videoHeight) throw new Error("dimensions")
    if (Number.isFinite(video.duration) && video.duration > 0) {
      const captureTime = Math.min(0.12, video.duration / 2)
      if (captureTime > 0) {
        const seeked = waitForMediaEvent(video, "seeked")
        video.currentTime = captureTime
        await seeked
      } else if (video.readyState < 2) {
        await waitForMediaEvent(video, "loadeddata")
      }
    } else if (video.readyState < 2) {
      await waitForMediaEvent(video, "loadeddata")
    }
    const blob = await canvasThumbnail(video.videoWidth, video.videoHeight, (context) => {
      context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight)
    })
    return new File([blob], "poster.jpg", { type: "image/jpeg", lastModified: Date.now() })
  } finally {
    video.pause()
    video.removeAttribute("src")
    video.load()
    URL.revokeObjectURL(url)
  }
}
