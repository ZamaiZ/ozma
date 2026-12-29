import { expect, it } from 'vitest'
import { handleKeepalive } from '../../api/keepalive'

const ok = { ping: async () => {} }
const down = { ping: async () => { throw new Error('x') } }

it('só o cron com o segredo entra', async () => {
  expect((await handleKeepalive(undefined, { secret: 's', deps: ok })).status).toBe(401)
  expect((await handleKeepalive('Bearer errado', { secret: 's', deps: ok })).status).toBe(401)
  expect((await handleKeepalive('Bearer s', { secret: undefined, deps: ok })).status).toBe(401)
  expect((await handleKeepalive('Bearer s', { secret: 's', deps: ok })).status).toBe(200)
  expect((await handleKeepalive('Bearer s', { secret: 's', deps: down })).status).toBe(500)
})
