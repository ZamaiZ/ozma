// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import KitchenPage from '../../src/features/nutrition/presentation/KitchenPage'
import { click, setupDom, text } from './screen'

beforeAll(setupDom)

let root: ReturnType<typeof createRoot> | null = null
const unmount = () => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
}
afterEach(() => {
  unmount()
  vi.unstubAllGlobals()
  localStorage.clear()
})

async function open() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(h(MemoryRouter, null, h(KitchenPage))))
}
const box = (name: string) => [...document.querySelectorAll('label')].find((l) => l.textContent?.includes(name))!.querySelector('input')!
const tick = (name: string) => act(async () => box(name).click())

it('traz o preparo dos dois dias, os passos, as compras e o aviso', async () => {
  await open()
  for (const part of ['Domingo', 'Quarta à noite', 'Desfiar e refogar', 'Açougue e ovos', 'Peito de frango', '1,4 kg', 'Molho de iogurte', 'SAMU 192']) expect(text()).toContain(part)
  expect([...document.querySelectorAll('a')].some((a) => a.getAttribute('href') === '/refeicoes')).toBe(true)
})

it('a marca das compras fica guardada no aparelho; "Desmarcar tudo" limpa', async () => {
  await open()
  await tick('Banana')
  expect(box('Banana').checked).toBe(true)
  unmount()
  await open()
  expect(box('Banana').checked).toBe(true)
  await click('Desmarcar tudo')
  expect(box('Banana').checked).toBe(false)
  unmount()
  await open()
  expect(box('Banana').checked).toBe(false)
})

it('sem onde guardar (ou com lixo guardado), a lista continua funcionando', async () => {
  localStorage.setItem('ozma.compras', '{"quebrado"')
  await open()
  expect(box('Banana').checked).toBe(false)
  unmount()
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('bloqueado')
    },
    setItem() {
      throw new Error('bloqueado')
    },
    clear() {},
  })
  await open()
  await tick('Banana')
  expect(box('Banana').checked).toBe(true)
})
