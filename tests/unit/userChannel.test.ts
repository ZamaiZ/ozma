// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { supabaseProfileRepository } from '../../src/features/auth/infrastructure/supabaseProfileRepository'
import { supabaseDayRepository } from '../../src/features/day/infrastructure/supabaseDayRepository'
import { fakeClient } from './dayFakes'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('dois repositórios ouvindo abrem um canal só, e sair o fecha', async () => {
  const { client, calls, emit, signOut } = fakeClient()
  const profile = vi.fn()
  const day = vi.fn()
  const stopProfile = supabaseProfileRepository(client).watch(profile)
  const stopDay = supabaseDayRepository(client).watch(day)
  await vi.advanceTimersByTimeAsync(0)
  expect(calls.channels).toEqual(['user:u1'])

  emit()
  await vi.advanceTimersByTimeAsync(120)
  expect([profile.mock.calls.length, day.mock.calls.length]).toEqual([1, 1])

  stopProfile()
  window.dispatchEvent(new Event('focus'))
  await vi.advanceTimersByTimeAsync(120)
  expect([profile.mock.calls.length, day.mock.calls.length]).toEqual([1, 2])
  stopDay()

  signOut()
  await vi.advanceTimersByTimeAsync(0)
  expect(calls.removed).toBe(1)
})

it('voltar a ver a tela recarrega, e parar de ouvir encerra', async () => {
  const listener = vi.fn()
  const stop = supabaseDayRepository(fakeClient().client).watch(listener)
  await vi.advanceTimersByTimeAsync(0)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(120)
  expect(listener).toHaveBeenCalledTimes(1)
  stop()
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(120)
  expect(listener).toHaveBeenCalledTimes(1)
})
