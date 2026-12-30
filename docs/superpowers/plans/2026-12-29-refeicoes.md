# Refeições, e a saída do "A reduzir" · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tirar "A reduzir" e Pausa do app e registrar a refeição planejada com um toque, em Refeições e no Hoje.

**Architecture:** Primeiro a remoção (migration `0004` e o código que dependia dela). Depois uma funcionalidade nova, `src/features/nutrition`, em quatro camadas, com o cardápio como dado, duas tabelas (`0005`) e telas sob demanda. O que cruza com `features/day` (água e os espaços no Hoje) é ligado em `src/app`.

**Tech Stack:** Vite, React 19, TypeScript, React Router, Supabase (Postgres, RLS, Realtime), Vitest (jsdom), `react-icons/fa6`, `sharp` (só na conversão das fotos), CSS com os tokens do tema Névoa.

**Spec:** [`../specs/2026-12-29-refeicoes-design.md`](../specs/2026-12-29-refeicoes-design.md)

## Global Constraints

- Nenhum `git add` nem `git commit`. Os passos de commit da skill não se aplicam.
- Nunca `supabase db reset`. Aplicar migration local com `pnpm exec supabase migration up`.
- Nada é aplicado no Supabase remoto nem publicado por quem executa.
- Nenhum dado pessoal em código, seed, migration ou log.
- JavaScript inicial de até 180 kB (`pnpm build` falha acima disso). Hoje está em 176,7: nada de refeições entra no pacote inicial além do provedor.
- O dia vira às 04:00 de America/Sao_Paulo. Só hoje e ontem aceitam gravação.
- Temas claro e escuro, ícones de `react-icons/fa6`, sem vermelho para meta passada ou refeição pulada, sem confete, sem contagem em sequência.
- Textos em pt-BR, diretos, sem bronca nem elogio.
- A tela responde ao toque na hora e volta atrás se não gravar.
- `tests/arch` precisa passar: `domain` sem relógio nem DOM; `application` sem pacotes; uma funcionalidade só importa `domain` e `application` de outra.
- Cada tarefa termina com `pnpm test` e `pnpm exec tsc --noEmit` sem erro.

## Review Focus

1. Toques repetidos, rede lenta ou "Desfazer" antes de gravar: fica um registro por refeição e vale o último toque (Tarefa 6).
2. Tela aberta além das 04:00: avisa e recarrega, sem gravar no dia que não se vê (Tarefa 6).
3. Registro ou cardápio guardado com um id que não existe mais: a refeição mostra o nome copiado ou a sugestão, nunca tela em branco (Tarefas 3 e 4).
4. Refeições falham ao carregar: os hábitos, a água e o sono continuam no Hoje (Tarefa 9).
5. "Comi fora" com vírgula ("32,5") ou campos vazios: aceita a vírgula, e vazio é "sem valor", não zero (Tarefa 7).

## Decisões deste plano que o desenho não fixava

- "Desfazer" regrava o registro anterior da refeição, ou apaga se não havia.
- As metas (1.800 kcal, 145 g) moram dentro do registro do cardápio.
- No primeiro acesso, o **+** mostra a refeição e não mostra a água.
- "Comi fora" pelo **+** abre a tela de Refeições já com o campo.
- As marcas da lista de compras ficam em `localStorage`, chave `ozma.compras`.
- A aba passa a ser controlada por uma lista de rotas prontas, no lugar de `DELIVERY`.

---

### Task 1: Banco sem "A reduzir"

**Files:**
- Create: `supabase/migrations/0004_remove_reduzir.sql`
- Modify: `tests/db/day.test.ts`, `tests/db/base.test.ts`, `tests/db/body.test.ts` (o que citar `urge_events`, `kind` ou `nickname`)

**Interfaces:**
- Consumes: esquema de `0002_habitos.sql` e `account_wipe` de `0003_agua_sono.sql`.
- Produces: `public.items` sem `kind` e `nickname`, com `block` obrigatório; sem a tabela `urge_events`.

- [ ] **Step 1: Ajustar os testes de banco para o esquema novo e acrescentar**

| Teste | Asserções |
| --- | --- |
| `não existe mais registro de uso` | `select to_regclass('public.urge_events')` → `null` |
| `item não tem tipo nem apelido` | `information_schema.columns` de `items` não traz `kind` nem `nickname` |
| `todo item tem período do dia` | insert sem `block` → `23502` |
| `três essenciais continua valendo` | o quarto → `essentials_limit` (teste que já existe, sem `kind`) |
| `account_wipe apaga só o de quem chama` | segue passando sem `urge_events` |

- [ ] **Step 2: Ver falhar**

Run: `pnpm test:db`
Expected: FAIL em `não existe mais registro de uso`

- [ ] **Step 3: Escrever a migration**

Nesta ordem: `drop table public.urge_events`; `delete from public.items where kind = 'reduce'`; derrubar o gatilho e a função `items_guard_kind`; recriar `essential_periods_guard` sem a verificação de tipo; `alter table public.items drop column kind cascade, drop column nickname cascade`; `alter column block set not null`; recriar `account_wipe` com `items`, `settings`, `water_logs` e `sleep_logs`. O cabeçalho do arquivo avisa que a exclusão não tem volta.

- [ ] **Step 4: Aplicar e ver passar**

Antes de aplicar, contar no banco local os itens do tipo `do`, os `essential_periods` e os `checkins`; depois, as três contagens são as mesmas.

Run: `pnpm exec supabase migration up` e `pnpm test:db`
Expected: `Applying migration 0004_remove_reduzir.sql` e PASS. Os itens "a reduzir" do banco local são apagados.

---

### Task 2: App sem "A reduzir" e Pausa

**Files:**
- Modify: `src/features/day/domain/{item,today,history}.ts`, `application/{ports,dayService}.ts`, `infrastructure/supabaseDayRepository.ts`
- Modify: `src/features/day/presentation/{TodayBoard.tsx,useToday.ts,groups.ts,body.css,day.css}` e `presentation/routine/{Composer,ItemSheet,ItemEditor,ItemDetail,RoutinePage,Rows,Tray,Ideas}.tsx`, `routine/{drafts.ts,routine.css}`
- Create: `src/features/day/presentation/QuickSheet.tsx`
- Delete: `presentation/LogUseSheet.tsx`, `presentation/routine/labels.ts`
- Modify: `src/app/shell/nav.ts`
- Test: `tests/unit/{dayFakes,screen}.ts` e `tests/unit/{dayRules,dayService,routine,routineRules,composer,todayScreen,sidebar,shell,sleepCard,accountScreen}.test.ts`

**Interfaces:**
- Produces:
  - `type Item = { id, title, block: Block, time: string | null, position, active }`; `ItemDraft = Pick<Item, 'title' | 'block' | 'time'>`
  - `DayRecords = { items, periods, checked }`; `TodayView` sem `reduce`
  - `buildHistory(records: { since: string; checks: string[] }, today: string): History` sem `triggers`
  - `type Group = 'essential' | 'suggested'`; `iconOf(block: Block)`
  - `QuickSheet({ open: boolean, onClose: () => void, children: ReactNode })`, título "Registrar", `variant="drawer"`

- [ ] **Step 1: Atualizar os testes**

Remover os casos de registro de uso, apelido, gatilho e "a reduzir". Acrescentar em `todayScreen.test.ts`:

```ts
it('não mostra nada de "a reduzir"', async () => {
  await open()
  expect(text()).not.toMatch(/A reduzir|Registrar uso/)
})
it('o + abre a folha com a água', async () => {
  await open(memoryRepo(three()), { pathname: '/', state: { registrar: true } })
  expect(document.querySelector('[role="dialog"]')?.textContent).toMatch(/Registrar.*Água/s)
})
```

Em `shell.test.ts`, o menu não traz "Pausa".

- [ ] **Step 2: Ver falhar**

Run: `pnpm test`
Expected: FAIL nos testes novos

- [ ] **Step 3: Remover de domínio, aplicação e infraestrutura**

Sai `Kind`, `TRIGGERS`, `Trigger`, `nickname`, `withUses`, `logUse`, `addUse`, `removeUse` e toda leitura de `urge_events`, inclusive em `exportAll`.

- [ ] **Step 4: Remover das telas e do menu**

`TodayBoard` troca `LogUseSheet` por `QuickSheet` com `QuickWater`. Em `nav.ts` sai o item `/pausa`, também de `MANAGE`.

- [ ] **Step 5: Ver passar**

Run: `pnpm test && pnpm exec tsc --noEmit`
Expected: PASS. `grep -rniE "reduzir|reduce'|urge|nickname|pausa" src` não traz nada da função (só `Array.reduce` e `prefers-reduced-motion`).

---

### Task 3: Cardápio e regras

**Files:**
- Create: `src/features/nutrition/domain/{menu,baseMenu,meals,kitchen}.ts`
- Test: `tests/unit/mealRules.test.ts`

**Interfaces:**
- Produces, em `menu.ts`:

```ts
export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner'] as const
export type Slot = (typeof SLOTS)[number]
export type FruitId = 'banana' | 'mamao' | 'manga' | 'abacaxi' | 'uva' | 'pessego' | 'ameixa' | 'lichia' | 'coco'
export type Macros = { kcal: number; protein: number; carb: number; fat: number }
export type Option = Macros & { id: string; name: string; items: string[]; photo: string; fruit?: FruitId }
export type Part = Macros & { id: string; name: string; portion: string; photo: string }
export type Fruit = { id: FruitId; name: string; portion: string; photo: string }
export type Choice =
  | { kind: 'option'; option: string; fruit?: FruitId }
  | { kind: 'plate'; protein: string; carb: string }
  | { kind: 'quick'; fruit?: FruitId }
export type Menu = {
  version: number
  goals: { kcal: number; protein: number }
  times: Record<Slot, string>
  breakfast: Option[]
  snack: Option[]
  proteins: Part[]
  carbs: Part[]
  fixed: Macros & { items: { name: string; portion: string; photo: string }[] }
  fruits: Fruit[]
  quick: Option
  /** Índice 0 é domingo. */
  week: Record<Slot, Choice>[]
}
```

- Produces, em `meals.ts`:

```ts
export type Values = { kcal: number | null; protein: number | null; carb: number | null; fat: number | null }
export type Dish = Values & { name: string; photo: string | null; plate: string[] | null; fruit: Fruit | null; estimated: boolean }
export type Source = 'menu' | 'quick' | 'off'
export type MealLog = Values & { slot: Slot; source: Source; choice: Choice | null; name: string; eatenAt: string | null }
export type Meal = Dish & { slot: Slot; time: string; source: Source; choice: Choice | null; eaten: boolean }
export type OffMenu = { name: string; kcal: number | null; protein: number | null }

export function dishOf(menu: Menu, choice: Choice): Dish | null
export function suggestion(menu: Menu, day: string, slot: Slot): Choice
export function chosen(menu: Menu, slot: Slot, choice: Choice, eatenAt: string | null): MealLog
export function offLog(slot: Slot, input: OffMenu, eatenAt: string): MealLog
/** O que sobra ao desmarcar: "comi fora" some; o resto fica escolhido. */
export function unmarked(log: MealLog): MealLog | null
export function dayMeals(menu: Menu, day: string, logs: MealLog[]): Meal[]
export function focusMeal(meals: Meal[], picked: Slot | null): Meal | null
export function totals(meals: Meal[]): { kcal: number; protein: number }
export function checkOffMenu(input: OffMenu): string | null
```

`estimated` é verdadeiro no prato e na refeição rápida. `plate` traz as fotos na ordem salada, proteína, carboidrato, feijão.

- [ ] **Step 1: Escrever os testes**

```ts
const PDF = [[1805,151],[1822,142],[1804,153],[1804,150],[1805,151],[1797,150],[1786,143]] // domingo a sábado
const SUNDAY = '2026-12-27'
it('a semana pronta bate com o PDF', () => {
  PDF.forEach(([kcal, protein], i) => {
    const meals = dayMeals(BASE_MENU, addDays(SUNDAY, i), []).map((m) => ({ ...m, eaten: true }))
    expect(Math.abs(totals(meals).kcal - kcal)).toBeLessThanOrEqual(5)
    expect(Math.abs(totals(meals).protein - protein)).toBeLessThanOrEqual(2)
  })
})
```

| Teste | Asserções |
| --- | --- |
| `o prato soma proteína, carboidrato e fixos` | patinho + macarrão → kcal `569` (219 + 135 + 215), proteína `47.5` (36 + 4.5 + 7), nome `Patinho + macarrão`, `estimated` |
| `trocar a fruta não muda os números` | `cuscuz` com `manga`: mesmos valores, `fruit.id` `manga` |
| `a próxima é a primeira não marcada` | café marcado → `lunch`; almoço e jantar marcados → `breakfast`; todas → `null` |
| `a linha tocada vai para o destaque` | `focusMeal(meals, 'dinner')` → jantar, mesmo marcado |
| `id que não existe` | log com `option: 'sumiu'` → `name` do log; `dishOf` → `null`; escolha sem log inválida cai na sugestão |
| `desmarcar` | `off` → `null`; `menu` → mesmo log com `eatenAt` nulo |
| `comi fora` | nome vazio e com 61 caracteres recusados; kcal 5001 e proteína 501 recusadas; `null` aceito |

- [ ] **Step 2: Ver falhar**

Run: `pnpm test mealRules`
Expected: FAIL, módulo não existe

- [ ] **Step 3: Escrever `baseMenu.ts` (`version: 1`) com estes valores**

Metas `1800` kcal e `145` g. Horários `07:45`, `12:00`, `16:00`, `19:30`. `photo` é o nome do arquivo em `public/img/food/` sem extensão.

| id | nome | itens | kcal/P/C/G | fruta | foto |
| --- | --- | --- | --- | --- | --- |
| ovos | Ovos no pão | 3 ovos; 1 pão francês | 447/25/51/16 | banana | pao-com-ovo |
| pote | Pote | 200 g de iogurte proteico; 30 g de aveia; 10 g de linhaça | 366/27/55/6 | banana | pote |
| panqueca | Panqueca | 2 ovos; 30 g de aveia; 100 g de iogurte por cima | 403/29/46/12 | banana | panqueca |
| tapioca | Tapioca | 50 g de goma; 2 ovos; 50 g de frango | 426/30/51/11 | banana | tapioca-frango-ovo |
| cuscuz | Cuscuz | 120 g de cuscuz pronto; 2 ovos; 50 g de frango | 444/33/52/12 | mamao | cuscuz-ovo-frango |
| sanduiche | Sanduíche | 1 pão francês; 90 g de frango desfiado; 20 g de requeijão | 348/34/30/9 | | pao-com-frango |
| pate | Patê de atum | 100 g de atum escorrido; 20 g de requeijão; 1 pão francês | 317/32/30/7 | | pao-com-atum |
| carne | Tapioca de carne | 50 g de goma; 90 g de músculo desfiado | 295/28/30/6 | | tapioca-carne |
| iogurte | Iogurte com fruta | 250 g de iogurte proteico; 10 g de linhaça | 281/28/38/4 | mamao | iogurte-com-linhaca |
| rapida | Sem ânimo para cozinhar | 1 pão francês; 100 g de frango desfiado; 170 g de iogurte proteico | 490/53/59/5 | banana | pao-com-frango |

As cinco primeiras são `breakfast`, as quatro seguintes `snack`, a última `quick`.

| Prato | nome, porção | kcal/P/C/G | foto |
| --- | --- | --- | --- |
| frango | Frango, 110 g | 179/35/0/3.5 | frango-desfiado |
| patinho | Patinho, 100 g | 219/36/0/7.5 | carne-moida |
| musculo | Músculo, 110 g | 213/34/0/7.5 | carne-desfiada |
| lombo | Lombo, 100 g | 210/36/0/6.5 | lombo |
| atum | Atum, 130 g | 151/34/0/1.5 | atum |
| ovos | Ovos + frango, 2 ovos + 60 g | 244/32/1/11 | ovo-frito |
| arroz | Arroz, 100 g | 128/2.5/28/0 | arroz |
| batata | Batata, 250 g | 130/3/30/0 | batata |
| macarrao | Macarrão, 90 g | 135/4.5/27/1 | macarrao |
| cuscuz | Cuscuz, 120 g | 135/2.5/30/1 | cuscuz |

`fixed`: 215/7/24/10.5; itens Salada "200 g ou mais" (`salada`), Feijão "100 g" (`feijao`), Azeite "10 g" (`azeite`).

Frutas (id, porção): banana "1 unidade", mamao "180 g", manga "120 g", abacaxi "170 g", uva "130 g", pessego "2 unidades", ameixa "3 unidades", lichia "8 a 10", coco "Água de coco, 300 ml" (foto `coco-verde`). Nas demais a foto tem o mesmo nome do id.

| Dia | café | almoço | lanche | jantar |
| --- | --- | --- | --- | --- |
| dom | pote | patinho + arroz | sanduiche | frango + cuscuz |
| seg | ovos | frango + arroz | carne | musculo + batata |
| ter | pote | patinho + macarrao | sanduiche | frango + arroz |
| qua | cuscuz | musculo + arroz | iogurte | frango + batata |
| qui | panqueca | frango + arroz | pate | patinho + batata |
| sex | tapioca | patinho + arroz | iogurte | frango + macarrao |
| sáb | ovos | musculo + batata | iogurte | atum + macarrao |

- [ ] **Step 4: Escrever `kitchen.ts` com o texto das páginas 6, 11, 12 e 15 do PDF**

Exporta `PREP` (dois dias, com quantidades e foto de cada proteína), `STEPS` (quatro), `SHOPPING` (quatro grupos de `{ name, amount }`) e `TIPS` (molho de iogurte, lentilha, pesar na primeira semana, inchaço, e o aviso "Os números são estimativas, não prescrição…" inteiro, com o SAMU 192). PDF em `C:\Users\Eduardo Zamai\Downloads\Cardapio de base.pdf`.

- [ ] **Step 5: Implementar `meals.ts` e ver passar**

Run: `pnpm test mealRules`
Expected: PASS

---

### Task 4: Banco, porta e serviço

**Files:**
- Create: `supabase/migrations/0005_refeicoes.sql`, `src/features/nutrition/application/{ports,mealService}.ts`, `src/features/nutrition/infrastructure/supabaseMealRepository.ts`, `src/app/meals.ts`
- Modify: `src/app/providers.tsx`
- Test: `tests/db/meals.test.ts`, `tests/unit/{mealService.test.ts,mealFakes.ts}`

**Interfaces:**
- Consumes: Tarefa 3; `assertWritable`, `dayFor`, `Which` de `features/day/application/writable`; `DayError` de `features/day/application/ports`; `allRows`, `userId`, `userChannel`.
- Produces:

```ts
export interface MealRepository {
  menu(): Promise<Menu | null>
  saveMenu(menu: Menu): Promise<void>
  logs(day: string): Promise<MealLog[]>
  /** Um por dia e refeição: grava por cima. */
  save(day: string, log: MealLog): Promise<void>
  remove(day: string, slot: Slot): Promise<void>
  exportAll(): Promise<Record<string, unknown>>
  watch(onChange: () => void): () => void
}
export type MealDay = { day: string; menu: Menu; logs: MealLog[] }
export function createMealService(repo: MealRepository, base: Menu, now: () => Date): {
  dayOf(which: Which): string
  instant(): string
  read(day: string): Promise<MealDay>
  save(day: string, log: MealLog): Promise<void>
  remove(day: string, slot: Slot): Promise<void>
  /** Tira as trocas não marcadas do dia. */
  reset(day: string): Promise<void>
  watch(onChange: () => void): () => void
}
export type MealService = ReturnType<typeof createMealService>
// src/app/meals.ts
export const meals: MealService
export const mealLogs: MealRepository
```

- `providers.tsx` carrega `./meals` só por `import()`; a exportação ganha `refeicoes: await (await import('./meals')).mealLogs.exportAll()`.

- [ ] **Step 1: Escrever os testes de banco**

Mesmo formato de `tests/db/body.test.ts`.

| Teste | Asserções |
| --- | --- |
| `anon não lê cardápio nem refeições` | `42501` |
| `outra conta não lê, muda nem apaga` | `rowCount` 0; insert com `owner_id` alheio → `42501` |
| `uma refeição por dia e horário` | segundo insert igual → `23505` |
| `valores fora da faixa` | `slot` `ceia`, `kcal` 5001, `name` vazio → `23514` |
| `o aviso em tempo real não leva valores` | cita as tabelas, sem nome nem número |
| `account_wipe apaga só o de quem chama` | nas duas tabelas |

- [ ] **Step 2: Ver falhar** — Run: `pnpm test:db` · Expected: FAIL, `relation "public.meal_menus" does not exist`

- [ ] **Step 3: Escrever `0005`, aplicar e ver passar**

`meal_menus (owner_id pk, version int >= 1, menu jsonb objeto, updated_at)`; `meal_logs (owner_id, local_date, slot, source in ('menu','quick','off'), choice jsonb, name 1..60, kcal 0..5000, protein_g numeric(5,1) 0..500, carb_g 0..1000, fat_g 0..500, eaten_at)`, chave `(owner_id, local_date, slot)`. RLS, concessões e `notify_owner` como no laço de `0002`; `account_wipe` recriada com as duas.

Run: `pnpm exec supabase migration up && pnpm test:db` · Expected: PASS

- [ ] **Step 4: Escrever os testes do serviço**

| Teste | Asserções |
| --- | --- |
| `a primeira leitura grava o cardápio` | `saveMenu` uma vez; a segunda leitura não grava |
| `versão antiga é substituída` | guardado `version: 0` → grava o de base |
| `só hoje e ontem` | `save` e `remove` em anteontem → `DayError` |
| `reset mantém o que foi comido` | um marcado e um trocado → só o marcado fica |

- [ ] **Step 5: Implementar, ver passar**

Run: `pnpm test && pnpm exec tsc --noEmit` · Expected: PASS

---

### Task 5: Fotos

**Files:**
- Create: `tools/build-food.ts`, `public/img/food/*.webp`
- Test: `tests/unit/foodPhotos.test.ts`

**Interfaces:**
- Produces: `/img/food/<photo>.webp` para todo `photo` de `BASE_MENU` e `PREP`, mais `panela-de-pressao`, `molho-de-iogurte` e `lentilha`.

- [ ] **Step 1: Teste** — cada `photo` citado em `BASE_MENU` e `kitchen.ts` existe em `public/img/food/`, e cada arquivo tem até 60 kB.
- [ ] **Step 2: Ver falhar** — Run: `pnpm test foodPhotos` · Expected: FAIL
- [ ] **Step 3: Escrever o script** — `sharp`, origem `docs/superpowers/mockups/food-real/itens/`, nome sem o prefixo `NN-`, `resize(384, 384, { fit: 'inside' })`, `webp({ quality: 82 })`, só a lista usada. Rodar `node tools/build-food.ts`.
- [ ] **Step 4: Ver passar** — Run: `pnpm test foodPhotos` · Expected: PASS. Abrir três fotos e conferir o fundo transparente.

---

### Task 6: A tela do dia

**Files:**
- Create: `src/features/nutrition/presentation/{context.tsx,useMeals.ts,useMealWater.ts,MealsPage.tsx,MealHero.tsx,MealRow.tsx,MealPicture.tsx,MealRings.tsx,meals.css}`
- Modify: `src/app/{App.tsx,providers.tsx}`, `src/app/shell/{nav.ts,Dock.tsx,Sidebar.tsx,AvatarMenu.tsx}`
- Test: `tests/unit/{mealsScreen.test.ts,shell.test.ts,sidebar.test.ts}`

**Interfaces:**
- Consumes: Tarefas 3 a 5; `WaterService['read' | 'watch']`, `waterTotal`, `dayGoal`, `formatVolume`.
- Produces:

```ts
export function MealProvider(props: { load: () => Promise<MealService>; water: Pick<WaterService, 'read' | 'watch'>; children: ReactNode }): JSX.Element
export type Meals = {
  state: { status: 'loading' | 'error' } | { status: 'ready'; day: string; menu: Menu; meals: Meal[] }
  /** Devolve o Desfazer, ou `null` se não gravou nada. */
  eat(slot: Slot, choice?: Choice): (() => void) | null
  uneat(slot: Slot): void
  choose(slot: Slot, choice: Choice): void
  off(slot: Slot, input: OffMenu): (() => void) | null
  reset(): void
  retry(): void
}
export function useMeals(which: Which): Meals
export function MealPicture(props: { dish: Dish; size: number }): JSX.Element  // foto, ou o prato desenhado
// nav.ts
export const READY: string[] = ['/', '/rotina', '/conta', '/refeicoes']
export const available: (items: NavItem[], ready?: string[]) => NavItem[]
export function sidebarGroups(ready?: string[]): { label: string; items: NavItem[] }[]
```

`useMeals` segue `useWater.ts`: o que ainda não foi confirmado fica por cima do que veio do banco, as gravações saem em fila, a resposta antiga não passa por cima da nova, e o dia virado avisa "O dia virou. Confira e toque de novo." e recarrega.

- [ ] **Step 1: Escrever os testes** (relógio em `2026-12-29T15:00:00Z`, terça)

| Teste | Asserções |
| --- | --- |
| `destaca a primeira não marcada` | "Próxima" mostra Café da manhã, "Pote", "366 kcal · 27 g" |
| `um toque marca e passa adiante` | clicar "Comi" → destaque "Almoço"; anel "27 g"; repositório com um log `eatenAt` |
| `desfazer volta` | "Desfazer" → sem log, destaque no café |
| `tocar duas vezes rápido` | um log só; marcar e desfazer antes de o banco responder termina sem log |
| `tocar numa linha leva ao destaque` | clicar "Jantar" → destaque Jantar |
| `dia completo` | quatro marcadas → "Dia registrado" |
| `ontem` | "Ver ontem" mostra a semana de segunda (`Ovos no pão`) e grava na data de ontem |
| `dia virado` | relógio passa das 04:00 → toque avisa e não grava |
| `falha de gravação` | `save` rejeita → marca volta e aparece aviso |
| `menu` | `available(TABS)` → Hoje, Refeições; barra lateral sem Jornada e Ajustes |

- [ ] **Step 2: Ver falhar** — Run: `pnpm test mealsScreen shell sidebar` · Expected: FAIL
- [ ] **Step 3: Contexto, hooks e nav**
- [ ] **Step 4: Tela e rota** — `/refeicoes` com `lazy`. Layout da opção B do mockup: três anéis pequenos (proteína, kcal, água), cartão de destaque com foto de 172 px, "Comi" de 46 px de altura, "Trocar" e "Comi fora", linhas compactas com círculo de 40 px, e os links "Semana pronta" e "Cozinha". Passar da meta mantém a cor. Fruta, quando houver, ao lado da foto. Foto que falha some sem deslocar o texto (`onError`).
- [ ] **Step 5: Ver passar** — Run: `pnpm test && pnpm exec tsc --noEmit` · Expected: PASS

---

### Task 7: Trocar e "Comi fora"

**Files:**
- Create: `presentation/{SwapSheet.tsx,PlateBuilder.tsx,OffMenuSheet.tsx}`
- Modify: `presentation/{MealsPage.tsx,meals.css}`
- Test: `tests/unit/mealsScreen.test.ts`

**Interfaces:**
- Consumes: `Meals.choose`, `Meals.eat`, `Meals.off`.
- Produces: `SwapSheet({ slot: Slot | null, menu, meal, onUse(choice), onEat(choice), onClose })`; `OffMenuSheet({ slot: Slot | null, onSubmit(input: OffMenu), onClose })`. `MealsPage` abre `OffMenuSheet` na próxima refeição quando chega com `location.state.fora`.

- [ ] **Step 1: Escrever os testes**

| Teste | Asserções |
| --- | --- |
| `trocar o café` | "Trocar" → 5 cartões; "Cuscuz" + "Usar" → destaque "Cuscuz", sem marca |
| `montar o prato` | no almoço, "Músculo" + "Arroz" + "Comi" → log `{kind:'plate'}` marcado; total "556 kcal" na folha |
| `trocar fruta` | "Manga" → log com `fruit: 'manga'`, mesmas kcal |
| `refeição rápida` | "Sem ânimo para cozinhar" em qualquer folha → `source: 'quick'`, 490 kcal |
| `trocar uma marcada` | continua marcada com os valores novos |
| `comi fora` | nome "Pizza", proteína "32,5", kcal vazio → log `off`, `protein 32.5`, `kcal null`; anéis somam só o informado |
| `comi fora sem nome` | botão desligado |
| `chegando do +` | `state: { fora: true }` abre o campo "O que foi?" |

- [ ] **Step 2: Ver falhar** — Run: `pnpm test mealsScreen` · Expected: FAIL
- [ ] **Step 3: Implementar** — folhas com `Overlay variant="drawer"`; o prato se monta com `MealPicture`; "≈" antes de carboidrato e gordura quando `estimated`; rodapé com "Usar" e "Comi"; número com vírgula ou ponto.
- [ ] **Step 4: Ver passar** — Run: `pnpm test && pnpm exec tsc --noEmit` · Expected: PASS

---

### Task 8: Semana pronta e Cozinha

**Files:**
- Create: `presentation/{WeekSheet.tsx,KitchenPage.tsx}`
- Modify: `presentation/{MealsPage.tsx,meals.css}`, `src/app/App.tsx`
- Test: `tests/unit/{mealsScreen.test.ts,kitchen.test.ts}`

**Interfaces:**
- Consumes: `dayMeals`, `Meals.reset`, `kitchen.ts`.
- Produces: rota `/refeicoes/cozinha` (`lazy`).

- [ ] **Step 1: Testes**

| Teste | Asserções |
| --- | --- |
| `semana` | sete dias com quatro nomes e total; o de hoje com `aria-current="date"` |
| `voltar às sugestões` | depois de trocar o café → volta "Pote"; o marcado permanece |
| `cozinha` | "Domingo", "Quarta à noite", "SAMU 192" |
| `compras` | marcar "Banana" sobrevive a remontar; "Desmarcar tudo" limpa; `localStorage` indisponível não quebra |

- [ ] **Step 2: Ver falhar** — Run: `pnpm test mealsScreen kitchen` · Expected: FAIL
- [ ] **Step 3: Implementar**
- [ ] **Step 4: Ver passar** — Run: `pnpm test && pnpm exec tsc --noEmit` · Expected: PASS

---

### Task 9: No Hoje e no botão +

**Files:**
- Create: `presentation/{NextMealCard.tsx,QuickMeal.tsx}`
- Modify: `src/features/day/presentation/TodayBoard.tsx`, `src/app/pages/TodayPage.tsx`
- Test: `tests/unit/todayScreen.test.ts`

**Interfaces:**
- Consumes: `useMeals`, `MealPicture`, `QuickSheet`.
- Produces: `TodayBoard({ meal?: (which: Which) => ReactNode; quickMeal?: (close: () => void) => ReactNode })`; `TodayPage` passa os dois, com `lazy` e `Suspense fallback={null}`.

- [ ] **Step 1: Testes**

| Teste | Asserções |
| --- | --- |
| `cartão depois da água` | ordem no texto: Essenciais, Água, Próxima refeição, Sono |
| `marcar no Hoje` | "Comi" → cartão passa ao almoço |
| `tudo marcado` | o cartão some |
| `primeiro acesso` | sem cartão; o **+** mostra a refeição e não a água |
| `+` | "Comi: Pote" marca; "Comi fora" leva a `/refeicoes` com `fora` |
| `refeições falham` | `logs` rejeita → Essenciais e Água continuam; o cartão oferece "Tentar de novo" |
| `ontem` | o cartão usa o dia de ontem |

- [ ] **Step 2: Ver falhar** — Run: `pnpm test todayScreen` · Expected: FAIL
- [ ] **Step 3: Implementar** — o cartão vai entre `WaterCard` e `SleepCard`; tocar nele (fora do "Comi") abre `/refeicoes`.
- [ ] **Step 4: Ver passar** — Run: `pnpm test && pnpm exec tsc --noEmit` · Expected: PASS

---

### Task 10: Documentos e conferência

**Files:**
- Modify: `docs/superpowers/specs/2026-12-28-ozma-v2-design.md`, `docs/DEPLOY.md`

- [ ] **Step 1: Desenho geral** — tirar "A reduzir" e Pausa das seções 1, 2, 10, 11.5, 11.8, 11.9, 11.11, 12, 15 e 16, e apontar para o desenho desta etapa.
- [ ] **Step 2: `DEPLOY.md`** — seção "Publicar refeições": exportar os dados se quiser guardar o "A reduzir"; `pnpm exec supabase db push` (aplica `0004` e `0005`); publicar logo em seguida, porque o app antigo mostra erro no Hoje entre uma coisa e outra.
- [ ] **Step 3: Tudo junto** — Run: `pnpm test && pnpm test:db && pnpm build` · Expected: PASS e `JS inicial` ≤ 180 kB
- [ ] **Step 4: Na tela, com o Supabase local** — 360 px e desktop, claro e escuro: marcar, trocar, montar o prato, comi fora, semana, cozinha, Hoje e **+**; o gesto de voltar fecha cada folha; console sem erro. Conta de teste criada para isso é apagada ao fim.
