// @vitest-environment jsdom
import { act, createElement as h, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { createCatalogService } from '../../src/features/catalog/application/catalogService'
import { CatalogError } from '../../src/features/catalog/application/ports'
import { CatalogPage } from '../../src/features/catalog/presentation/CatalogPage'
import { ExerciseEditor } from '../../src/features/catalog/presentation/ExerciseEditor'
import type { BodyImage } from '../../src/shared/lib/body/types'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { exercise, memoryCatalog } from './catalogFakes'
import { buttons, click, field, setupDom, text, type, wait } from './screen'

beforeAll(() => {
  setupDom()
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})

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

type Props = ComponentProps<typeof ExerciseEditor>

async function editor(fake = memoryCatalog(), over: Partial<Props> = {}) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const service = createCatalogService(fake.repo, () => 'f')
  await render(h(ExerciseEditor, { service, exercise: null, others: [], onClose, onSaved, makeThumb: async () => new Blob(['mini'], { type: 'image/webp' }), load, ...over }))
  return { fake, onClose, onSaved }
}

const SUPINO = exercise({ id: 's', name: 'Supino reto', revision: 1 })
const toggleActive = async () => {
  await act(async () => document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
}
const pick = async (file: File) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
  await wait()
}
const muscle = (name: string) => buttons().find((b) => b.querySelector('.picker-name')?.textContent === name)!
const tap = async (name: string) => {
  await act(async () => muscle(name).click())
  await wait()
}

it('não salva sem principal', async () => {
  const { fake, onSaved } = await editor()
  await type('Nome', 'Supino reto')
  await click('Salvar')
  expect(text()).toContain('Escolha ao menos um músculo principal.')
  expect(fake.saves).toEqual([])
  expect(onSaved).not.toHaveBeenCalled()
})

it('seletor alterna os papéis', async () => {
  await editor()
  const label = () => muscle('Peitoral esternal').getAttribute('aria-label')
  expect(label()).toBe('Peitoral esternal')
  await tap('Peitoral esternal')
  expect(label()).toBe('Peitoral esternal: principal')
  await tap('Peitoral esternal')
  expect(label()).toBe('Peitoral esternal: auxiliar')
  await tap('Peitoral esternal')
  expect(label()).toBe('Peitoral esternal')
})

it('salva o rascunho novo', async () => {
  const { fake, onSaved } = await editor()
  await type('Nome', '  Supino   reto ')
  await tap('Peitoral esternal')
  await click('Salvar')
  expect(fake.saves[0][0]).toMatchObject({ name: 'Supino reto', measure: 'reps', active: true, revision: null, media: null, muscles: [{ muscle: 'peito_esternal', role: 'principal' }] })
  expect(fake.saves[0][0].id).toMatch(/^[0-9a-f-]{36}$/)
  expect(onSaved).toHaveBeenCalledTimes(1)
})

it('na edição manda a revisão atual, e tempo dispensa músculo', async () => {
  const current = { ...SUPINO, revision: 4 }
  const { fake } = await editor(memoryCatalog({ exercises: [current] }), { exercise: current })
  await click('Tempo')
  await tap('Peitoral esternal') // principal para auxiliar
  await click('Salvar')
  expect(fake.saves[0][0]).toMatchObject({ id: 's', measure: 'time', revision: 4, muscles: [{ muscle: 'peito_esternal', role: 'auxiliar' }] })
})

it('envia o arquivo escolhido, com prévia', async () => {
  const { fake } = await editor()
  await type('Nome', 'Supino reto')
  await tap('Peitoral esternal')
  await pick(new File(['foto'], 'supino.png', { type: 'image/png' }))
  expect(document.querySelector('.media-preview')).not.toBeNull()
  await click('Salvar')
  expect(fake.uploaded).toHaveLength(2)
  expect(fake.saves[0][0].media).toMatchObject({ kind: 'image', mime: 'image/png', bytes: 4 })
})

it('arquivo grande é recusado na escolha', async () => {
  await editor()
  await pick(new File([new Uint8Array(11 * 1024 * 1024)], 'grande.png', { type: 'image/png' }))
  expect(text()).toContain('A imagem vai até 10 MB.')
  expect(document.querySelector('.media-preview')).toBeNull()
})

it('mudou em outro lugar: avisa e mantém o que foi digitado', async () => {
  const fake = memoryCatalog({ exercises: [{ ...SUPINO, revision: 2 }] })
  const { onSaved } = await editor(fake, { exercise: SUPINO })
  await type('Nome', 'Supino com barra')
  await click('Salvar')
  expect(text()).toContain('Alguém alterou este exercício. Reabra e tente de novo.')
  expect(field('Nome').value).toBe('Supino com barra')
  expect(onSaved).not.toHaveBeenCalled()
})

it('desativar tem volta', async () => {
  const fake = memoryCatalog({ exercises: [SUPINO] })
  const { onSaved } = await editor(fake, { exercise: SUPINO })
  await toggleActive()
  await click('Salvar')
  expect(text()).toContain('Exercício desativado.')
  await click('Desfazer')
  expect(fake.saves[1][0]).toMatchObject({ active: true, revision: 2 })
  expect(fake.exercises[0]).toMatchObject({ active: true, revision: 3 })
  expect(onSaved).toHaveBeenCalledTimes(2)
})

const confirmDelete = async () => {
  await click('Excluir')
  expect(text()).toContain('Excluir exercício?')
  await act(async () => buttons().filter((b) => b.textContent === 'Excluir').at(-1)!.click())
  await wait()
}

it('excluir pede confirmação', async () => {
  const fake = memoryCatalog({ exercises: [SUPINO] })
  const { onSaved } = await editor(fake, { exercise: SUPINO })
  await confirmDelete()
  expect(fake.exercises).toEqual([])
  expect(onSaved).toHaveBeenCalledTimes(1)
})

it('em uso não exclui', async () => {
  const fake = memoryCatalog({ exercises: [SUPINO] })
  fake.repo.remove = async () => {
    throw new CatalogError('Este exercício está em uso. Desative em vez de excluir.')
  }
  const { onSaved } = await editor(fake, { exercise: SUPINO })
  await confirmDelete()
  expect(text()).toContain('Este exercício está em uso. Desative em vez de excluir.')
  expect(onSaved).not.toHaveBeenCalled()
})

it('fechar com mudança pergunta; sem mudança fecha direto', async () => {
  const first = await editor(memoryCatalog(), { exercise: SUPINO })
  await click('Fechar')
  expect(first.onClose).toHaveBeenCalledTimes(1)
  act(() => root.unmount())
  document.body.innerHTML = ''

  const second = await editor(memoryCatalog(), { exercise: SUPINO })
  await type('Nome', 'Outro')
  await click('Fechar')
  expect(second.onClose).not.toHaveBeenCalled()
  expect(text()).toContain('Descartar alterações?')
  await click('Descartar')
  expect(second.onClose).toHaveBeenCalledTimes(1)
})

it('mostra o histórico de alterações', async () => {
  const history = [{ at: '2026-12-29T15:30:00Z', action: 'create' as const, before: null, after: SUPINO }]
  await editor(memoryCatalog({ exercises: [SUPINO], history }), { exercise: SUPINO })
  await click('Alterações')
  expect(text()).toContain('Criado')
  expect(text()).toContain('29/12')
})

it('a lista abre o editor para um exercício novo ou um cartão', async () => {
  const fake = memoryCatalog({ exercises: [SUPINO] })
  await render(h(CatalogPage, { service: createCatalogService(fake.repo, () => 'f'), load }))
  await click('Novo exercício')
  expect(field('Nome').value).toBe('')
  await click('Fechar')
  await wait(100)
  await act(async () => document.querySelector<HTMLButtonElement>('.exercise-card')!.click())
  await wait()
  expect([...document.querySelectorAll<HTMLInputElement>('input')].some((i) => i.value === 'Supino reto')).toBe(true)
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
const save = () => buttons().find((b) => b.textContent === 'Salvar')!

it('não salva enquanto o arquivo ainda está sendo preparado', async () => {
  const thumb = later<Blob>()
  const { fake } = await editor(memoryCatalog(), { makeThumb: () => thumb.promise })
  await type('Nome', 'Supino reto')
  await tap('Peitoral esternal')
  await pick(new File(['foto'], 'supino.png', { type: 'image/png' }))
  expect(text()).toContain('Preparando o arquivo…')
  expect(save().disabled).toBe(true)
  await act(async () => void document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  expect(fake.saves).toEqual([])
  await settle(() => thumb.resolve(new Blob(['mini'])))
  expect(text()).not.toContain('Preparando o arquivo…')
  await click('Salvar')
  expect(fake.saves[0][0].media).toMatchObject({ kind: 'image' })
})

it('um arquivo lento não passa por cima do escolhido depois', async () => {
  const slow = later<Blob>()
  const makeThumb = vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValue(new Blob(['mini']))
  const { fake } = await editor(memoryCatalog(), { makeThumb })
  await type('Nome', 'Supino reto')
  await tap('Peitoral esternal')
  await pick(new File(['primeiro'], 'a.png', { type: 'image/png' }))
  await pick(new File(['segundo arquivo'], 'b.gif', { type: 'image/gif' }))
  await settle(() => slow.resolve(new Blob(['atrasado'])))
  await click('Salvar')
  expect(fake.saves[0][0].media).toMatchObject({ mime: 'image/gif' })
})

it('enquanto salva, o formulário fica travado', async () => {
  const done = later<void>()
  const fake = memoryCatalog()
  fake.repo.save = () => done.promise
  await editor(fake)
  await type('Nome', 'Supino reto')
  await tap('Peitoral esternal')
  await click('Salvar')
  expect(field('Nome').matches(':disabled')).toBe(true)
  expect(muscle('Peitoral esternal').matches(':disabled')).toBe(true)
  await settle(() => done.resolve())
})

it('o "Desfazer" não fecha o editor que foi aberto depois', async () => {
  const fake = memoryCatalog({ exercises: [SUPINO, exercise({ id: 'r', name: 'Remada', revision: 1 })] })
  await render(h(CatalogPage, { service: createCatalogService(fake.repo, () => 'f'), load }))
  const card = async (name: string) => {
    await act(async () => [...document.querySelectorAll<HTMLButtonElement>('.exercise-card')].find((c) => c.querySelector('b')!.textContent === name)!.click())
    await wait()
  }
  await card('Supino reto')
  await toggleActive()
  await click('Salvar')
  await wait(100)
  await card('Remada')
  const typed = () => [...document.querySelectorAll<HTMLInputElement>('input[autocomplete="off"]')].at(-1)!
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(typed(), 'Remada digitada')
    typed().dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click('Desfazer')
  await wait(100)
  expect(fake.exercises.find((e) => e.id === 's')!.active).toBe(true)
  expect(typed().value).toBe('Remada digitada')
  expect([...document.querySelectorAll('[role="dialog"]')].some((d) => d.querySelector('h2')?.textContent === 'Editar exercício' && (d.parentElement as HTMLElement).style.pointerEvents !== 'none')).toBe(true)
})
