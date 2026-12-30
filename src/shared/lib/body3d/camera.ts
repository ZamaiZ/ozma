/** Contas da câmera do visor: perspectiva, enquadramento e o que os dedos fazem. Sem navegador. */
import type { Box, Facing, Vec3 } from './types'

/** Para onde a câmera olha (`x`, `y`, `z`), o giro, a inclinação e a aproximação. */
export type Camera = { yaw: number; pitch: number; zoom: number; x: number; y: number; z: number }

/** O tamanho do palco, em pontos de CSS. */
export type Stage = { width: number; height: number }

export const FOV = (16 * Math.PI) / 180
const TAN = Math.tan(FOV / 2)

const TURN = 0.011
const TILT = 0.006
const MAX_TILT = 0.6
const MAX_ZOOM = 7
const MAX_FRAME = 5

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
const middle = ({ min, max }: Box): Vec3 => [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]

/** O corpo todo, de frente. */
export function home(bounds: Box): Camera {
  const [x, y, z] = middle(bounds)
  return { yaw: 0, pitch: 0, zoom: 1, x, y, z }
}

/** Metade da altura vista sem aproximar: cabe o corpo na altura e na largura. */
export function halfHeight(bounds: Box, stage: Stage): number {
  const aspect = stage.width && stage.height ? stage.width / stage.height : 1
  return Math.max(((bounds.max[1] - bounds.min[1]) / 2) * 1.04, (((bounds.max[0] - bounds.min[0]) / 2) * 1.06) / aspect)
}

/** Unidades do modelo por ponto da tela, no plano para onde se olha. */
const perPixel = (camera: Camera, bounds: Box, stage: Stage) => (2 * halfHeight(bounds, stage)) / camera.zoom / (stage.height || 1)

/** Matrizes por colunas, como o WebGL espera. */
export function matrices(camera: Camera, bounds: Box, stage: Stage): { view: number[]; proj: number[] } {
  const distance = halfHeight(bounds, stage) / TAN
  const c = Math.cos(camera.yaw)
  const s = Math.sin(camera.yaw)
  const cp = Math.cos(camera.pitch)
  const sp = Math.sin(camera.pitch)
  const view = [c, sp * s, -cp * s, 0, 0, cp, sp, 0, s, -sp * c, cp * c, 0, 0, 0, 0, 1]
  const at = [camera.x, camera.y, camera.z]
  for (let a = 0; a < 3; a++) view[12 + a] = -(view[a] * at[0] + view[4 + a] * at[1] + view[8 + a] * at[2])
  view[14] -= distance

  const f = camera.zoom / TAN
  const near = Math.max(10, distance - 140)
  const far = distance + 140
  const aspect = stage.width / stage.height || 1
  const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]
  return { view, proj }
}

/**
 * Para onde olhar e quanto aproximar para mostrar as caixas. `visibleRatio` é o que sobra da
 * altura quando um painel cobre a parte de baixo: o alvo sobe para o meio do que se vê.
 */
export function framing(bounds: Box, boxes: Box[], stage: Stage, visibleRatio = 1): Pick<Camera, 'x' | 'y' | 'z' | 'zoom'> {
  if (!boxes.length || !stage.width || !stage.height) {
    const [x, y, z] = middle(bounds)
    return { x, y, z, zoom: 1 }
  }
  const all: Box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
  for (const box of boxes)
    for (let a = 0; a < 3; a++) {
      all.min[a] = Math.min(all.min[a], box.min[a])
      all.max[a] = Math.max(all.max[a], box.max[a])
    }
  const [x, y, z] = middle(all)
  const half = halfHeight(bounds, stage)
  const wide = Math.max((all.max[0] - all.min[0]) / 2, 8)
  const tall = Math.max((all.max[1] - all.min[1]) / 2, 8)
  const zoom = clamp(Math.min((half * visibleRatio) / (tall * 1.35), (half * stage.width) / stage.height / (wide * 1.2)), 1, MAX_FRAME)
  return { x, y: y - ((1 - visibleRatio) * half) / zoom, z, zoom }
}

/** O giro equivalente mais perto que deixa esse lado de frente. */
export function yawToward(yaw: number, side: 'front' | 'back'): number {
  const base = side === 'front' ? 0 : Math.PI
  let turn = Math.atan2(Math.sin(base - yaw), Math.cos(base - yaw))
  if (Math.abs(Math.abs(turn) - Math.PI) < 0.01) turn = Math.PI
  return yaw + turn
}

export function facingOf(yaw: number): Facing {
  const c = Math.cos(yaw)
  return c > 0.7 ? 'front' : c < -0.7 ? 'back' : 'side'
}

export const rotate = (camera: Camera, dx: number, dy: number): Camera => ({
  ...camera,
  yaw: camera.yaw + dx * TURN,
  pitch: clamp(camera.pitch + dy * TILT, -MAX_TILT, MAX_TILT),
})

/** O alvo não sai do corpo. */
const inside = (camera: Camera, { min, max }: Box): Camera => ({
  ...camera,
  x: clamp(camera.x, min[0], max[0]),
  y: clamp(camera.y, min[1], max[1]),
  z: clamp(camera.z, min[2], max[2]),
})

export function pan(camera: Camera, dx: number, dy: number, bounds: Box, stage: Stage): Camera {
  const k = perPixel(camera, bounds, stage)
  return inside(
    { ...camera, x: camera.x - Math.cos(camera.yaw) * dx * k, z: camera.z - Math.sin(camera.yaw) * dx * k, y: camera.y + dy * k },
    bounds,
  )
}

/** Aproxima mantendo parado o que está sob `at`. */
export function zoomAt(camera: Camera, factor: number, at: { x: number; y: number }, bounds: Box, stage: Stage): Camera {
  const next = { ...camera, zoom: clamp(camera.zoom * factor, 1, MAX_ZOOM) }
  const shift = perPixel(camera, bounds, stage) - perPixel(next, bounds, stage)
  const dx = at.x - stage.width / 2
  const dy = at.y - stage.height / 2
  next.x += Math.cos(camera.yaw) * dx * shift
  next.z += Math.sin(camera.yaw) * dx * shift
  next.y -= dy * shift
  return inside(next, bounds)
}

/** O quadro `k` (0 a 1) de uma animação, com começo e fim suaves. */
export function between(from: Camera, to: Camera, k: number): Camera {
  const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
  const mix = (a: number, b: number) => a + (b - a) * e
  return {
    yaw: mix(from.yaw, to.yaw),
    pitch: mix(from.pitch, to.pitch),
    zoom: mix(from.zoom, to.zoom),
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    z: mix(from.z, to.z),
  }
}
