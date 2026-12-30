// @vitest-environment jsdom
import { act, createElement as h, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createCatalogService } from '../../src/features/catalog/application/catalogService'
import { CatalogError } from '../../src/features/catalog/application/ports'
import { BatchSheet } from '../../src/features/catalog/presentation/BatchSheet'
import { CatalogPage } from '../../src/features/catalog/presentation/CatalogPage'
import type { BodyImage } from '../../src/shared/lib/body/types'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { exercise, memoryCatalog } from './catalogFakes'
import { buttons, click, setupDom, text, wait } from './screen'

beforeAll(() => {
  setupDom()
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})
beforeEach(() => localStorage.clear())

let root: ReturnType<typeof createRoot>
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const image: BodyImage = { width: 2, height: 2, look: new Uint8ClampedArray(16), map: new Uint8ClampedArray(16) }
const load = async () => image

const render = async (node: ReturnType<typeof h>) => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(h(MemoryRouter, null, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, node) }))))
  await wait()
}

type Props = ComponentProps<typeof BatchSheet>

async function sheet(fake = memoryCatalog(), over: Partial<Props> = {}) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const service = createCatalogService(fake.repo, () => 'f')
  await render(h(BatchSheet, { service, others: fake.exercises, onClose, onSaved, makeThumb: async () => new Blob(['mini']), ...over }))
  return { fake, onClose, onSaved }
}

const paste = async (value: string) => {
  const area = document.querySelector('textarea')!
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(area, value)
    area.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click('Continuar')
}
const rows = () => [...document.querySelectorAll('.batch-row')]
const names = () => rows().map((r) => r.querySelector<HTMLInputElement>('input')!.value)
const inRow = async (index: number, label: string) => {
  const found = [...rows()[index].querySelectorAll('button')].find((b) => b.textContent === label || b.getAttribute('aria-label') === label || b.querySelector('.picker-name')?.textContent === label)
  if (!found) throw new Error(`sem ${label} na linha ${index}`)
  await act(async () => found.click())
  await wait()
}
const mark = async (index: number, muscle: string) => {
  await inRow(index, 'Músculos')
  await inRow(index, muscle)
}

it('lista colada vira linhas', async () => {
  await sheet()
  await paste('- Supino reto\n\n2) Remada curvada\nsupino   RETO\n')
  expect(names()).toEqual(['Supino reto', 'Remada curvada'])
})

it('sem nomes não avança', async () => {
  await sheet()
  await paste('  \n- \n')
  expect(text()).toContain('Escreva ao menos um nome.')
  expect(rows()).toHaveLength(0)
})

it('no máximo 25', async () => {
  await sheet()
  await paste(Array.from({ length: 26 }, (_, i) => `Exercício ${i}`).join('\n'))
  expect(text()).toContain('São no máximo 25 por vez.')
  expect(rows()).toHaveLength(0)
})

it('salva tudo de uma vez', async () => {
  const { fake, onSaved } = await sheet()
  await paste('Supino reto\nPrancha')
  await mark(0, 'Peitoral esternal')
  await inRow(1, 'Tempo')
  await click('Salvar tudo')
  expect(fake.saves).toHaveLength(1)
  expect(fake.saves[0]).toMatchObject([
    { name: 'Supino reto', measure: 'reps', revision: null, active: true, muscles: [{ muscle: 'peito_esternal', role: 'principal' }] },
    { name: 'Prancha', measure: 'time', revision: null, muscles: [] },
  ])
  expect(onSaved).toHaveBeenCalledTimes(1)
  expect(text()).toContain('2 exercícios salvos.')
})

it('cada linha diz o que falta, e nada é salvo', async () => {
  const { fake } = await sheet(memoryCatalog({ exercises: [exercise({ id: 's', name: 'Supino reto' })] }))
  await paste('supino reto\nRemada curvada')
  await click('Salvar tudo')
  expect(rows()[0].textContent).toContain('Já existe um exercício com esse nome.')
  expect(rows()[1].textContent).toContain('Escolha ao menos um músculo principal.')
  expect(fake.saves).toEqual([])
})

it('dá para tirar uma linha', async () => {
  await sheet()
  await paste('Supino reto\nPrancha')
  await inRow(0, 'Remover Supino reto')
  expect(names()).toEqual(['Prancha'])
})

it('falha mantém o formulário', async () => {
  const fake = memoryCatalog()
  fake.repo.save = async () => {
    throw new CatalogError('Não foi possível salvar.')
  }
  const { onSaved } = await sheet(fake)
  await paste('Supino reto')
  await mark(0, 'Peitoral esternal')
  await click('Salvar tudo')
  expect(text()).toContain('Não foi possível salvar.')
  expect(names()).toEqual(['Supino reto'])
  expect(rows()[0].textContent).toContain('Peitoral esternal')
  expect(onSaved).not.toHaveBeenCalled()
})

it('fechar com linhas pergunta; sem nada fecha direto', async () => {
  const first = await sheet()
  await click('Fechar')
  expect(first.onClose).toHaveBeenCalledTimes(1)
  act(() => root.unmount())
  document.body.innerHTML = ''

  const second = await sheet()
  await paste('Supino reto')
  await click('Fechar')
  expect(second.onClose).not.toHaveBeenCalled()
  expect(text()).toContain('Descartar alterações?')
})

it('a lista abre o cadastro em lote', async () => {
  await render(h(CatalogPage, { service: createCatalogService(memoryCatalog().repo, () => 'f'), load }))
  await click('Em lote')
  expect(text()).toContain('Um nome por linha')
})

it('limpa uma vez por dia', async () => {
  const fake = memoryCatalog({ orphans: ['exercises/x/velho.png'] })
  const orphans = vi.spyOn(fake.repo, 'orphans')
  const service = createCatalogService(fake.repo, () => 'f')
  await render(h(CatalogPage, { service, load }))
  act(() => root.unmount())
  document.body.innerHTML = ''
  await render(h(CatalogPage, { service, load }))
  expect(orphans).toHaveBeenCalledTimes(1)
  expect(fake.removed).toEqual(['exercises/x/velho.png'])
  expect(buttons().length).toBeGreaterThan(0)
})

it('abrir o lote e depois o editor não repete chave no React', async () => {
  const errors = vi.spyOn(console, 'error')
  await render(h(CatalogPage, { service: createCatalogService(memoryCatalog().repo, () => 'f'), load }))
  await click('Em lote')
  await click('Fechar')
  await wait(100)
  await click('Novo exercício')
  expect(errors.mock.calls.filter((call) => String(call[0]).includes('same key'))).toEqual([])
  errors.mockRestore()
})

const later = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}
const settle = async (done: () => void) => {
  await act(async () => done())
  await wait()
}
const attach = async (index: number) => {
  const input = rows()[index].querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { value: [new File(['foto'], 'x.png', { type: 'image/png' })], configurable: true })
  await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
  await wait()
}
const saveAll = () => buttons().find((b) => b.textContent === 'Salvar tudo')!

it('o arquivo fica na linha em que foi escolhido, mesmo que as linhas mudem', async () => {
  const thumb = later<Blob>()
  const { fake } = await sheet(memoryCatalog(), { makeThumb: () => thumb.promise })
  await paste('Um\nDois\nTres')
  await mark(1, 'Peitoral esternal')
  await mark(2, 'Peitoral esternal')
  await attach(1)
  expect(saveAll().disabled).toBe(true)
  await inRow(0, 'Remover Um')
  await settle(() => thumb.resolve(new Blob(['mini'])))
  await click('Salvar tudo')
  expect(fake.saves[0].map((d) => [d.name, !!d.media])).toEqual([['Dois', true], ['Tres', false]])
})

it('tirar a linha que ainda prepara o arquivo libera o salvar', async () => {
  await sheet(memoryCatalog(), { makeThumb: () => new Promise<Blob>(() => {}) })
  await paste('Um\nDois')
  await attach(0)
  expect(saveAll().disabled).toBe(true)
  await inRow(0, 'Remover Um')
  expect(saveAll().disabled).toBe(false)
})

it('"Voltar" guarda o que já foi preenchido', async () => {
  const { fake } = await sheet()
  await paste('Supino reto\nPrancha')
  await mark(0, 'Peitoral esternal')
  await inRow(1, 'Tempo')
  await attach(0)
  await click('Voltar')
  expect(document.querySelector('textarea')!.value).toBe('Supino reto\nPrancha')
  await paste('Supino reto\nPrancha\nRemada curvada')
  expect(names()).toEqual(['Supino reto', 'Prancha', 'Remada curvada'])
  await mark(2, 'Latíssimo do dorso')
  await click('Salvar tudo')
  expect(fake.saves[0].map((d) => [d.measure, d.muscles.length, !!d.media])).toEqual([['reps', 1, true], ['time', 0, false], ['reps', 1, false]])
})

it('enquanto salva, as linhas ficam travadas', async () => {
  const done = later<void>()
  const fake = memoryCatalog()
  fake.repo.save = () => done.promise
  await sheet(fake)
  await paste('Supino reto')
  await mark(0, 'Peitoral esternal')
  await click('Salvar tudo')
  expect(rows()[0].querySelector('input')!.matches(':disabled')).toBe(true)
  expect(rows()[0].querySelector('button[aria-label^="Remover"]')!.matches(':disabled')).toBe(true)
  await settle(() => done.resolve())
})
