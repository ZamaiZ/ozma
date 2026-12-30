/** A miniatura é feita no navegador: WebP de 384 pontos no lado maior; do vídeo, o quadro de meio segundo. */
const SIDE = 384

function draw(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const scale = Math.min(1, SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  if (!context) return Promise.reject(new Error('sem contexto 2D'))
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('sem miniatura'))), 'image/webp', 0.8))
}

/** Espera um evento do vídeo; um arquivo ilegível não pode prender a tela. */
const waitFor = (video: HTMLVideoElement, event: 'loadedmetadata' | 'seeked') =>
  new Promise<void>((resolve, reject) => {
    const give = setTimeout(() => reject(new Error('vídeo sem resposta')), 15000)
    const done = (problem?: Error) => {
      clearTimeout(give)
      if (problem) reject(problem)
      else resolve()
    }
    video.addEventListener(event, () => done(), { once: true })
    video.addEventListener('error', () => done(new Error('vídeo ilegível')), { once: true })
  })

async function fromVideo(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    const ready = waitFor(video, 'loadedmetadata')
    video.src = url
    await ready
    const sought = waitFor(video, 'seeked')
    video.currentTime = Math.min(0.5, (video.duration || 1) / 2)
    await sought
    return await draw(video, video.videoWidth, video.videoHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function makeThumbnail(file: File): Promise<Blob> {
  if (file.type.startsWith('video/')) return fromVideo(file)
  const bitmap = await createImageBitmap(file)
  try {
    return await draw(bitmap, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}
