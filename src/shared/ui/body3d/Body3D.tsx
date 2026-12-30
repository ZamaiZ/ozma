/** A figura em 3D: gira, aproxima, enquadra e diz qual músculo foi tocado. Só desenha quando algo muda. */
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Finish, Level, View } from '../../lib/body/types'
import { between, facingOf, framing, home, pan, rotate, yawToward, zoomAt, type Camera, type Stage } from '../../lib/body3d/camera'
import { gestures, type Action, type Pointer } from '../../lib/body3d/gesture'
import { shadingOf } from '../../lib/body3d/looks'
import type { Box, Facing, Model, Move } from '../../lib/body3d/types'
import { MUSCLE_IDS, type MuscleId } from '../../lib/muscles'
import { useTheme } from '../../theme/theme'
import { createRenderer, type CreateRenderer, type Renderer, type Scene } from './renderer'
import './body3d.css'

/** Folga do toque, em pontos da tela. */
const TOUCH = 14
const TRAVEL_MS = 650
/** O que as setas giram: 15°. */
const KEY_TURN = Math.PI / 12
/** Embalo: quanto do movimento sobra a cada quadro, e o mais rápido que vale (em pontos). */
const FRICTION = 0.93
const MAX_SPIN = 18

type Props = {
  model: Model
  view: View
  /** Músculos que um pedido de movimento enquadra. */
  frame: readonly MuscleId[]
  /** Quanto da altura continua à vista quando um painel cobre a parte de baixo. */
  visibleRatio: number
  move: Move
  finish: Finish
  levels?: Partial<Record<MuscleId, Level>>
  highlight: readonly MuscleId[]
  label: string
  onPick(muscle: MuscleId | null): void
  onFacing(facing: Facing): void
  /** O 3D não pôde começar ou parou: quem chamou volta para a imagem. */
  onLost(): void
  create?: CreateRenderer
}

type Controller = { redraw(): void; move(kind: Move['kind']): void }

const sideOf = (view: View) => (view.startsWith('back') ? 'back' : 'front')
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function Body3D(props: Props) {
  const theme = useTheme()
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<Controller | null>(null)
  const latest = useRef({ ...props, theme })
  useLayoutEffect(() => {
    latest.current = { ...props, theme }
  })

  const { model, create = createRenderer } = props
  useEffect(() => {
    const element = canvas.current!
    let renderer: Renderer
    try {
      renderer = create(element, model)
    } catch {
      latest.current.onLost()
      return
    }
    const fingers = gestures()
    let stage: Stage = { width: 0, height: 0 }
    let camera: Camera = home(model)
    camera.yaw = yawToward(0, sideOf(latest.current.view))
    let facing = facingOf(camera.yaw)
    let travel: { from: Camera; to: Camera; start: number } | null = null
    let spin = 0
    let pending = 0
    let sized = false
    let lost = false

    const framed = () => {
      const { frame, visibleRatio } = latest.current
      const boxes: Box[] = frame.flatMap((id) => model.boxes[id] ?? [])
      return framing(model, boxes, stage, visibleRatio)
    }
    const scene = (): Scene => {
      const { view, theme, finish, levels, highlight } = latest.current
      return { camera, deep: view.endsWith('deep'), shading: shadingOf({ theme, finish, levels, highlight }) }
    }
    const report = () => {
      const now = facingOf(camera.yaw)
      if (now === facing) return
      facing = now
      latest.current.onFacing(now)
    }
    const draw = () => {
      if (sized && !lost) renderer.draw(scene())
    }
    /** O dedo ou a tecla mandam: a animação para onde está. Quem chamou já tinha trocado de lado, então ouve o que sobrou. */
    const interrupt = () => {
      if (!travel) return
      travel = null
      facing = facingOf(camera.yaw)
      latest.current.onFacing(facing)
    }
    const ask = () => {
      pending ||= requestAnimationFrame(tick)
    }
    function tick(time: number) {
      pending = 0
      if (travel) {
        const k = Math.min(1, Math.max(0, (time - travel.start) / TRAVEL_MS))
        camera = between(travel.from, travel.to, k)
        if (k === 1) {
          travel = null
          report()
        }
      }
      if (spin) {
        camera = rotate(camera, spin, 0)
        spin *= FRICTION
        if (Math.abs(spin) < 0.1) spin = 0
        report()
      }
      draw()
      if (travel || spin) ask()
    }

    const measure = () => {
      stage = { width: element.clientWidth, height: element.clientHeight }
      if (!stage.width || !stage.height) return
      renderer.resize(stage, window.devicePixelRatio || 1)
      if (!sized) {
        sized = true
        camera = { ...camera, ...framed() }
      }
      // desenha já: mudar o tamanho apaga o canvas
      draw()
    }

    controller.current = {
      redraw: ask,
      move(kind) {
        const base = travel?.to ?? camera
        const to: Camera = { ...base, pitch: 0 }
        if (kind !== 'turn') Object.assign(to, framed())
        if (kind !== 'recenter') to.yaw = yawToward(base.yaw, sideOf(latest.current.view))
        spin = 0
        if (reduced()) {
          camera = to
          travel = null
          report()
        } else travel = { from: camera, to, start: performance.now() }
        ask()
      },
    }

    const apply = (actions: Action[]) => {
      for (const action of actions) {
        if (action.type === 'tap') {
          const found = renderer.pick(scene(), action.x, action.y, TOUCH)
          latest.current.onPick(found ? (MUSCLE_IDS[found - 1] ?? null) : null)
          continue
        }
        if (action.type === 'spin') {
          if (!reduced()) spin = Math.min(MAX_SPIN, Math.max(-MAX_SPIN, action.dx))
        } else {
          interrupt()
          if (action.type === 'rotate') camera = rotate(camera, action.dx, action.dy)
          else if (action.type === 'pan') camera = pan(camera, action.dx, action.dy, model, stage)
          else camera = zoomAt(camera, action.factor, action, model, stage)
          report()
        }
      }
      if (actions.length) ask()
    }

    const local = (event: MouseEvent) => {
      const box = element.getBoundingClientRect()
      return { x: event.clientX - box.left, y: event.clientY - box.top }
    }
    const pointer = (event: PointerEvent): Pointer => ({
      id: event.pointerId,
      ...local(event),
      time: event.timeStamp,
      mouse: event.pointerType === 'mouse',
      panning: event.shiftKey || (event.buttons & 2) !== 0,
    })

    const listeners = new AbortController()
    const on = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, passive = true) =>
      element.addEventListener(type, handler, { passive, signal: listeners.signal })

    on('pointerdown', (event) => {
      element.setPointerCapture?.(event.pointerId)
      spin = 0
      fingers.down(pointer(event))
    })
    on('pointermove', (event) => apply(fingers.move(pointer(event))))
    on('pointerup', (event) => apply(fingers.up(pointer(event), false)))
    on('pointercancel', (event) => apply(fingers.up(pointer(event), true)))
    on(
      'wheel',
      (event) => {
        event.preventDefault()
        apply([{ type: 'zoom', factor: Math.exp(-event.deltaY * 0.0015), ...local(event) }])
      },
      false,
    )
    // com dois dedos a página não rola: o gesto é da figura
    on(
      'touchmove',
      (event) => {
        if (event.touches.length > 1) event.preventDefault()
      },
      false,
    )
    on('contextmenu', (event) => event.preventDefault(), false)
    on(
      'keydown',
      (event) => {
        const way = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
        if (!way) return
        event.preventDefault()
        interrupt()
        spin = 0
        camera = { ...camera, yaw: camera.yaw + way * KEY_TURN }
        report()
        ask()
      },
      false,
    )
    element.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault()
        lost = true
        latest.current.onLost()
      },
      { signal: listeners.signal },
    )

    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(element)

    return () => {
      controller.current = null
      listeners.abort()
      observer?.disconnect()
      cancelAnimationFrame(pending)
      renderer.dispose()
    }
  }, [model, create])

  const moved = useRef(props.move.n)
  useEffect(() => {
    if (moved.current === props.move.n) return
    moved.current = props.move.n
    controller.current?.move(props.move.kind)
  }, [props.move])

  // cor, camada ou tema novos: um quadro
  useEffect(() => controller.current?.redraw())

  return <canvas ref={canvas} className="body-3d" role="img" aria-label={props.label} tabIndex={0} />
}
