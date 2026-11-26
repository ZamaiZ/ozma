import { spawn } from "node:child_process"
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHash } from "node:crypto"
import ffmpegPath from "ffmpeg-static"

const outputLimit = 50 * 1024 ** 2
const thumbnailLimit = 2 * 1024 ** 2
const processingLimitMs = 240_000

const extensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
}

function errorWithCode(code) {
  const error = new Error("Media conversion failed")
  error.code = code
  return error
}

function runFfmpeg(args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const executable = process.env.FFMPEG_BIN?.trim() || ffmpegPath
    if (!executable) return reject(errorWithCode("FFMPEG_UNAVAILABLE"))

    const child = spawn(
      executable,
      ["-hide_banner", "-loglevel", "error", "-y", ...args],
      {
        stdio: ["ignore", "ignore", "pipe"],
        windowsHide: true,
      }
    )
    const timer = setTimeout(() => {
      child.kill("SIGKILL")
      reject(errorWithCode("FFMPEG_TIMEOUT"))
    }, timeoutMs)

    child.stderr.resume()
    child.once("error", (error) => {
      clearTimeout(timer)
      reject(errorWithCode(error.code === "ENOENT" ? "FFMPEG_UNAVAILABLE" : "FFMPEG_FAILURE"))
    })
    child.once("close", (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(errorWithCode(code === null ? "FFMPEG_FAILURE" : `FFMPEG_EXIT_${code}`))
    })
  })
}

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex")
}

function videoEncoding(quality) {
  return [
    "-c:v", "libvpx-vp9",
    "-deadline", "good",
    "-cpu-used", "4",
    "-row-mt", "1",
    "-crf", String(quality),
    "-b:v", "0",
    "-pix_fmt", "yuv420p",
    "-f", "webm",
  ]
}

async function readOutput(path, limit, code) {
  const info = await stat(path)
  if (!info.size || info.size > limit) throw errorWithCode(code)
  const bytes = await readFile(path)
  return { bytes, size: bytes.length, digest: digest(bytes) }
}

export function mediaKindFromMime(mimeType) {
  if (mimeType === "image/gif") return "gif"
  if (mimeType.startsWith("video/")) return "video"
  if (mimeType.startsWith("image/")) return "image"
  throw errorWithCode("UNSUPPORTED_MEDIA")
}

export function webmFilename(name) {
  const safe = name.replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/g, "_").trim()
  const sourceName = safe || "midia"
  const stem = sourceName.replace(/\.[^.]+$/, "") || "midia"
  return `${Array.from(stem).slice(0, 250).join("")}.webm`
}

async function convertCatalogMedia(
  input,
  mimeType,
  { encodeMedia, createThumbnail }
) {
  const kind = mediaKindFromMime(mimeType)
  const extension = extensions[mimeType]
  if (!extension) throw errorWithCode("UNSUPPORTED_MEDIA")

  const directory = await mkdtemp(join(tmpdir(), "ozma-media-"))
  const inputPath = join(directory, `source${extension}`)
  const mediaPath = join(directory, "original.webm")
  const thumbnailPath = join(directory, "poster.webm")
  const deadline = Date.now() + processingLimitMs

  try {
    await writeFile(inputPath, input)

    const imageInput = kind === "image"
    const inputArgs = [
      ...(mimeType === "image/gif" ? ["-ignore_loop", "1"] : []),
      "-max_pixels",
      "16777216",
      "-i",
      inputPath,
    ]
    const videoScale =
      "scale=w=1920:h=1920:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1"
    let media = null
    if (encodeMedia) {
      const mediaArgs = imageInput
        ? [
            "-loop",
            "1",
            "-framerate",
            "1",
            ...inputArgs,
            "-t", "1",
            "-vf", videoScale,
            "-an", ...videoEncoding(18),
            mediaPath,
          ]
        : [
            ...inputArgs,
            "-map",
            "0:v:0",
            "-map",
            "0:a?",
            "-vf",
            videoScale,
            "-fps_mode",
            "vfr",
            ...videoEncoding(30),
            ...(kind === "video"
              ? ["-c:a", "libopus", "-b:a", "96k"]
              : ["-an"]),
            mediaPath,
          ]

      await runFfmpeg(mediaArgs, Math.max(1, deadline - Date.now()))
      media = await readOutput(mediaPath, outputLimit, "MEDIA_TOO_LARGE")
    }
    let thumbnail = null

    if (createThumbnail && kind !== "image") {
      const thumbnailArgs = [
        "-ss",
        "0",
        ...(mimeType === "image/gif" ? ["-ignore_loop", "1"] : []),
        "-max_pixels",
        "16777216",
        "-i",
        inputPath,
        "-t",
        "3",
        "-vf",
        "fps=12,scale=w=480:h=480:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
        "-an",
        ...videoEncoding(34),
        thumbnailPath,
      ]
      await runFfmpeg(thumbnailArgs, Math.max(1, deadline - Date.now()))
      thumbnail = await readOutput(thumbnailPath, thumbnailLimit, "THUMBNAIL_TOO_LARGE")
    }

    return { media, thumbnail, kind }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

export function convertCatalogMediaToWebm(input, mimeType) {
  return convertCatalogMedia(input, mimeType, {
    encodeMedia: true,
    createThumbnail: true,
  })
}

export function catalogUploadMediaFormat(mimeType) {
  const kind = mediaKindFromMime(mimeType)
  const extension = extensions[mimeType]
  if (!extension) throw errorWithCode("UNSUPPORTED_MEDIA")

  return kind === "image"
    ? { mimeType: "video/webm", extension: "webm" }
    : { mimeType, extension: extension.slice(1) }
}

export async function prepareCatalogMediaUpload(input, mimeType) {
  const kind = mediaKindFromMime(mimeType)
  const format = catalogUploadMediaFormat(mimeType)
  const converted = await convertCatalogMedia(input, mimeType, {
    encodeMedia: kind === "image",
    createThumbnail: kind !== "image",
  })

  const media =
    kind === "image"
      ? converted.media
      : (() => {
          const bytes = Buffer.from(input)
          return { bytes, size: bytes.length, digest: digest(bytes) }
        })()

  return {
    media,
    mediaMimeType: format.mimeType,
    mediaExtension: format.extension,
    thumbnail: converted.thumbnail,
    kind,
  }
}
