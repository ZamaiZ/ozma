// @vitest-environment jsdom
import { act, createElement as h, useEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { Motion } from '../../src/shared/motion/Motion'
import { Confirm } from '../../src/shared/overlay/Confirm'
import { Overlay } from '../../src/shared/overlay/Overlay'
import { ToastProvider, useToast } from '../../src/shared/overlay/Toast'

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  // celular, com movimento ligado
  window.matchMedia = ((q: string) => ({ matches: !q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never
})

let root: ReturnType<typeof createRoot>
const render = async (node: ReactNode) => {
  await act(async () => root.render(node))
  await act(async () => new Promise((r) => setTimeout(r, 30)))
}
const start = () => (root = createRoot(document.body.appendChild(document.createElement('div'))))
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const semRede = () => Promise.reject(new Error('sem rede'))
const escondidos = () => [...document.querySelectorAll<HTMLElement>('[style]')].filter((el) => (el.style.opacity !== '' && Number(el.style.opacity) < 0.5) || /10[05]%/.test(el.style.transform)).map((el) => el.className)

function Avisa() {
  const toast = useToast()
  useEffect(() => toast('Perfil salvo.'), [toast])
  return null
}

it('sem o pacote de animações, painel e aviso aparecem assim mesmo, e o painel fecha', async () => {
  start()
  const tela = (open: boolean) => h(Motion, { load: semRede, children: h(ToastProvider, null, h(Avisa), h(Overlay, { open, onClose: () => {}, title: 'Menu' })) })
  await render(tela(true))
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  expect(document.querySelector('.toast')).not.toBeNull()
  expect(escondidos()).toEqual([])
  await render(tela(false))
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

it('em confirmação perigosa o foco começa em Cancelar; nas outras, no botão que confirma', async () => {
  const tela = (danger: boolean) => h(Confirm, { open: true, title: 'Apagar os dados', message: 'm', confirmLabel: 'Apagar e sair', danger, onConfirm: () => {}, onClose: () => {} })
  start()
  await render(tela(true))
  expect(document.activeElement?.textContent).toBe('Cancelar')
  act(() => root.unmount())
  document.body.innerHTML = ''
  start()
  await render(tela(false))
  expect(document.activeElement?.textContent).toBe('Apagar e sair')
})

it('aviso com ação mostra o botão e chama run', async () => {
  const run = vi.fn()
  function AvisaComAcao() {
    const toast = useToast()
    useEffect(() => toast('Removido.', undefined, { label: 'Desfazer', run }), [toast])
    return null
  }
  start()
  await render(h(Motion, { load: semRede, children: h(ToastProvider, null, h(AvisaComAcao)) }))
  const button = document.querySelector<HTMLButtonElement>('.toast button')!
  expect(button.textContent).toBe('Desfazer')
  await act(async () => button.click())
  expect(run).toHaveBeenCalledTimes(1)
})
