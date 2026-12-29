/** Ajudantes das telas em jsdom: montar, achar pelo texto, clicar e digitar. */
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createElement as h } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { createDayService } from '../../src/features/day/application/dayService'
import { createSleepService } from '../../src/features/day/application/sleepService'
import { createWaterService } from '../../src/features/day/application/waterService'
import { DayProvider } from '../../src/features/day/presentation/context'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { memorySleep, memoryWater, type memoryRepo } from './dayFakes'

export function setupDom() {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.matchMedia = ((q: string) => ({ matches: !q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never
}

let root: ReturnType<typeof createRoot> | null = null

export function unmount() {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
}

export const wait = (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)))

export async function mount(memory: ReturnType<typeof memoryRepo>, node: ReactNode, now = () => new Date('2026-12-28T15:00:00Z'), body: { water?: ReturnType<typeof memoryWater>; sleep?: ReturnType<typeof memorySleep> } = {}) {
  const service = createDayService(memory.repo, now)
  const water = createWaterService((body.water ?? memoryWater()).repo, now)
  const sleep = createSleepService((body.sleep ?? memorySleep()).repo, now)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const tree = h(MemoryRouter, null, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, h(DayProvider, { service, water, sleep, children: node })) }))
  await act(async () => root!.render(tree))
  await wait()
}

export const buttons = () => [...document.querySelectorAll('button')]
export const button = (text: string) => {
  const all = buttons()
  const found = all.find((b) => b.getAttribute('aria-label') === text || b.textContent === text) ?? all.find((b) => b.textContent?.includes(text))
  if (!found) throw new Error(`sem botão "${text}"`)
  return found
}
export const click = async (text: string) => {
  await act(async () => button(text).click())
  await wait()
}
export const text = () => document.body.textContent ?? ''

/** O campo pelo rótulo visível ou pelo `aria-label`. */
export const field = (label: string) => {
  const byAria = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`input[aria-label="${label}"], textarea[aria-label="${label}"]`)
  const byLabel = [...document.querySelectorAll('label')].find((l) => l.querySelector('span')?.textContent === label)?.querySelector<HTMLInputElement>('input, textarea')
  const found = byAria ?? byLabel
  if (!found) throw new Error(`sem campo "${label}"`)
  return found
}
export const type = async (label: string, value: string) => {
  const input = field(label)
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
export const paste = async (label: string, value: string) => {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => value } })
  await act(async () => void field(label).dispatchEvent(event))
  await wait()
}
