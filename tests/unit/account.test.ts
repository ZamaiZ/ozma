// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { AuthProvider } from '../../src/features/auth/presentation/context'
import { ExportRow } from '../../src/features/auth/presentation/DataSection'
import { buildExport } from '../../src/features/auth/domain/export'
import { ageOn, formatHeight, parseHeight, readProfileForm, validateProfile } from '../../src/features/auth/domain/profile'
import { coalesce } from '../../src/shared/lib/coalesce'
import { localDay } from '../../src/shared/lib/day'

const today = '2026-12-28'
const empty = { name: '', birthDate: null, heightCm: null }

it('idade', () => {
  expect(ageOn('1990-03-10', today)).toBe(36)
  expect(ageOn('1990-12-28', today)).toBe(36)
  expect(ageOn('1990-12-29', today)).toBe(35)
  expect(ageOn('2004-02-29', '2027-02-28')).toBe(22)
})

it('altura em metros ou centímetros', () => {
  expect(parseHeight('1,80')).toBe(180)
  expect(parseHeight('1.80')).toBe(180)
  expect(parseHeight('180')).toBe(180)
  expect(parseHeight('')).toBeNull()
  expect(parseHeight('abc')).toBeNull()
  expect(formatHeight(180)).toBe('1,80')
  expect(formatHeight(null)).toBe('')
})

it('perfil inválido não grava', () => {
  expect(validateProfile({ ...empty, birthDate: '2027-01-01' }, today)).toBe('A data de nascimento está no futuro.')
  expect(validateProfile({ ...empty, birthDate: '1899-12-31' }, today)).toBe('Confira a data de nascimento.')
  expect(validateProfile({ ...empty, heightCm: 99 }, today)).toBe('A altura vai de 1,00 a 2,50 m.')
  expect(validateProfile({ ...empty, name: 'x'.repeat(61) }, today)).toBe('O nome vai até 60 caracteres.')
  expect(validateProfile(empty, today)).toBeNull()
})

it('o formulário não transforma texto inválido em campo vazio', () => {
  expect(readProfileForm({ name: ' Ana ', birthDate: '', height: '1,80' }, today)).toEqual({
    profile: { name: 'Ana', birthDate: null, heightCm: 180 },
    problem: null,
  })
  expect(readProfileForm({ name: '', birthDate: '', height: 'um e oitenta' }, today).problem).toBe('Informe a altura em metros, como 1,75.')
  expect(readProfileForm({ name: '', birthDate: '01/01/2027', height: '' }, today).problem).toBe('A data de nascimento está no futuro.')
  expect(readProfileForm({ name: '', birthDate: '10/03/1990', height: '' }, today).profile.birthDate).toBe('1990-03-10')
  expect(readProfileForm({ name: '', birthDate: '31/02/1990', height: '' }, today).problem).toBe('Informe a data como 31/12/1990.')
  expect(readProfileForm({ name: '', birthDate: '10/03', height: '' }, today).problem).toBe('Informe a data como 31/12/1990.')
})

it('o dia é o de São Paulo', () => {
  expect(localDay(new Date('2026-12-29T02:00:00Z'))).toBe('2026-12-28')
})

it('avisos juntos viram uma carga', () => {
  vi.useFakeTimers()
  const load = vi.fn()
  const c = coalesce(load, 120)
  c.run()
  c.run()
  vi.advanceTimersByTime(120)
  expect(load).toHaveBeenCalledTimes(1)
  c.run()
  c.cancel()
  vi.advanceTimersByTime(500)
  expect(load).toHaveBeenCalledTimes(1)
  vi.useRealTimers()
})

it('exportação', () => {
  expect(JSON.parse(buildExport({ perfil: empty }, '2026-12-28T12:00:00Z'))).toEqual({
    app: 'ozma',
    versao: 1,
    exportadoEm: '2026-12-28T12:00:00Z',
    perfil: empty,
  })
})

it('o arquivo exportado tem perfil e habitos', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  let file: Blob | undefined
  URL.createObjectURL = (blob) => ((file = blob as Blob), 'blob:x')
  URL.revokeObjectURL = () => {}
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const profiles = { load: async () => empty } as never
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(h(AuthProvider, { gateway: {} as never, profiles, exportParts: async () => ({ habitos: { itens: [1] } }), children: h(ExportRow) })))
  await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Exportar'))!.click())
  const content = await new Promise<string>((done) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result as string)
    reader.readAsText(file!)
  })
  expect(JSON.parse(content)).toMatchObject({ app: 'ozma', perfil: empty, habitos: { itens: [1] } })
  act(() => root.unmount())
  click.mockRestore()
})
