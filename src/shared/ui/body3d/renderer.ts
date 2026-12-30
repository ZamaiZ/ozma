/** O visor em WebGL2: manda o modelo para a placa gráfica, desenha a cena e diz o que foi tocado. */
import { matrices, type Camera, type Stage } from '../../lib/body3d/camera'
import type { Shading } from '../../lib/body3d/looks'
import { nearestMuscle } from '../../lib/body3d/pick'
import type { Model } from '../../lib/body3d/types'
import { FS, ID_FS, VS } from './shaders'

export type Scene = { camera: Camera; deep: boolean; shading: Shading }

export type Renderer = {
  resize(stage: Stage, dpr: number): void
  draw(scene: Scene): void
  /** Número do músculo em volta do ponto (0 = nenhum). */
  pick(scene: Scene, x: number, y: number, radius: number): number
  dispose(): void
}

export type CreateRenderer = (canvas: HTMLCanvasElement, model: Model) => Renderer

const UNIFORMS = ['uView', 'uProj', 'uDeep', 'uTone', 'uFiber', 'uPiece', 'uMuscle', 'uTendon', 'uBone'] as const

type Program = { id: WebGLProgram; at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null> }

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const id = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'falha no programa')
    gl.attachShader(id, shader)
    // o programa continua com ele até ser apagado
    gl.deleteShader(shader)
  }
  gl.linkProgram(id)
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? 'falha no programa')
  return { id, at: Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(id, name)])) as Program['at'] }
}

export const createRenderer: CreateRenderer = (canvas, model) => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) throw new Error('sem WebGL2')

  const main = compile(gl, VS, FS)
  const ids = compile(gl, VS, ID_FS)

  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const buffers: WebGLBuffer[] = []
  const upload = (target: number, data: ArrayBufferView) => {
    const buffer = gl.createBuffer()!
    buffers.push(buffer)
    gl.bindBuffer(target, buffer)
    gl.bufferData(target, data, gl.STATIC_DRAW)
  }
  const attribute = (at: number, data: ArrayBufferView, count: number, type: number, normalized: boolean, stride: number) => {
    upload(gl.ARRAY_BUFFER, data)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, count, type, normalized, stride, 0)
  }
  attribute(0, model.positions, 3, gl.FLOAT, false, 0)
  attribute(1, model.normals, 3, gl.BYTE, true, 4)
  attribute(2, model.attributes, 4, gl.UNSIGNED_BYTE, false, 4)
  attribute(3, model.ao, 2, gl.UNSIGNED_BYTE, true, 2)
  upload(gl.ELEMENT_ARRAY_BUFFER, model.indices)
  gl.bindVertexArray(null)

  // uma linha por peça: onde fica e para onde vão as fibras
  const pieces = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, pieces)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, model.pieces.length / 12, 0, gl.RGBA, gl.FLOAT, model.pieces)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)

  let stage: Stage = { width: 0, height: 0 }
  /** Onde os números são desenhados: do tamanho do palco, sem suavização. */
  let hidden: { width: number; height: number; frame: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null

  const dropHidden = () => {
    if (!hidden) return
    gl.deleteFramebuffer(hidden.frame)
    gl.deleteRenderbuffer(hidden.color)
    gl.deleteRenderbuffer(hidden.depth)
    hidden = null
  }

  function hiddenFor(width: number, height: number) {
    if (hidden?.width === width && hidden.height === height) return hidden
    dropHidden()
    const buffer = (format: number) => {
      const made = gl!.createRenderbuffer()!
      gl!.bindRenderbuffer(gl!.RENDERBUFFER, made)
      gl!.renderbufferStorage(gl!.RENDERBUFFER, format, width, height)
      return made
    }
    const color = buffer(gl!.RGBA8)
    const depth = buffer(gl!.DEPTH_COMPONENT24)
    const frame = gl!.createFramebuffer()!
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, frame)
    gl!.framebufferRenderbuffer(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.RENDERBUFFER, color)
    gl!.framebufferRenderbuffer(gl!.FRAMEBUFFER, gl!.DEPTH_ATTACHMENT, gl!.RENDERBUFFER, depth)
    return (hidden = { width, height, frame, color, depth })
  }

  /** Limpa o alvo atual e liga o programa com a câmera da cena. */
  function begin(program: Program, scene: Scene, width: number, height: number) {
    const { view, proj } = matrices(scene.camera, model, stage)
    gl!.viewport(0, 0, width, height)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT)
    gl!.enable(gl!.DEPTH_TEST)
    gl!.useProgram(program.id)
    gl!.uniformMatrix4fv(program.at.uView, false, view)
    gl!.uniformMatrix4fv(program.at.uProj, false, proj)
    gl!.uniform1f(program.at.uDeep, scene.deep ? 1 : 0)
  }

  function shapes(deep: boolean) {
    gl!.bindVertexArray(vao)
    for (const [start, count] of [model.ranges.both, deep ? model.ranges.deep : model.ranges.sup])
      if (count) gl!.drawElements(gl!.TRIANGLES, count, gl!.UNSIGNED_INT, start * 4)
    gl!.bindVertexArray(null)
  }

  const unit = (color: readonly number[]) => color.map((v) => v / 255)

  return {
    resize(next, dpr) {
      const scale = Math.min(2, dpr)
      const width = Math.max(1, Math.round(next.width * scale))
      const height = Math.max(1, Math.round(next.height * scale))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      stage = next
    },

    draw(scene) {
      const { shading } = scene
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      begin(main, scene, canvas.width, canvas.height)
      gl.uniform1i(main.at.uPiece, 0)
      gl.uniform4fv(main.at.uTone, shading.tones)
      gl.uniform1f(main.at.uFiber, shading.fibers)
      gl.uniform3fv(main.at.uMuscle, unit(shading.muscle))
      gl.uniform3fv(main.at.uTendon, unit(shading.tendon))
      gl.uniform3fv(main.at.uBone, unit(shading.bone))
      shapes(scene.deep)
    },

    pick(scene, x, y, radius) {
      const width = Math.max(1, Math.round(stage.width))
      const height = Math.max(1, Math.round(stage.height))
      const target = hiddenFor(width, height)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame)
      begin(ids, scene, width, height)
      shapes(scene.deep)
      const side = 2 * radius + 1
      const pixels = new Uint8Array(side * side * 4)
      // as linhas da placa contam de baixo para cima
      gl.readPixels(Math.floor(x) - radius, height - 1 - Math.floor(y) - radius, side, side, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return nearestMuscle(pixels, radius)
    },

    // sem `loseContext`: o mesmo canvas é reaproveitado quando o React monta duas vezes
    dispose() {
      dropHidden()
      gl.deleteVertexArray(vao)
      for (const buffer of buffers) gl.deleteBuffer(buffer)
      gl.deleteTexture(pieces)
      gl.deleteProgram(main.id)
      gl.deleteProgram(ids.id)
    },
  }
}
