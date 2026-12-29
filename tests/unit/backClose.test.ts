// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { shouldDismiss } from '../../src/shared/overlay/dismiss'

const back = () => window.dispatchEvent(new PopStateEvent('popstate'))
const load = () => import('../../src/shared/overlay/useBackClose')

beforeEach(() => {
  vi.useFakeTimers() // o acerto do histórico é adiado: não pode vazar para o teste seguinte
  vi.resetModules()
  window.history.replaceState(null, '')
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

it('voltar fecha só o painel do topo', async () => {
  const { registerLayer } = await load()
  const a = vi.fn()
  const b = vi.fn()
  const offA = registerLayer(a)
  const offB = registerLayer(b)
  back()
  expect(b).toHaveBeenCalledTimes(1)
  expect(a).not.toHaveBeenCalled()
  offB()
  offA()
})

it('painel que recusa fechar recoloca a entrada no histórico', async () => {
  const { registerLayer } = await load()
  const push = vi.spyOn(window.history, 'pushState')
  const off = registerLayer(() => false)
  back()
  expect(push).toHaveBeenCalledTimes(2)
  off()
  push.mockRestore()
})

it('arraste fecha por distância ou velocidade, só para baixo', () => {
  expect(shouldDismiss(111, 0)).toBe(true)
  expect(shouldDismiss(20, 600)).toBe(true)
  expect(shouldDismiss(50, 100)).toBe(false)
  expect(shouldDismiss(-10, 900)).toBe(false)
})
