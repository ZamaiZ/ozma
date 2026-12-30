/** Dublês dos hábitos: um repositório em memória e um cliente Supabase só com o tempo real. */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DayRepository, SleepRepository, WaterRepository } from '../../src/features/day/application/ports'
import type { Period } from '../../src/features/day/domain/essentials'
import type { Item } from '../../src/features/day/domain/item'
import { nightDate, type Night, type Targets } from '../../src/features/day/domain/sleep'
import { WATER_DEFAULTS, type WaterLog, type WaterSettings } from '../../src/features/day/domain/water'
import { userChannel } from '../../src/shared/infra/userChannel'

export function fakeClient() {
  const calls = { channels: [] as string[], configs: [] as unknown[], removed: 0 }
  let auth: (event: string) => void = () => {}
  let broadcast: () => void = () => {}
  const channel = {
    on(_type: string, _filter: unknown, listener: () => void) {
      broadcast = listener
      return channel
    },
    subscribe() {
      return channel
    },
  }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }),
      onAuthStateChange: (listener: (event: string) => void) => {
        auth = listener
        return { data: { subscription: { unsubscribe() {} } } }
      },
    },
    realtime: { setAuth: async () => {} },
    channel: (name: string, config: unknown) => {
      calls.channels.push(name)
      calls.configs.push(config)
      return channel
    },
    removeChannel: async () => void calls.removed++,
  } as unknown as SupabaseClient
  return { client, calls, emit: () => broadcast(), signOut: () => auth('SIGNED_OUT') }
}

export function memoryRepo(seed: { items?: Item[]; periods?: Period[] } = {}) {
  const db = {
    items: [...(seed.items ?? [])],
    periods: [...(seed.periods ?? [])],
    checks: new Set<string>(),
    /** Quando cada item nasceu; sem registro aqui, hoje. */
    created: new Map<string, string>(),
  }
  let next = 0
  const id = () => `n${++next}`
  const realtime = userChannel(fakeClient().client)
  const repo: DayRepository = {
    async read(day) {
      return {
        items: db.items.map((i) => ({ ...i })),
        periods: db.periods.map((p) => ({ ...p })),
        checked: [...db.checks].filter((k) => k.startsWith(`${day}:`)).map((k) => k.slice(day.length + 1)),
      }
    },
    items: async () => db.items.map((i) => ({ ...i })),
    periods: async () => db.periods.map((p) => ({ ...p })),
    async addItem(item) {
      const made = { ...item, id: id(), active: true }
      db.items.push(made)
      return made.id
    },
    async updateItem(itemId, patch) {
      db.items = db.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i))
    },
    async removeItem(itemId) {
      db.items = db.items.filter((i) => i.id !== itemId)
    },
    async openPeriod(itemId, from) {
      db.periods.push({ id: id(), itemId, validFrom: from, validUntil: null })
    },
    async setPeriodEnd(periodId, until) {
      db.periods = db.periods.map((p) => (p.id === periodId ? { ...p, validUntil: until } : p))
    },
    check: async (itemId, day) => void db.checks.add(`${day}:${itemId}`),
    uncheck: async (itemId, day) => void db.checks.delete(`${day}:${itemId}`),
    async history(itemId) {
      return {
        createdAt: db.created.get(itemId) ?? '2026-12-28T12:00:00Z',
        checks: [...db.checks].filter((k) => k.endsWith(`:${itemId}`)).map((k) => k.slice(0, 10)),
      }
    },
    exportAll: async () => ({ itens: db.items }),
    watch: realtime.watch,
  }
  return { repo, db }
}

export function memoryWater(seed: { logs?: (WaterLog & { day: string })[]; settings?: WaterSettings } = {}) {
  const db = { logs: [...(seed.logs ?? [])], settings: seed.settings ?? { ...WATER_DEFAULTS } }
  const realtime = userChannel(fakeClient().client)
  const repo: WaterRepository = {
    logs: async (day) => db.logs.filter((l) => l.day === day).map(({ id, ml, goalMl }) => ({ id, ml, goalMl })),
    add: async (log) => void db.logs.push({ ...log }),
    remove: async (id) => void (db.logs = db.logs.filter((l) => l.id !== id)),
    settings: async () => ({ ...db.settings }),
    saveSettings: async (settings) => void (db.settings = { ...settings }),
    exportAll: async () => ({ lancamentos: db.logs, ajustes: db.settings }),
    watch: realtime.watch,
  }
  return { repo, db }
}

export function memorySleep(seed: { nights?: Night[]; targets?: Targets } = {}) {
  const db = { nights: (seed.nights ?? []).map((n) => ({ ...n })), targets: seed.targets ?? { sleep: null, wake: null } }
  let next = 0
  const realtime = userChannel(fakeClient().client)
  const repo: SleepRepository = {
    nights: async (dates) => db.nights.filter((n) => dates.includes(nightDate(n) ?? '')).map((n) => ({ ...n })),
    async openNight() {
      const open = db.nights.find((n) => n.wokeAt === null)
      return open ? { ...open } : null
    },
    async insert(night) {
      const id = `s${++next}`
      db.nights.push({ id, ...night })
      return id
    },
    update: async (id, patch) => void (db.nights = db.nights.map((n) => (n.id === id ? { ...n, ...patch } : n))),
    remove: async (id) => void (db.nights = db.nights.filter((n) => n.id !== id)),
    targets: async () => ({ ...db.targets }),
    saveTargets: async (targets) => void (db.targets = { ...targets }),
    exportAll: async () => ({ noites: db.nights, horarios: db.targets }),
    watch: realtime.watch,
  }
  return { repo, db }
}

export const item = (itemId: string, over: Partial<Item> = {}): Item =>({ id: itemId, title: `Hábito ${itemId}`, block: 'morning', time: null, position: 0, active: true, ...over })
export const period = (itemId: string, validFrom: string, validUntil: string | null = null): Period => ({ id: `p-${itemId}`, itemId, validFrom, validUntil })
