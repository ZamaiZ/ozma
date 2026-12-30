// @vitest-environment node
import { expect, it } from 'vitest'
import { createCatalogService } from '../../src/features/catalog/application/catalogService'
import type { NewMedia } from '../../src/features/catalog/application/ports'
import type { ExerciseDraft } from '../../src/features/catalog/domain/exercise'
import { draft, exercise, media, memoryCatalog } from './catalogFakes'

const counter = () => {
  let n = 0
  return () => `f${++n}`
}
const entry = (id: string, name: string, file?: NewMedia, over: Partial<ExerciseDraft> = {}) => ({ draft: draft({ id, name, ...over }), media: file })

it('salva com o nome limpo e a mídia no caminho do exercício', async () => {
  const fake = memoryCatalog()
  const saved = await createCatalogService(fake.repo, counter()).save([entry('a', '  Supino   inclinado ', media())])
  expect(saved).toEqual(fake.saves[0])
  expect(fake.saves[0][0].name).toBe('Supino inclinado')
  expect(fake.saves[0][0].media).toEqual({ kind: 'image', path: 'exercises/a/f1.jpg', thumbPath: 'exercises/a/f1-thumb.webp', mime: 'image/jpeg', bytes: 4 })
  expect(fake.uploaded).toEqual(['exercises/a/f1.jpg', 'exercises/a/f1-thumb.webp'])
})

it('sem arquivo novo, mantém a mídia que já tinha', async () => {
  const kept = { kind: 'image' as const, path: 'exercises/e1/x.jpg', thumbPath: 'exercises/e1/x-thumb.webp', mime: 'image/jpeg', bytes: 9 }
  const fake = memoryCatalog({ exercises: [exercise({ media: kept })] })
  await createCatalogService(fake.repo, counter()).save([entry('e1', 'Supino', undefined, { revision: 1, media: kept })])
  expect(fake.saves[0][0]).toMatchObject({ revision: 1, media: kept })
  expect(fake.uploaded).toEqual([])
})

it('falha no meio não grava, e a nova tentativa só envia o que falta', async () => {
  const fake = memoryCatalog()
  const service = createCatalogService(fake.repo, counter())
  const entries = [entry('a', 'Um', media()), entry('b', 'Dois', media())]
  fake.failUpload = (n) => n === 3
  await expect(service.save(entries)).rejects.toThrow()
  expect(fake.saves).toHaveLength(0)
  fake.failUpload = () => false
  await service.save(entries)
  expect(fake.uploaded).toHaveLength(4)
  expect(new Set(fake.uploaded).size).toBe(4)
  expect(fake.saves[0].map((d) => d.media!.path.startsWith(`exercises/${d.id}/`))).toEqual([true, true])
})

it('confere antes de enviar qualquer arquivo', async () => {
  const fake = memoryCatalog({ exercises: [exercise({ name: 'Remada' })] })
  const service = createCatalogService(fake.repo, counter())
  await expect(service.save([entry('a', 'Um', media(), { muscles: [] })])).rejects.toThrow('Escolha ao menos um músculo principal.')
  await expect(service.save([entry('a', 'remada', media())])).rejects.toThrow('Já existe um exercício com esse nome.')
  await expect(service.save([entry('a', 'Um', { ...media(), mime: 'image/heic' })])).rejects.toThrow('Envie JPG, PNG, WebP, GIF, MP4 ou WebM.')
  expect(fake.uploaded).toEqual([])
  expect(fake.saves).toEqual([])
})

it('conta o andamento do envio até o fim', async () => {
  const fake = memoryCatalog()
  const seen: number[] = []
  await createCatalogService(fake.repo, counter()).save([entry('a', 'Um', media())], (ratio) => seen.push(ratio))
  expect(seen.at(-1)).toBe(1)
  expect(seen).toEqual([...seen].sort((a, b) => a - b))
  expect(seen[0]).toBeGreaterThan(0)
  expect(seen[0]).toBeLessThan(1)
})

it('excluir manda a revisão que está na tela', async () => {
  const fake = memoryCatalog({ exercises: [exercise({ revision: 3 })] })
  const service = createCatalogService(fake.repo, counter())
  await expect(service.remove(exercise({ revision: 2 }))).rejects.toThrow('Alguém alterou este exercício.')
  await service.remove(exercise({ revision: 3 }))
  expect(fake.exercises).toEqual([])
})

it('limpeza apaga os órfãos', async () => {
  const fake = memoryCatalog({ orphans: ['exercises/x/1.jpg', 'exercises/x/1-thumb.webp'] })
  await createCatalogService(fake.repo, counter()).cleanup()
  expect(fake.removed).toEqual(['exercises/x/1.jpg', 'exercises/x/1-thumb.webp'])
})
