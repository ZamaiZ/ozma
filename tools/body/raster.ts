/**
 * Desenha uma vista do corpo: o relevo (cinza e transparência) e o mapa (R = músculo,
 * G = 255 tendão, 128 osso ou preenchimento). Frente do modelo é +Z; o lado direito é -X.
 */
import { idOf, removedInDeep } from './atlas.ts'
import type { Mesh } from './load.ts'

export type ViewName = 'front-sup' | 'back-sup' | 'front-deep' | 'back-deep'
export type Picture = { look: Uint8ClampedArray; map: Uint8ClampedArray; solid: Uint8Array }

export const WIDTH = 900
export const HEIGHT = 2130
const SS = 2 // superamostragem
const W = WIDTH * SS
const H = HEIGHT * SS
const SCALE = H / 176 // px por cm
const BASE_Y = 174 // altura em cm no topo da imagem
const K = WIDTH / 760 // as distâncias em pixel foram calibradas em 760 px de largura
const GHOST = 0.3 // opacidade do contorno ao fundo, na vista profunda

const HEAD = 65535 // número de peça reservado à cabeça
const EMPTY = 0
const MUSCLE = 1
const TENDON = 2
const BONE = 3

type Vec = [number, number, number]
const norm = (v: Vec): Vec => {
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
}
const KEY = norm([-0.45, 0.55, 0.72])
const FILL = norm([0.7, 0.1, 0.6])

const light = (nx: number, ny: number, nz: number) =>
  0.28 + 0.55 * Math.max(0, nx * KEY[0] + ny * KEY[1] + nz * KEY[2]) + 0.2 * Math.max(0, nx * FILL[0] + ny * FILL[1] + nz * FILL[2]) + 0.12 * nz ** 3

type Hit = (i: number, a: number, b: number, c: number, z: number, t: number) => void

/** Percorre os pixels cobertos por cada triângulo; `side` é 1 de frente e -1 de costas. */
function raster(pos: Float32Array, side: number, hit: Hit): void {
  const xs = [0, 0, 0]
  const ys = [0, 0, 0]
  const zs = [0, 0, 0]
  for (let t = 0; t < pos.length; t += 9) {
    for (let k = 0; k < 3; k++) {
      const o = t + k * 3
      xs[k] = W / 2 + side * pos[o] * SCALE
      ys[k] = (BASE_Y - pos[o + 1]) * SCALE
      zs[k] = side * pos[o + 2]
    }
    const area = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0])
    if (Math.abs(area) < 1e-6) continue
    const x0 = Math.max(0, Math.floor(Math.min(xs[0], xs[1], xs[2])))
    const x1 = Math.min(W - 1, Math.ceil(Math.max(xs[0], xs[1], xs[2])))
    const y0 = Math.max(0, Math.floor(Math.min(ys[0], ys[1], ys[2])))
    const y1 = Math.min(H - 1, Math.ceil(Math.max(ys[0], ys[1], ys[2])))
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5
        const py = y + 0.5
        const a = ((xs[1] - px) * (ys[2] - py) - (xs[2] - px) * (ys[1] - py)) / area
        const b = ((xs[2] - px) * (ys[0] - py) - (xs[0] - px) * (ys[2] - py)) / area
        const c = 1 - a - b
        if (a >= 0 && b >= 0 && c >= 0) hit(y * W + x, a, b, c, a * zs[0] + b * zs[1] + c * zs[2], t)
      }
  }
}

/** A normal do ponto, virada para quem olha. */
function normalAt(nor: Float32Array, t: number, a: number, b: number, c: number, side: number): Vec {
  const x = side * (a * nor[t] + b * nor[t + 3] + c * nor[t + 6])
  const y = a * nor[t + 1] + b * nor[t + 4] + c * nor[t + 7]
  const z = side * (a * nor[t + 2] + b * nor[t + 5] + c * nor[t + 8])
  const l = Math.hypot(x, y, z) || 1
  return z < 0 ? [-x / l, -y / l, -z / l] : [x / l, y / l, z / l]
}

/** Quais triângulos da malha são tendão. */
function tendonsOf(mesh: Mesh, pattern: RegExp): Uint8Array {
  const tendon = new Uint8Array(mesh.pos.length / 9)
  for (const g of mesh.groups) if (pattern.test(g.material)) tendon.fill(1, g.start / 3, (g.start + g.count) / 3)
  return tendon
}

/** Fechamento morfológico da silhueta, por distância (chamfer). */
function close(kind: Uint8Array, r: number): Uint8Array {
  const distance = (seed: (i: number) => boolean) => {
    const d = new Float32Array(W * H).fill(1e9)
    for (let i = 0; i < W * H; i++) if (seed(i)) d[i] = 0
    const relax = (i: number, j: number, cost: number) => {
      if (d[j] + cost < d[i]) d[i] = d[j] + cost
    }
    for (let y = 1; y < H; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x
        relax(i, i - 1, 1)
        relax(i, i - W, 1)
        relax(i, i - W - 1, 1.414)
        relax(i, i - W + 1, 1.414)
      }
    for (let y = H - 2; y >= 0; y--)
      for (let x = W - 2; x > 0; x--) {
        const i = y * W + x
        relax(i, i + 1, 1)
        relax(i, i + W, 1)
        relax(i, i + W + 1, 1.414)
        relax(i, i + W - 1, 1.414)
      }
    return d
  }
  const out = distance((i) => kind[i] !== EMPTY)
  const back = distance((i) => out[i] > r)
  const solid = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) solid[i] = back[i] > r ? 1 : 0
  return solid
}

/** Além do fechamento, preenche só o que ficou cercado por corpo. */
function holes(kind: Uint8Array, solid: Uint8Array): Uint8Array {
  const outside = new Uint8Array(W * H)
  const stack = [0]
  outside[0] = 1
  while (stack.length) {
    const i = stack.pop()!
    const x = i % W
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
      if (j >= 0 && j < W * H && !outside[j] && !solid[j] && !kind[j]) {
        outside[j] = 1
        stack.push(j)
      }
  }
  return outside.map((o) => (o ? 0 : 1))
}

/** Oclusão pela profundidade: o que está num vale fica mais escuro. */
function occlusion(kind: Uint8Array, depth: Float32Array): Float32Array {
  const rays: Vec[] = []
  for (let n = 0; n < 12; n++) {
    const angle = (n / 12) * Math.PI * 2
    for (const r of [5, 13, 26]) rays.push([Math.round((Math.cos(angle) * r * K * SS) / 2), Math.round((Math.sin(angle) * r * K * SS) / 2), (((r * K) / SCALE) * SS) / 2])
  }
  const ao = new Float32Array(W * H).fill(1)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (!kind[i]) continue
      let shadow = 0
      for (const [dx, dy, dist] of rays) {
        const xx = x + dx
        const yy = y + dy
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
        const d = depth[yy * W + xx] - depth[i]
        if (d > 0.05) shadow += Math.min(1, d / (dist * 1.6)) * (d < 8 ? 1 : 0.35)
      }
      ao[i] = 1 - 0.75 * (shadow / rays.length)
    }
  return ao
}

/**
 * `silhouette` é a vista superficial do mesmo lado: na profunda ela fica ao fundo, apagada.
 */
export function render(meshes: Mesh[], bones: Mesh[], view: ViewName, silhouette?: Uint8Array): Picture {
  const deep = view.endsWith('deep')
  const side = view.startsWith('front') ? 1 : -1
  const depth = new Float32Array(W * H).fill(-1e9)
  const shade = new Float32Array(W * H)
  const id = new Uint8Array(W * H)
  const kind = new Uint8Array(W * H)
  const part = new Uint16Array(W * H)

  const draw = (mesh: Mesh, piece: number, muscle: number, what: (triangle: number) => number, push: number) => {
    const tone = mesh.shade
    raster(mesh.pos, side, (i, a, b, c, z, t) => {
      if (z - push <= depth[i]) return
      depth[i] = z - push
      // `t` anda de 9 em 9 nos pontos: o canto é `t / 3`
      const dim = tone ? a * tone[t / 3] + b * tone[t / 3 + 1] + c * tone[t / 3 + 2] : 1
      shade[i] = light(...normalAt(mesh.nor, t, a, b, c, side)) * dim
      id[i] = muscle
      kind[i] = what(t / 9)
      part[i] = piece
    })
  }

  meshes.forEach((mesh, n) => {
    if (deep && removedInDeep(mesh.name)) return
    // as peças da cabeça já trazem o sulco: contam como uma só, para a borda não escurecer duas vezes
    const piece = mesh.shade ? HEAD : n + 1
    const pale = /thoracolumbar|Linea_alba|retinaculum|tract|tendon/i.test(mesh.name)
    const tendon = /Epicranial/.test(mesh.name) ? new Uint8Array(mesh.pos.length / 9) : tendonsOf(mesh, /Tendon|Ligament|Fascia/)
    draw(mesh, piece, idOf(mesh.name), (triangle) => (pale || tendon[triangle] ? TENDON : MUSCLE), 0)
  })
  // o osso fica um pouco atrás: onde encosta no músculo, vale o músculo
  bones.forEach((mesh, n) => draw(mesh, meshes.length + n + 1, 0, () => BONE, 0.4))

  // o reto do abdome aparece através da lâmina do oblíquo externo, como nos atlas de musculação
  if (view === 'front-sup') seeThrough(/Rectus_abdominis/, idOf('External_abdominal_oblique'), idOf('Rectus_abdominis'))

  function seeThrough(under: RegExp, over: number, as: number) {
    const z = new Float32Array(W * H).fill(-1e9)
    const pale = new Uint8Array(W * H)
    const own = new Float32Array(W * H)
    for (const mesh of meshes) {
      if (!under.test(mesh.name)) continue
      const tendon = tendonsOf(mesh, /Tendon/)
      raster(mesh.pos, side, (i, a, b, c, d, t) => {
        if (d <= z[i]) return
        z[i] = d
        pale[i] = tendon[t / 9]
        own[i] = light(...normalAt(mesh.nor, t, a, b, c, side))
      })
    }
    for (let i = 0; i < W * H; i++)
      if (id[i] === over && z[i] > -1e8 && depth[i] - z[i] < 3) {
        id[i] = as
        kind[i] = pale[i] ? TENDON : MUSCLE
        shade[i] = 0.75 * own[i] + 0.25 * shade[i]
      }
  }

  const ao = occlusion(kind, depth)
  // fecha os vãos que ainda sobram, onde o osso ficaria sob a pele
  const solid = holes(kind, close(kind, Math.round(0.6 * SCALE)))

  const look = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  const map = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  const edgeStep = Math.round(2 * K)
  const around = [edgeStep, edgeStep * W, -edgeStep, -edgeStep * W]
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      let sum = 0
      let cover = 0
      let tendon = 0
      let bone = 0
      const votes = new Map<number, number>()
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const i = (y * SS + sy) * W + x * SS + sx
          if (!kind[i]) {
            if (solid[i]) {
              sum += 0.6
              cover++
              bone++
            } else if (deep && silhouette?.[i]) {
              sum += 0.6 * GHOST
              cover += GHOST
              bone += GHOST
            }
            continue
          }
          let edge = 1
          for (const offset of around) {
            const j = i + offset
            if (j >= 0 && j < W * H && kind[j] && part[j] !== part[i]) {
              edge = 0.8
              break
            }
          }
          sum += shade[i] * ao[i] * edge
          cover++
          if (kind[i] === BONE) {
            bone++
            continue
          }
          if (kind[i] === TENDON) tendon++
          votes.set(id[i], (votes.get(id[i]) ?? 0) + 1)
        }
      if (!cover) continue
      const o = (y * WIDTH + x) * 4
      const gray = Math.min(1, sum / cover) * 255
      look.set([gray, gray, gray, (cover / (SS * SS)) * 255], o)
      const winner = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
      map.set([winner, tendon * 2 >= cover ? 255 : bone * 2 > cover ? 128 : 0, 0, 255], o)
    }
  return { look, map, solid }
}
