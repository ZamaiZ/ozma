import { expect, it } from 'vitest'
import { initialScripts } from '../../tools/check-bundle'

it('lista o script de entrada e os pré-carregados', () => {
  const html = '<script type="module" crossorigin src="/assets/i.js"></script><link rel="modulepreload" crossorigin href="/assets/v.js">'
  expect(initialScripts(html)).toEqual(['/assets/i.js', '/assets/v.js'])
})
