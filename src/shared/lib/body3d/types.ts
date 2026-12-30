import type { MuscleId } from '../muscles'

export type Vec3 = [number, number, number]

/** Trecho dos índices: onde começa e quantos são. */
export type Range = [start: number, count: number]

export type Box = { min: Vec3; max: Vec3 }

/** De que lado a figura está sendo vista. */
export type Facing = 'front' | 'back' | 'side'

/**
 * Pedido de movimento da câmera. `frame` vai ao lado da vista e enquadra, `turn` só gira,
 * `recenter` só enquadra. `n` muda a cada pedido, mesmo que o tipo se repita.
 */
export type Move = { n: number; kind: 'frame' | 'turn' | 'recenter' }

/** O modelo já montado, pronto para a placa gráfica. `min` e `max` fazem dele uma `Box`. */
export type Model = {
  min: Vec3
  max: Vec3
  ranges: { both: Range; sup: Range; deep: Range }
  /** 12 números por peça: onde ficam e para onde vão as fibras. */
  pieces: Float32Array
  boxes: Partial<Record<MuscleId, Box>>
  positions: Float32Array
  /** 4 bytes por vértice; o último não é usado. */
  normals: Int8Array
  /** 4 bytes por vértice: músculo, tendão, peça e tipo. */
  attributes: Uint8Array
  /** 2 bytes por vértice: sombra na camada superficial e na profunda. */
  ao: Uint8Array
  indices: Uint32Array
}
