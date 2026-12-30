# Treino, fatia 1: figura e catálogo · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar a figura do corpo com os 42 músculos tocáveis, o catálogo de exercícios com mídia e a biblioteca pronta.

**Architecture:** Uma ferramenta (`tools/build-body.ts`) gera as imagens a partir do atlas. A lista de músculos e a lógica de pintura ficam em `src/shared/lib`; o componente da figura em `src/shared/ui/body`. O catálogo é uma funcionalidade em quatro camadas (`src/features/catalog`), com escrita só por funções do banco; a tela Músculos vive em `src/features/body` e recebe os exercícios por `src/app`.

**Tech Stack:** Vite, React 19, TypeScript, React Router, Supabase (Postgres, RLS, Storage, Realtime), Vitest (jsdom), `react-icons/fa6`, `sharp` e `three` (só na ferramenta), `tus-js-client` (envio retomável, sob demanda), CSS com os tokens Névoa.

**Spec:** [`../specs/2026-12-29-treino-design.md`](../specs/2026-12-29-treino-design.md)

## Global Constraints

- Nenhum `git add` nem `git commit`. Os passos de commit da skill não se aplicam. Executar nesta pasta, sem worktree (o trabalho fica sem commit).
- Nunca `supabase db reset`. Aplicar migration local com `pnpm exec supabase migration up`.
- Nada é aplicado no Supabase remoto nem publicado por quem executa.
- Nenhum dado pessoal em código, seed, migration ou log. O v1 (`../ozma`) não é alterado.
- JavaScript inicial de até 180 kB (`pnpm build` falha acima disso). Hoje está em cerca de 177: nada de figura, músculos ou catálogo entra no pacote inicial.
- Português do Brasil, celular primeiro, 360 px sem rolagem lateral, temas claro e escuro, contraste AA, movimento reduzido, ícones de `react-icons/fa6`.
- Sem vermelho nem bronca para músculo abaixo da meta.
- Toda tela tem carregando, vazio e erro com "Tentar de novo". Gravação que falha volta atrás e avisa.
- `tests/arch` passa: `shared/lib` e `domain` puros; `application` sem pacotes; uma funcionalidade só importa `domain` e `application` de outra.
- Cada tarefa termina com `pnpm test` e `pnpm exec tsc --noEmit` sem erro.

**Antes de começar, pedir o sim do usuário para três downloads:** `three@0.188.0` (npm, desenvolvimento, 19 MB instalado), `tus-js-client@4.3.1` (npm, 2,6 MB mais dependências pequenas) e `SkeletalSystem100.fbx` (41.339.660 bytes, `https://raw.githubusercontent.com/Z-Anatomy/Unity-app_Z-Anatomy/PC-Version/Resources/Models/FBX/SkeletalSystem100.fbx`). O atlas muscular já está em `docs/superpowers/mockups/atlas/MuscularSystem100.fbx`.

## Review Focus

1. A figura não carrega (sem rede): grupos, lista e folha continuam funcionando, com "Tentar de novo" (Tarefas 4 e 8).
2. O envio cai no meio de um lote: nada é gravado, o formulário fica preenchido e a nova tentativa não reenvia o que já subiu (Tarefa 6).
3. Nome igual com outra caixa, acento ou espaços: recusado com mensagem (Tarefas 5 e 6).
4. Toque em tendão, osso, vão ou fora do corpo não escolhe músculo errado; músculo fino é alcançável pela folga do toque (Tarefa 3).
5. Salvar um exercício mudado ou excluído em outro aparelho: avisa, sem sobrescrever nem recriar (Tarefas 5 e 10).

## Decisões deste plano que o desenho não fixava

- Exercício por tempo pode ficar sem músculo; por carga e repetições exige um principal.
- O histórico do catálogo é gravado pelas funções `catalog_save` e `catalog_delete`, único caminho de escrita.
- A limpeza de órfãos roda quando o admin abre o Catálogo, no máximo uma vez por dia, para não criar chave de serviço.
- A visão em tabela só aparece a partir de 720 px.
- Na fatia 1 a tela Músculos não tem seletor de período, séries, barra nem edição de meta: entram na fatia 4, com os dados.
- A imagem tem 900 px de largura, o que cabe em 1 MB. Na aproximação máxima em tela 3× há ampliação de cerca de 1,8×; se ficar mole no aceite, o usuário decide entre aumentar o limite e reduzir a aproximação.
- `/treino` leva a `/treino/musculos`; a barra Treinar · Músculos · Evolução aparece quando houver a segunda parte.
- São duas migrations: `0006` (catálogo) e `0007` (biblioteca, gerada por ferramenta).

---

### Task 1: Lista de músculos

**Files:**
- Create: `src/shared/lib/muscles.ts`
- Test: `tests/unit/muscles.test.ts`

**Interfaces:**
- Produces:
  - `GROUPS: readonly { id: GroupId; name: string }[]`, `GroupId = 'peito'|'costas'|'ombros'|'biceps'|'triceps'|'antebraco'|'core'|'pernas'|'pescoco'`
  - `MUSCLE_IDS` (tupla de 42), `MuscleId`, `MUSCLES: readonly { id: MuscleId; name: string; group: GroupId }[]` (mesma ordem de `MUSCLE_IDS`)
  - `muscle(id)`, `musclesOf(group: GroupId)`, `defaultTarget(id: MuscleId): { min: number; max: number } | null`
  - `Role = 'principal'|'auxiliar'`, `MuscleLink = { muscle: MuscleId; role: Role }`

A ordem de `MUSCLE_IDS` é a da lista em `docs/superpowers/mockups/treino-spike/muscles.mjs` (o índice no mapa é a posição mais 1). Nomes e grupos: seção 7 do desenho; os três bíceps e tríceps se chamam "Bíceps, cabeça longa" e assim por diante; `posteriores` é "Posteriores da coxa".

- [ ] **Step 1: Escrever o teste**

```ts
it('são 42 músculos em 9 grupos, sem repetição', () => {
  expect(MUSCLE_IDS).toHaveLength(42)
  expect(new Set(MUSCLE_IDS).size).toBe(42)
  expect(MUSCLES.map((m) => m.id)).toEqual([...MUSCLE_IDS])
  expect(GROUPS.map((g) => musclesOf(g.id).length)).toEqual([5, 8, 4, 3, 4, 4, 4, 9, 1])
  expect(MUSCLE_IDS[0]).toBe('latissimo')
  expect(MUSCLE_IDS[41]).toBe('cervical')
  expect(muscle('braquiorradial').group).toBe('antebraco')
})
it('só os 17 principais começam com meta de 10 a 20', () => {
  expect(MUSCLE_IDS.filter((id) => defaultTarget(id))).toHaveLength(17)
  expect(defaultTarget('reto_abdominal')).toEqual({ min: 10, max: 20 })
  expect(defaultTarget('manguito')).toBeNull()
})
```

- [ ] **Step 2: Rodar** `pnpm exec vitest run tests/unit/muscles.test.ts` e ver falhar (módulo não existe).
- [ ] **Step 3: Implementar** `src/shared/lib/muscles.ts`.
- [ ] **Step 4: Rodar de novo** e ver passar.

---

### Task 2: Ferramenta e imagens da figura

**Files:**
- Create: `tools/build-body.ts`, `tools/body/atlas.ts` (regex por `MuscleId`, `hidden`, `removedInDeep`), `tools/body/load.ts`, `tools/body/raster.ts`, `tools/body/three.d.ts` (`declare module` para `three` e o `FBXLoader`, sem `@types`)
- Create (gerados): `public/img/body/{front,back}-{sup,deep}-{look.webp,map.png,thumb-look.webp,thumb-map.png}`, `public/img/body/LICENSE.txt`, `src/shared/lib/body/index.json`
- Modify: `package.json` (`three` em `devDependencies`)
- Test: `tests/unit/bodyAssets.test.ts`

**Interfaces:**
- Consumes: `MUSCLE_IDS` (Tarefa 1).
- Produces:
  - `index.json`: `{ width, height, thumb: { width, height }, muscles: MuscleId[], views: { [view]: { [muscleId]: [pixels, x0, y0, x1, y1] } } }`; `pixels` conta só músculo (sem tendão nem osso); músculo ausente da vista não aparece.
  - Mapa: R = posição do músculo mais 1 (0 = nenhum), G = 255 tendão, 128 preenchimento ou osso, 0 músculo.
  - `look`: cinza com transparência.
  - Uso: `node --max-old-space-size=8192 tools/build-body.ts <MuscularSystem100.fbx> [SkeletalSystem100.fbx]`

- [ ] **Step 1: Instalar** `pnpm add -D three@0.188.0` (com o sim do usuário).
- [ ] **Step 2: Escrever o teste dos ativos**

```ts
const VIEWS = ['front-sup', 'back-sup', 'front-deep', 'back-deep']
const index = JSON.parse(readFileSync('src/shared/lib/body/index.json', 'utf8'))
const dir = 'public/img/body'
// contagem comparável entre resoluções (base 760×1800 da prova)
const seen = (view: string, id: string) => ((index.views[view][id]?.[0] ?? 0) * 760 * 1800) / (index.width * index.height)

it('o índice segue a lista de músculos e a figura é nítida', () => {
  expect(index.muscles).toEqual([...MUSCLE_IDS])
  expect(index.width).toBeGreaterThanOrEqual(900)
})
it('todo músculo aparece em alguma vista', () => {
  for (const id of MUSCLE_IDS) expect(Math.max(...VIEWS.map((v) => seen(v, id))), id).toBeGreaterThanOrEqual(1500)
})
it('o reto abdominal se vê pela frente', () => expect(seen('front-sup', 'reto_abdominal')).toBeGreaterThan(20000))
it('as imagens existem e somam até 1 MB', () => {
  for (const v of VIEWS) for (const f of ['look.webp', 'map.png', 'thumb-look.webp', 'thumb-map.png']) expect(existsSync(`${dir}/${v}-${f}`)).toBe(true)
  expect(readdirSync(dir).reduce((sum, f) => sum + statSync(`${dir}/${f}`).size, 0)).toBeLessThanOrEqual(1_000_000)
})
it('os créditos acompanham as imagens', () => {
  const license = readFileSync(`${dir}/LICENSE.txt`, 'utf8')
  for (const part of ['BodyParts3D', 'CC BY-SA 2.1 JP', 'Z-Anatomy', 'CC BY-SA 4.0']) expect(license).toContain(part)
})
```

- [ ] **Step 3: Rodar** `pnpm exec vitest run tests/unit/bodyAssets.test.ts` e ver falhar.
- [ ] **Step 4: Portar a prova** de `docs/superpowers/mockups/treino-spike/{load,muscles,render}.mjs` para TypeScript, com estas diferenças:
  - saída `900×2130` (superamostragem 2) e miniatura `150×355`;
  - as distâncias em pixel da prova (raios da oclusão, vizinhança da borda) escalam por `900 / 760`;
  - `look` em WebP (`quality 80`, `alphaQuality 90`) e mapa em PNG (`compressionLevel 9`), via `sharp`; miniatura do mapa reduzida com vizinho mais próximo;
  - grava `index.json` e `LICENSE.txt`; sai a prancha de conferência;
  - mantém o reto abdominal visível através do oblíquo externo (`seeThrough`);
  - se o esqueleto for passado, as malhas dele entram no desenho com G = 128, na ordem de profundidade, sem marcar músculo.
- [ ] **Step 5: Baixar o esqueleto** para `docs/superpowers/mockups/atlas/` (com o sim do usuário) e gerar. Sem o sim, gerar só com o atlas muscular.
- [ ] **Step 6: Rodar o teste** e ver passar.
- [ ] **Step 7: Conferir com os olhos** as quatro vistas (abrir os `look` junto com o mapa colorido): sem vão na cintura da profunda, abdômen com o reto, rosto e mãos sem buracos. Se o total passar de 1 MB, baixar a qualidade do WebP antes da resolução.

---

### Task 3: Pintura, toque e enquadramento

**Files:**
- Create: `src/shared/lib/body/types.ts`, `src/shared/lib/body/pixels.ts`, `src/shared/lib/body/views.ts`, `src/shared/lib/body/palette.ts`
- Test: `tests/unit/bodyPixels.test.ts`, `tests/unit/bodyViews.test.ts`

**Interfaces:**
- Consumes: `MuscleId`, `MuscleLink` (Tarefa 1); `index.json` (Tarefa 2).
- Produces:
  - `View = 'front-sup'|'back-sup'|'front-deep'|'back-deep'`, `Level = 1|2|3|4`, `Theme = 'light'|'dark'`, `BodyImage = { width: number; height: number; look: Uint8ClampedArray; map: Uint8ClampedArray }` (RGBA), `BodyIndex`
  - `paint(image: BodyImage, options: { theme: Theme; levels?: Partial<Record<MuscleId, Level>>; highlight?: readonly MuscleId[] }): Uint8ClampedArray`
  - `muscleAt(image: BodyImage, x: number, y: number, radius: number): MuscleId | null` (anéis do centro para fora; o mais próximo vence)
  - `levelsOfLinks(links: readonly MuscleLink[]): Partial<Record<MuscleId, Level>>` (principal 3, auxiliar 1)
  - `bestView(ids: readonly MuscleId[], index?: BodyIndex): View`
  - `frameOf(view: View, ids: readonly MuscleId[], stage: { width: number; height: number }, visibleHeight?: number, index?: BodyIndex): { scale: number; x: number; y: number }`
  - `turned(view: View): View`, `layered(view: View): View`

Paleta (RGB), em `palette.ts`:

| | claro | escuro |
| --- | --- | --- |
| fundo | 234,244,238 | 8,16,14 |
| músculo | 196,208,200 | 72,92,84 |
| tendão | 224,230,222 | 112,134,124 |
| osso | 210,218,211 | 52,66,61 |
| níveis 1 a 4 | 168,224,196 · 88,186,142 · 29,122,91 · 17,84,98 | 44,98,78 · 62,150,114 · 128,232,188 · 132,214,238 |
| destaque sem nível | 88,186,142 | 128,232,188 |
| contorno | 4,40,28 | 240,255,248 |
| sombra `k0, k1` | 0.36, 0.76 | 0.30, 0.95 |

Cada canal é `tom × (k0 + k1 × cinza ÷ 255)`; o alfa vem do `look`. Com `highlight` não vazio: os destacados ganham contorno de 1 px de vizinhança 3 (como em `treino.tpl.html`, função `paint`) e o resto vira `40% da cor + 60% do fundo`.

`bestView`: soma dos pixels dos músculos pedidos (cada um limitado a `9000 × largura × altura ÷ (760 × 1800)`); vence a primeira vista, na ordem `front-sup, back-sup, front-deep, back-deep`, com pelo menos 60% do máximo. Sem músculo, `front-sup`.

`frameOf`: a imagem é ajustada pela altura do palco (`fit`); sobre a caixa que envolve os músculos, `scale = clamp(min(0.86·largura ÷ (bw·fit), 0.86·visível ÷ (bh·fit)), 1, 3)` e `translate` que leva o centro da caixa ao centro da parte visível, com `transform-origin: 0 0` e a imagem já centrada na horizontal. Sem músculo na vista, `{ scale: 1, x: 0, y: 0 }`.

- [ ] **Step 1: Escrever os testes de pixels** (imagem sintética; `img(width, pixels)` monta `look` cinza 255 e o mapa; `fill(n, f)` é `Array.from({ length: n }, (_, i) => f(i))`)

```ts
const row = img(4, [{ m: 1 }, { m: 1, g: 255 }, { g: 128 }, { a: 0 }])
it('pinta nível, tendão e osso, e deixa o vazio transparente', () => {
  const out = paint(row, { theme: 'light', levels: { latissimo: 3 } })
  expect([...out]).toEqual([32, 137, 102, 255, 251, 255, 249, 255, 235, 244, 236, 255, 0, 0, 0, 0])
})
it('quem não está destacado esmaece para o fundo', () => {
  expect(paint(row, { theme: 'light', highlight: ['biceps_longa'] })[0]).toBe(228)
})
it('o toque acha o músculo com folga, e nunca no tendão ou fora', () => {
  const grid = img(5, fill(25, (i) => (i === 12 ? { m: 1 } : i === 0 ? { m: 2, g: 255 } : {})))
  expect(muscleAt(grid, 2, 2, 0)).toBe('latissimo')
  expect(muscleAt(grid, 3, 2, 0)).toBeNull()
  expect(muscleAt(grid, 3, 2, 2)).toBe('latissimo')
  expect(muscleAt(grid, 0, 0, 0)).toBeNull()
  expect(muscleAt(grid, -10, 2, 1)).toBeNull()
})
it('principal acende mais que auxiliar', () => {
  expect(levelsOfLinks([{ muscle: 'latissimo', role: 'principal' }, { muscle: 'braquial', role: 'auxiliar' }])).toEqual({ latissimo: 3, braquial: 1 })
})
```

- [ ] **Step 2: Escrever os testes de vistas** (índice falso)

```ts
const base = { width: 760, height: 1800 } as const
const index = { ...base, views: {
  'front-sup': { peito_esternal: [38967, 200, 300, 560, 500] },
  'back-sup': { peito_esternal: [279, 0, 0, 1, 1], latissimo: [63163, 220, 500, 540, 800] },
  'front-deep': {},
  'back-deep': { romboide_maior: [9648, 300, 300, 460, 450] },
} } as unknown as BodyIndex
it('escolhe a vista que mais mostra', () => {
  expect(bestView(['peito_esternal'], index)).toBe('front-sup')
  expect(bestView(['latissimo'], index)).toBe('back-sup')
  expect(bestView(['romboide_maior'], index)).toBe('back-deep')
  expect(bestView([], index)).toBe('front-sup')
})
it('aproxima no músculo, até 3×, dentro da parte visível', () => {
  const small = { width: 100, height: 200, views: { 'front-sup': { latissimo: [800, 40, 40, 60, 80] } } } as unknown as BodyIndex
  const stage = { width: 200, height: 400 }
  expect(frameOf('front-sup', ['latissimo'], stage, 400, small)).toEqual({ scale: 3, x: -200, y: -160 })
  const half = frameOf('front-sup', ['latissimo'], stage, 200, small)
  expect(half.scale).toBeCloseTo(2.15)
  expect(half.x).toBeCloseTo(-115)
  expect(half.y).toBeCloseTo(-158)
  expect(frameOf('front-sup', [], stage, 400, small)).toEqual({ scale: 1, x: 0, y: 0 })
})
it('vira e troca de camada', () => {
  expect(turned('front-deep')).toBe('back-deep')
  expect(layered('back-sup')).toBe('back-deep')
})
```

- [ ] **Step 3: Rodar** `pnpm exec vitest run tests/unit/bodyPixels.test.ts tests/unit/bodyViews.test.ts` e ver falhar.
- [ ] **Step 4: Implementar** os quatro arquivos. `paint` usa tabelas por índice de músculo e um laço só (são 1,9 milhão de pontos).
- [ ] **Step 5: Rodar de novo** e ver passar.

---

### Task 4: Componente da figura

**Files:**
- Create: `src/shared/ui/body/BodyFigure.tsx`, `src/shared/ui/body/BodyThumb.tsx`, `src/shared/ui/body/images.ts`, `src/shared/ui/body/body.css`
- Test: `tests/unit/bodyFigure.test.ts`

**Interfaces:**
- Consumes: Tarefa 3; `useTheme()` de `shared/theme/theme`.
- Produces:
  - `BodyLoader = (view: View, size: 'full' | 'thumb') => Promise<BodyImage>`; `loadBody: BodyLoader` (guarda a promessa por vista e tamanho; falha não fica guardada)
  - `<BodyFigure view levels? highlight? frame? visibleRatio? label onPick? load? />` — `frame?: readonly MuscleId[]` aproxima; `onPick?: (muscle: MuscleId | null) => void`; `load` padrão `loadBody`
  - `<BodyThumb links label load? />` — `links: readonly MuscleLink[]`; vista = `bestView` dos principais

`loadBody` usa `createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })` para o mapa chegar sem alteração de valor. O toque converte pelo `getBoundingClientRect` do canvas (já com a escala) e usa folga de 14 px de tela. A transição da aproximação é CSS (`transform`), e o bloco de movimento reduzido do `base.css` já a desliga.

- [ ] **Step 1: Escrever o teste** (jsdom; `load` falso com imagem 4×4 toda do músculo 1; `getBoundingClientRect` do canvas devolvendo 100×100)

| Teste | Asserções |
| --- | --- |
| `o toque diz o músculo` | clique em (50, 50) chama `onPick('latissimo')`; o canvas tem `aria-label="Costas"` |
| `falha ao carregar pede nova tentativa` | `load` rejeita na primeira: texto `Não foi possível carregar a figura.`; clicar `Tentar de novo` chama `load` pela segunda vez e o texto some |
| `miniatura usa o tamanho pequeno` | `BodyThumb` com um principal nas costas chama `load('back-sup', 'thumb')` |

- [ ] **Step 2: Rodar** `pnpm exec vitest run tests/unit/bodyFigure.test.ts` e ver falhar.
- [ ] **Step 3: Implementar.** Sem contexto 2D (jsdom), o componente não desenha e não quebra.
- [ ] **Step 4: Rodar de novo** e ver passar.

---

### Task 5: Banco do catálogo

**Files:**
- Create: `supabase/migrations/0006_catalogo.sql`
- Test: `tests/db/catalog.test.ts`

**Interfaces:**
- Consumes: `is_member()`, `admins` (`0001`); `MUSCLE_IDS` (a lista é repetida no SQL).
- Produces:
  - Funções: `is_admin() returns boolean`; `catalog_save(items jsonb) returns void`; `catalog_delete(exercise uuid, expected integer) returns void`; `catalog_orphans() returns setof text`
  - Item de `catalog_save`: `{ id, name, measure: 'reps'|'time', active, revision: int|null, muscles: [{ muscle, role }], media: { kind, path, thumbPath, mime, bytes } | null }`
  - Tabelas: `exercises (id, name, measure, active, revision, created_at, updated_at)`, `exercise_muscles (exercise_id, muscle, role)`, `catalog_media (exercise_id pk, kind, path unique, thumb_path unique, mime, bytes)`, `catalog_history (id, exercise_id, changed_at, changed_by, action, before jsonb, after jsonb)`
  - Erros (mensagem): `catalog_stale`, `catalog_principal`, `catalog_batch`; `42501` sem admin; `23505` nome repetido; `23503` em uso; `23514` músculo ou limite inválido
  - Bucket privado `catalog`; canal `catalog` com aviso sem dados

Regras: `name` de 1 a 80, sem espaço nas pontas, único por `lower(name)`; `role` em `principal|auxiliar`; imagem até 10485760 bytes, vídeo até 52428800; bucket aceita `image/jpeg, image/png, image/webp, image/gif, video/mp4, video/webm`. Membro lê exercício ativo (e músculos e mídia dele); admin lê tudo; ninguém insere, altera ou apaga direto nas quatro tabelas. No Storage, só admin grava e apaga; membro lê arquivo de exercício ativo. `catalog_save` é `security definer`, aceita de 1 a 25 itens, numa transação: `revision null` cria (id já existente é `catalog_stale`), senão atualiza só se a revisão conferir; substitui músculos e mídia; soma 1 à revisão; grava o histórico, com `before` e `after` no mesmo formato do item de entrada. `catalog_orphans` devolve objetos do bucket com mais de 1 dia sem registro em `catalog_media`.

- [ ] **Step 1: Escrever os testes** (nomes de exercício começando por `Teste`, para não colidir com a biblioteca; a primeira conta criada em `withCleanTx` é a admin)

| Teste | Asserções |
| --- | --- |
| `anon não lê o catálogo` | `select` nas quatro tabelas → `42501` |
| `membro lê só o ativo` | admin cria um ativo e um inativo; membro vê 1; admin vê 2 |
| `membro não escreve` | `catalog_save` → `42501`; `insert` e `delete` direto → `42501`; `select is_admin()` → `false` |
| `salvar cria, atualiza e guarda o histórico` | revisão 1 e depois 2; `catalog_history` com `create` e `update` |
| `revisão velha não sobrescreve` | salvar com `revision: 1` depois da 2 → `catalog_stale`; o nome continua o da 2 |
| `excluído não é recriado` | após `catalog_delete`, salvar com `revision: 1` → `catalog_stale`; histórico com `delete` |
| `carga e repetições exige principal` | só auxiliar → `catalog_principal`; `time` sem músculo passa |
| `músculo de fora é recusado` | `coracao` → `23514` |
| `os 42 músculos da lista são aceitos` | um exercício com os 42 como principais grava |
| `nome repetido` | `Teste Supino` e `teste supino` → `23505` |
| `lote é tudo ou nada` | 2 itens, o segundo inválido: nenhum gravado; 26 itens → `catalog_batch` |
| `mídia acima do limite` | imagem com 10485761 bytes → `23514` |
| `arquivos só pelo admin` | membro `insert into storage.objects (bucket_id, name)` → `42501` |
| `órfãos` | objeto com `created_at` de 2 dias sem registro aparece; referenciado e recente não |
| `o aviso não leva dados` | mensagem em `realtime.messages` no tópico `catalog` sem o nome do exercício |

- [ ] **Step 2: Rodar** `pnpm test:db` e ver os novos falharem (Supabase local no ar).
- [ ] **Step 3: Escrever a migration** e aplicar com `pnpm exec supabase migration up`.
- [ ] **Step 4: Rodar** `pnpm test:db` e ver todos passarem.

---

### Task 6: Domínio e serviço do catálogo

**Files:**
- Create: `src/features/catalog/domain/exercise.ts`, `src/features/catalog/application/ports.ts`, `src/features/catalog/application/catalogService.ts`, `tests/unit/catalogFakes.ts`
- Test: `tests/unit/exerciseRules.test.ts`, `tests/unit/catalogService.test.ts`

**Interfaces:**
- Consumes: `shared/lib/muscles`.
- Produces:
  - `Measure = 'reps'|'time'`; `Media = { kind: 'image'|'video'; path: string; thumbPath: string; mime: string; bytes: number }`; `Exercise = { id; name; measure; active; muscles: MuscleLink[]; media: Media|null; revision: number; createdAt: string }`; `ExerciseDraft = Omit<Exercise, 'revision'|'createdAt'> & { revision: number|null }`
  - `cleanName(s)`, `nameKey(s)`, `checkExercise(draft, others): string|null`, `checkBatch(drafts, others): string|null`, `checkMedia(file: { type: string; size: number }): { kind: 'image'|'video' } | { problem: string }`, `parseNames(text): string[]`
  - `Filter = { text: string; group: GroupId|null; muscle: MuscleId|null; status: 'active'|'inactive'|'all'; sort: 'name'|'recent' }`; `search(list, filter, page, size = 24): { items; total; pages; page }`
  - `suggestionsFor(list, muscle, limit = 5): { exercise: Exercise; role: Role }[]` (ativos; principais antes; depois por nome)
  - `HistoryEntry = { at: string; action: 'create'|'update'|'delete'; before: ExerciseDraft|null; after: ExerciseDraft|null }`; `describeChange(entry): string` (`Criado`, `Excluído` ou `Mudou: ` seguido de `nome`, `medida`, `músculos`, `mídia`, `situação`, o que mudou, nessa ordem)
  - `CatalogError extends Error` (mensagem vai para a tela)
  - `CatalogRepository`: `list()`, `save(drafts)`, `remove(id, revision)`, `history(id)`, `upload(path, file: Blob, onProgress?: (ratio: number) => void)`, `urls(paths): Promise<Record<string, string>>`, `orphans()`, `removeFiles(paths)`, `watch(onChange)`
  - `NewMedia = { file: Blob; thumb: Blob; kind: 'image'|'video'; mime: string }`
  - `createCatalogService(repo, newId: () => string)`: `list`, `save(entries: { draft: ExerciseDraft; media?: NewMedia }[], onProgress?)`, `remove(exercise)`, `history`, `urls`, `cleanup()`, `watch`; `CatalogService` é o tipo do retorno

Mensagens: `Dê um nome ao exercício.` · `O nome vai até 80 caracteres.` · `Já existe um exercício com esse nome.` · `Escolha ao menos um músculo principal.` · `São no máximo 25 por vez.` · `Envie JPG, PNG, WebP, GIF, MP4 ou WebM.` · `A imagem vai até 10 MB.` · `O vídeo vai até 50 MB.`

Caminhos: `exercises/<id>/<newId()>.<ext>` e o mesmo nome com `-thumb.webp`. `save` primeiro confere com `checkBatch` contra `repo.list()`; depois sobe os arquivos, um a um, e só então chama `repo.save`; lembra o que já subiu (por `Blob`) para a nova tentativa.

- [ ] **Step 1: Escrever os testes de regras** (`draft(over)` monta um rascunho válido chamado `Supino reto` com `peito_esternal` principal)

```ts
it('nome igual com outra caixa, acento ou espaço é recusado', () => {
  const others = [{ id: 'x', name: 'Rosca Direta' }]
  for (const name of ['rosca direta', '  Rosca   Direta ', 'Rósca Direta']) expect(checkExercise(draft({ name }), others)).toBe('Já existe um exercício com esse nome.')
  expect(checkExercise(draft({ id: 'x', name: 'Rosca Direta' }), others)).toBeNull()
})
it('carga exige principal; tempo não', () => {
  expect(checkExercise(draft({ muscles: [] }), [])).toBe('Escolha ao menos um músculo principal.')
  expect(checkExercise(draft({ muscles: [], measure: 'time' }), [])).toBeNull()
})
it('lote: nomes repetidos entre si e mais de 25', () => {
  expect(checkBatch([draft({ id: 'a' }), draft({ id: 'b' })], [])).toBe('Já existe um exercício com esse nome.')
  expect(checkBatch(Array.from({ length: 26 }, (_, i) => draft({ id: `${i}`, name: `E${i}` })), [])).toBe('São no máximo 25 por vez.')
})
it('mídia por tipo e tamanho', () => {
  expect(checkMedia({ type: 'image/gif', size: 10_485_760 })).toEqual({ kind: 'image' })
  expect(checkMedia({ type: 'image/png', size: 10_485_761 })).toEqual({ problem: 'A imagem vai até 10 MB.' })
  expect(checkMedia({ type: 'video/mp4', size: 52_428_801 })).toEqual({ problem: 'O vídeo vai até 50 MB.' })
  expect(checkMedia({ type: 'image/heic', size: 1 })).toEqual({ problem: 'Envie JPG, PNG, WebP, GIF, MP4 ou WebM.' })
})
it('lista colada vira nomes sem marcador nem repetição', () => {
  expect(parseNames('- Supino reto\n2) supino  reto\n\n• Remada')).toEqual(['Supino reto', 'Remada'])
})
it('diz o que mudou', () => {
  expect(describeChange({ at: '', action: 'update', before: draft(), after: draft({ name: 'Supino', active: false }) })).toBe('Mudou: nome, situação')
  expect(describeChange({ at: '', action: 'create', before: null, after: draft() })).toBe('Criado')
})
it('busca, filtra e pagina', () => {
  const list = [...Array.from({ length: 30 }, (_, i) => exercise({ id: `${i}`, name: `Supino ${String(i).padStart(2, '0')}` })), exercise({ id: 'r', name: 'Remada', active: false, muscles: [{ muscle: 'latissimo', role: 'principal' }] })]
  const all: Filter = { text: '', group: null, muscle: null, status: 'active', sort: 'name' }
  expect(search(list, all, 1)).toMatchObject({ total: 30, pages: 2 })
  expect(search(list, all, 2).items).toHaveLength(6)
  expect(search(list, { ...all, text: 'SUPINO 07' }, 1).total).toBe(1)
  expect(search(list, { ...all, group: 'costas', status: 'all' }, 1).items.map((e) => e.name)).toEqual(['Remada'])
  expect(search(list, { ...all, status: 'inactive' }, 9).page).toBe(1)
})
it('sugestões: principal antes, só ativos', () => {
  const list = [
    exercise({ id: '1', name: 'A', muscles: [{ muscle: 'latissimo', role: 'auxiliar' }] }),
    exercise({ id: '2', name: 'B', muscles: [{ muscle: 'latissimo', role: 'principal' }] }),
    exercise({ id: '3', name: 'C', active: false, muscles: [{ muscle: 'latissimo', role: 'principal' }] }),
  ]
  expect(suggestionsFor(list, 'latissimo').map((s) => [s.exercise.name, s.role])).toEqual([['B', 'principal'], ['A', 'auxiliar']])
})
```

- [ ] **Step 2: Escrever os testes do serviço** com `memoryCatalog()` (guarda `saves`, `uploaded`, `removed`; `failUpload(n)` faz o n-ésimo envio falhar)

```ts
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
  const fake = memoryCatalog()
  const service = createCatalogService(fake.repo, counter())
  await expect(service.save([entry('a', 'Um', media(), { muscles: [] })])).rejects.toThrow('Escolha ao menos um músculo principal.')
  expect(fake.uploaded).toEqual([])
})
it('limpeza apaga os órfãos', async () => {
  const fake = memoryCatalog({ orphans: ['exercises/x/1.jpg', 'exercises/x/1-thumb.webp'] })
  await createCatalogService(fake.repo, counter()).cleanup()
  expect(fake.removed).toEqual(['exercises/x/1.jpg', 'exercises/x/1-thumb.webp'])
})
```

- [ ] **Step 3: Rodar** os dois arquivos e ver falhar.
- [ ] **Step 4: Implementar** domínio, portas e serviço.
- [ ] **Step 5: Rodar de novo** e ver passar.

---

### Task 7: Catálogo no Supabase

**Files:**
- Create: `src/features/catalog/infrastructure/supabaseCatalogRepository.ts`, `src/app/catalog.ts`
- Modify: `src/shared/infra/userChannel.ts` (canal por tópico), `src/shared/infra/supabase.ts` (exportar `SUPABASE_URL`), `package.json`
- Test: `tests/unit/catalogRepository.test.ts`, `tests/unit/userChannel.test.ts`

**Interfaces:**
- Consumes: Tarefas 5 e 6.
- Produces:
  - `supabaseCatalogRepository(client, url): CatalogRepository`; `toExercise(row): Exercise`
  - `catalogChannel(client)` com o mesmo formato de `userChannel(client)`, tópico `catalog`
  - `src/app/catalog.ts`: `export const catalog: CatalogService` (só importado por rotas sob demanda)

`list` usa `allRows` com `id, name, measure, active, revision, created_at, exercise_muscles(muscle, role), catalog_media(kind, path, thumb_path, mime, bytes)`. `upload` importa `tus-js-client` com `import()`: endpoint `${url}/storage/v1/upload/resumable`, `chunkSize` 6 MiB, `Authorization: Bearer <token da sessão>`, `metadata` com `bucketName: 'catalog'`, `objectName`, `contentType`, `removeFingerprintOnSuccess: true`. `urls` usa `createSignedUrls(paths, 3600)`. Erros do banco viram `CatalogError`: `catalog_stale` → `Alguém alterou este exercício. Reabra e tente de novo.`; `23505` → `Já existe um exercício com esse nome.`; `23503` → `Este exercício está em uso. Desative em vez de excluir.`; `catalog_principal` e `catalog_batch` → as mensagens da Tarefa 6.

- [ ] **Step 1: Instalar** `pnpm add tus-js-client@4.3.1` (com o sim do usuário).
- [ ] **Step 2: Escrever os testes**

| Teste | Asserções |
| --- | --- |
| `linha vira exercício` | `catalog_media` como objeto, como lista vazia ou `null` → `media` certo ou `null`; `thumb_path` → `thumbPath`; `created_at` → `createdAt` |
| `erros viram mensagem` | cliente falso cuja `rpc` devolve `{ error: { message: 'catalog_stale' } }` → `save` rejeita com a mensagem de alteração; `{ code: '23503' }` em `remove` → a de "em uso" |
| `o catálogo tem canal próprio` (em `userChannel.test.ts`) | `catalogChannel(client).watch()` abre o tópico `catalog`, privado; duas escutas usam um canal só |

- [ ] **Step 3: Rodar** e ver falhar.
- [ ] **Step 4: Implementar.**
- [ ] **Step 5: Rodar de novo** e ver passar.

---

### Task 8: Aba Treino e tela Músculos

**Files:**
- Create: `src/features/body/presentation/MusclesPage.tsx`, `src/features/body/presentation/MuscleSheet.tsx`, `src/features/body/presentation/muscles.css`, `src/app/pages/MusclesRoute.tsx`
- Modify: `src/app/App.tsx`, `src/app/shell/nav.ts`, `src/shared/overlay/Overlay.tsx` e `overlay.css` (`backdrop?: 'dim' | 'clear'`)
- Test: `tests/unit/musclesScreen.test.ts`, `tests/unit/shell.test.ts`, `tests/unit/sidebar.test.ts`

**Interfaces:**
- Consumes: `BodyFigure`, `BodyThumb`, `suggestionsFor`, `Exercise`, `catalog`.
- Produces:
  - `MusclesPage({ loadExercises: () => Promise<Exercise[]>, load?: BodyLoader })`
  - `READY` passa a incluir `/treino`; o item `/planos` vira `{ to: '/fichas', label: 'Fichas' }`
  - Rotas: `/treino` redireciona para `/treino/musculos`

Tela, de cima para baixo: `Músculos`; figura com `Corpo todo`, `Virar`, `Camada` e o rótulo `Frente` ou `Costas` (com `· profunda`); os 9 grupos (`aria-pressed`); cartão. `Corpo todo` desfaz grupo e músculo e volta à frente superficial; o grupo escolhido fica em `highlight` e `frame`. Sem grupo: `A figura se acende quando você concluir séries. Toque num grupo ou num músculo para conhecer.` Com grupo: os músculos, cada um com `N exercícios` (como principal). Tocar num grupo usa `bestView` e aproxima; tocar num músculo (figura ou lista) destaca, aproxima e abre a folha com `visibleRatio` 0,45 e fundo claro (`backdrop="clear"`). Folha: grupo, nome, anel em zero, `0 séries por semana · meta 10 a 20` ou `· sem meta`, `Sem estímulo nesta semana.`, `Exercícios para começar` (`suggestionsFor`, com miniatura e `principal`/`auxiliar`). Erro dos exercícios: `Não foi possível carregar os exercícios.` e `Tentar de novo`.

- [ ] **Step 1: Escrever os testes**

| Teste | Asserções |
| --- | --- |
| `os grupos levam aos 42 músculos` | clicar cada um dos 9 grupos e juntar os nomes listados dá os 42 |
| `grupo vira a figura` | clicar `Costas` mostra o rótulo `Costas`; `Virar` mostra `Frente`; `Camada` acrescenta `· profunda` |
| `folha do músculo` | `Peito` → `Peitoral esternal`: diálogo com `meta 10 a 20` e o exercício falso; `Costas` → `Romboide menor`: `sem meta` |
| `sem exercícios, a figura continua` | `loadExercises` rejeita: grupos funcionam; a folha mostra o erro e `Tentar de novo` recarrega |
| `sem figura, a lista continua` | `load` rejeita: aparece o erro da figura e `Costas` ainda lista os músculos |
| `shell.test.ts` | abas `['Hoje', 'Treino', 'Refeições']`; `READY` com `/treino`; com tudo pronto, Gestão = `['Rotina', 'Fichas', 'Catálogo', 'Ajustes']` |
| `sidebar.test.ts` | lista entregue `['Hoje', 'Treino', 'Refeições', 'Rotina']` |

- [ ] **Step 2: Rodar** e ver falhar.
- [ ] **Step 3: Implementar.** `MusclesRoute` é `lazy` e é quem importa `app/catalog` (`loadExercises={() => catalog.list()}`). Conferir `pnpm build`: JS inicial até 180 kB.
- [ ] **Step 4: Rodar de novo** e ver passar.

---

### Task 9: Lista do catálogo

**Files:**
- Create: `src/features/catalog/presentation/CatalogPage.tsx`, `ExerciseCard.tsx`, `useCatalog.ts`, `catalog.css`, `src/app/pages/CatalogRoute.tsx`, `src/features/auth/presentation/useAdmin.ts`
- Modify: `src/app/App.tsx`, `src/app/shell/nav.ts`, `src/app/shell/{Sidebar,AvatarMenu}.tsx`, `src/features/auth/application/ports.ts` e `infrastructure/supabaseAuthGateway.ts`
- Test: `tests/unit/catalogScreen.test.ts`, `tests/unit/catalogFakes.ts`

**Interfaces:**
- Consumes: `CatalogService`, `search`, `BodyThumb`.
- Produces:
  - `CatalogPage({ service: CatalogService, load?: BodyLoader })`
  - `useCatalog(service): { status: 'loading'|'error'|'ready'; list: Exercise[]; reload(): void }` (recarrega no `watch`)
  - `CatalogRoute`: `admin === false` redireciona para `/`; `null` mostra carregando
  - `AuthGateway.isAdmin(): Promise<boolean>` (rpc `is_admin`)
  - `useAdmin(): boolean | null` (uma chamada por gateway; falha, inclusive gateway sem o método como nos testes, fica `null`)
  - `readyRoutes(admin: boolean): string[]` = `READY`, mais `/admin/catalogo` para admin; barra lateral e menu do avatar usam

Controles: busca (`aria-label="Buscar exercício"`), grupos em pílulas, `select` `Músculo`, `Ativos · Inativos · Todos`, `Ordenar` (`Nome`, `Recentes`), `Grade · Tabela` (só fora de `PHONE`), 24 por página com `Anterior`, `Próxima` e `Página 1 de 2`. Cartão: miniatura da mídia (URL assinada) ou `BodyThumb`, nome, principais, selo `Inativo`. Vazio: `Nenhum exercício com esse filtro.`

- [ ] **Step 1: Escrever os testes**

| Teste | Asserções |
| --- | --- |
| `pagina de 24 em 24` | 30 exercícios: 24 cartões e `Página 1 de 2`; `Próxima` → 6 |
| `busca e filtros` | digitar `remada` deixa só as remadas; `Inativos` mostra o selo; filtro sem resultado mostra o vazio; mudar o filtro volta à página 1 |
| `cada exercício mostra os seus músculos` | o cartão tem os nomes dos principais e a miniatura com `aria-label` citando-os |
| `erro e nova tentativa` | `list` rejeita → `Tentar de novo` carrega |
| `quem não é admin volta ao Hoje` | `CatalogRoute` com `isAdmin` falso termina em `/` |
| `o menu só mostra Catálogo ao admin` | `readyRoutes(false)` sem `/admin/catalogo`; na barra lateral com `isAdmin` verdadeiro aparece `Catálogo` |
| `tabela fora do celular` | com `matchMedia` de tela larga, `Tabela` mostra colunas `Nome`, `Medida`, `Principais`, `Situação`; no celular o controle não existe |

- [ ] **Step 2: Rodar** e ver falhar.
- [ ] **Step 3: Implementar** (rota `lazy` `/admin/catalogo`).
- [ ] **Step 4: Rodar de novo** e ver passar.

---

### Task 10: Editor do exercício e mídia

**Files:**
- Create: `src/features/catalog/presentation/ExerciseEditor.tsx`, `MusclePicker.tsx`, `MediaField.tsx`, `thumbnail.ts`
- Modify: `CatalogPage.tsx`, `catalog.css`, `vercel.json`
- Test: `tests/unit/exerciseEditor.test.ts`

**Interfaces:**
- Consumes: `checkExercise`, `checkMedia`, `describeChange`, `CatalogService`, `BodyFigure`, `Overlay`, `Confirm`, `useToast`.
- Produces:
  - `ExerciseEditor({ service, exercise: Exercise | null, others: Exercise[], onClose, onSaved, makeThumb?: (file: File) => Promise<Blob> })`
  - `MusclePicker({ value: MuscleLink[], onChange })` — cada músculo alterna nenhum → principal → auxiliar; `aria-label` `Latíssimo do dorso: principal`
  - `makeThumbnail(file: File): Promise<Blob>` (WebP de 384 px no lado maior; vídeo pelo quadro de 0,5 s)

`Novo exercício` (na lista) e o toque num cartão abrem o editor. Desativar e salvar mostra `Exercício desativado.` com `Desfazer`.

Campos: `Nome`, `Carga e repetições · Tempo`, seletor com prévia do corpo, `Imagem ou vídeo` (com prévia, `Remover mídia` e progresso no envio), `Ativo`, `Alterações` (histórico), `Excluir` (com `Confirm`), `Salvar`. Fechar com mudanças pergunta `Descartar alterações?`. No `vercel.json`, `media-src` ganha `blob:` (a prévia e o quadro do vídeo usam URL local).

- [ ] **Step 1: Escrever os testes**

| Teste | Asserções |
| --- | --- |
| `não salva sem principal` | nome preenchido e `Salvar` → `Escolha ao menos um músculo principal.`; nada em `saves` |
| `seletor alterna os papéis` | três toques em `Peitoral esternal`: principal, auxiliar, nenhum |
| `salva o rascunho` | `saves[0][0]` com nome limpo, `measure`, músculos, `revision: null` no novo e a atual na edição |
| `arquivo grande é recusado na escolha` | arquivo de 11 MB `image/png` → `A imagem vai até 10 MB.`, sem prévia |
| `mudou em outro lugar` | `save` rejeita com `CatalogError` de alteração: aparece a mensagem e o formulário continua preenchido |
| `desativar tem volta` | salvar com `Ativo` desligado mostra o aviso; `Desfazer` salva de novo com `active: true` e a revisão nova |
| `em uso não exclui` | `remove` rejeita: aparece `Este exercício está em uso. Desative em vez de excluir.` |
| `fechar com mudança pergunta` | `Fechar` → `Descartar alterações?` |

- [ ] **Step 2: Rodar** e ver falhar.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar de novo** e ver passar.
- [ ] **Step 5: Conferir no navegador** com o Supabase local e uma conta de teste: criar com imagem, com GIF e com vídeo; ver a miniatura; editar; excluir.

---

### Task 11: Cadastro em lote e limpeza

**Files:**
- Create: `src/features/catalog/presentation/BatchSheet.tsx`
- Modify: `CatalogPage.tsx`, `catalog.css`
- Test: `tests/unit/batchSheet.test.ts`

**Interfaces:**
- Consumes: `parseNames`, `checkBatch`, `MusclePicker`, `MediaField`, `service.save`, `service.cleanup`.
- Produces: `BatchSheet({ service, others, onClose, onSaved, makeThumb? })`

`Em lote` (na lista) abre o painel. Passo 1: `Um nome por linha` e `Continuar`. Passo 2: uma linha por exercício (nome, medida, `Músculos`, arquivo, remover) e `Salvar tudo`. `CatalogPage` chama `service.cleanup()` ao abrir se `localStorage['ozma.catalogo.limpeza']` não for o dia de hoje (`localDay`); falha é ignorada.

- [ ] **Step 1: Escrever os testes**

| Teste | Asserções |
| --- | --- |
| `lista colada vira linhas` | três linhas com marcador e uma repetida → 2 linhas |
| `no máximo 25` | 26 nomes → `São no máximo 25 por vez.` |
| `salva tudo de uma vez` | um só `save` com os 2 rascunhos |
| `falha mantém o formulário` | `save` rejeita: as linhas e os músculos continuam |
| `limpa uma vez por dia` | abrir o catálogo duas vezes chama `orphans` uma vez |

- [ ] **Step 2: Rodar** e ver falhar.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar de novo** e ver passar.

---

### Task 12: Biblioteca

**Files:**
- Create: `tools/library/exercises.ts`, `tools/library/sql.ts`, `tools/build-library.ts`, `docs/superpowers/library-review.md`, `supabase/migrations/0007_biblioteca.sql` (gerado)
- Test: `tests/unit/library.test.ts`, `tests/db/catalog.test.ts`

**Interfaces:**
- Consumes: `MuscleId`, `nameKey`, `defaultTarget`, esquema da Tarefa 5.
- Produces:
  - `LIBRARY: { name: string; measure?: 'time'; primary: MuscleId[]; secondary?: MuscleId[] }[]`
  - `librarySql(list): string`; `node tools/build-library.ts` grava a migration

Composição (cerca de 155): Peito 18, Costas 24, Ombros 18, Bíceps 14, Tríceps 14, Antebraço 8, Core 18, Pernas e glúteos 30, Pescoço 3, Cardio 8 (por tempo, sem músculo ou com pernas). Nomes de academia em pt-BR, movimento antes do aparelho: `Supino reto com barra`, `Puxada alta pegada aberta`, `Agachamento livre`, `Elevação lateral com halteres`. Sem marca e sem mídia.

- [ ] **Step 1: Escrever o teste**

```ts
it('cerca de 150, sem nome repetido', () => {
  expect(LIBRARY.length).toBeGreaterThanOrEqual(140)
  expect(LIBRARY.length).toBeLessThanOrEqual(170)
  expect(new Set(LIBRARY.map((e) => nameKey(e.name))).size).toBe(LIBRARY.length)
})
it('músculos válidos, sem dobrar papel, e principal onde há carga', () => {
  for (const e of LIBRARY) {
    const all = [...e.primary, ...(e.secondary ?? [])]
    for (const id of all) expect(MUSCLE_IDS, e.name).toContain(id)
    expect(new Set(all).size, e.name).toBe(all.length)
    if (e.measure !== 'time') expect(e.primary.length, e.name).toBeGreaterThan(0)
  }
})
it('todo músculo tem exercício, e os com meta têm ao menos 2 como principal', () => {
  for (const id of MUSCLE_IDS) expect(LIBRARY.some((e) => e.primary.includes(id) || e.secondary?.includes(id)), id).toBe(true)
  for (const id of MUSCLE_IDS.filter((m) => defaultTarget(m))) expect(LIBRARY.filter((e) => e.primary.includes(id)).length, id).toBeGreaterThanOrEqual(2)
})
```

- [ ] **Step 2: Rodar** e ver falhar; escrever `exercises.ts`; ver passar.
- [ ] **Step 3: Gerar a lista para revisão** em `docs/superpowers/library-review.md` (tabela por grupo: nome, principais, auxiliares, pelos nomes dos músculos) e **parar até o usuário aprovar**. As outras tarefas não dependem deste passo.
- [ ] **Step 4: Aplicar os ajustes**, acrescentar o teste de sincronia (`readFileSync('supabase/migrations/0007_biblioteca.sql') === librarySql(LIBRARY)`) e o de banco (`todo exercício da biblioteca está no catálogo`), e vê-los falhar.
- [ ] **Step 5: Escrever `librarySql`** (inserir com `on conflict ((lower(name))) do nothing`; músculos ligados pelo nome, só dos recém-inseridos), gerar, `pnpm exec supabase migration up`, ver `pnpm test` e `pnpm test:db` passarem.

---

### Task 13: Créditos, documentação e conferência final

**Files:**
- Modify: `src/features/auth/presentation/AccountPage.tsx`, `README.md`, `docs/DEPLOY.md`
- Test: `tests/unit/accountScreen.test.ts`

**Interfaces:**
- Consumes: tudo acima.

Linha `Créditos` em "Preferências e dados", abrindo um painel com: `Figura do corpo feita a partir de BodyParts3D, © DBCLS, CC BY-SA 2.1 JP, e de Z-Anatomy, CC BY-SA 4.0. As imagens geradas são compartilhadas sob CC BY-SA 4.0.`

- [ ] **Step 1: Escrever o teste** (`Créditos` abre o painel com `BodyParts3D` e `Z-Anatomy`) e vê-lo falhar.
- [ ] **Step 2: Implementar** e ver passar.
- [ ] **Step 3: Documentar:** no `README.md`, como gerar a figura de novo; no `docs/DEPLOY.md`, aplicar `0006` e `0007` no remoto (passo do usuário).
- [ ] **Step 4: Rodar** `pnpm test`, `pnpm test:db`, `pnpm build` e anotar o JS inicial.
- [ ] **Step 5: Aceite no navegador** (Supabase local, conta de teste, 360 px, claro e escuro): os 42 músculos tocáveis pela lista e uma amostra pela figura em cada vista; voltar fecha cada painel; cada exercício mostra os seus músculos; criar e editar um com mídia. O teste no Android do usuário fica listado como pendente.
