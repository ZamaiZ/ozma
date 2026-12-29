import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')

it('a fonte do app é a Source Sans 3, hospedada no próprio app', () => {
  expect(read('src/shared/theme/tokens.css')).toMatch(/--font:\s*'Source Sans 3 Variable'/)
  expect(read('src/shared/theme/base.css')).toContain("@import '@fontsource-variable/source-sans-3';")
  expect(Object.keys(JSON.parse(read('package.json')).dependencies)).toContain('@fontsource-variable/source-sans-3')
  for (const file of ['package.json', 'src/shared/theme/base.css', 'src/shared/theme/tokens.css']) expect(read(file).toLowerCase(), file).not.toContain('outfit')
})

it('os títulos de tela são em peso 600, mais fechados', () => {
  expect(read('src/shared/theme/base.css')).toMatch(/\nh1 \{[^}]*font-weight: 600;[^}]*letter-spacing: -0\.02em;/)
})
