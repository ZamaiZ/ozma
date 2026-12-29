# Etapa 1: Hábitos e tela Hoje · plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a tela Hoje registra essenciais, sugeridos e itens a reduzir.

**Architecture:** funcionalidade `day` em quatro camadas. Regras puras em `domain` (portadas de `../ozma/features/routine/application/`), casos de uso em `application`, Supabase em `infrastructure`, telas em `presentation`, ligação em `app/providers.tsx`.

**Tech Stack:** a atual do projeto. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-28-ozma-v2-design.md` (§8, §11.5, §12 a §15).

## Global Constraints

- **Sem `git add` e sem `git commit`.** Tudo fica em Changes na `master`. Nenhum passo deste plano versiona.
- Nada de dado pessoal em código, seed, migration, comentário ou log. Ideias de itens são genéricas.
- Não rodar `supabase db reset`: apaga a conta local. Usar `pnpm exec supabase migration up`.
- O dia vira às 04:00 em `America/Sao_Paulo`. Só hoje e ontem aceitam escrita.
- Até 3 essenciais. Trocar um essencial vale a partir de amanhã (no primeiro dia, vale hoje).
- Toda tabela pessoal: `owner_id`, RLS com `owner_id = auth.uid()` e `is_member()`, `anon` sem nada.
- A tela atualiza de imediato; se a gravação falhar, volta atrás e avisa. Sem vermelho por deslize.
- Celular primeiro, sem rolagem horizontal em 360 px. JS inicial até 180 kB (hoje: 162,8 kB).
- `domain` e `application` não importam pacotes; `tests/arch` garante.

## Tela aprovada (28/12/2026)

- Cabeçalho: data, título "Hoje" ou "Ontem", link para o outro dia, anel com `feitos/total` dos essenciais. A saudação atual sai.
- Cartões: **Essenciais** (linha com marca, nome e horário), **Sugeridos** (pílulas por Manhã, Tarde, Noite), **A reduzir** (apelido e contador). Cartão sem item não aparece.
- "A reduzir": pílula → gatilho → Registrar (3 toques), nota opcional, aviso com **Desfazer**.
- Primeiro acesso: anéis, "Comece com até 3 essenciais", ideias em pílulas, "Criar o meu", "Começar".
- Menu do celular: Hoje e **+**.

## Decisões minhas neste plano

1. "Editar" (no cartão Essenciais) põe a tela em modo de edição: os três cartões aparecem, mesmo vazios, e o formulário abre dentro do cartão.
2. O **+** abre o registro de uso. No computador, usa-se o cartão.
3. Gatilhos iguais aos do v1 (Mensagem, Encontro, Sozinho em casa, Tédio, Ansiedade, Cansaço, Outro). Texto pessoal vai na nota.
4. Item ligado a treino, ciclo de 90 dias, horários de acordar e dormir ficam para as etapas seguintes.
5. Remover um item arquiva (o histórico fica) e oferece Desfazer.

## Review Focus

1. App aberto atravessando as 04:00: ao voltar o foco mostra o dia novo; escrita em anteontem é recusada com mensagem. (Tarefas 3 e 4)
2. Toques rápidos na mesma linha: sem erro de duplicidade; vale o último toque. (Tarefas 1 e 4)
3. Trocar um essencial hoje: o novo começa amanhã, a tela diz isso e o quarto é recusado sem deixar item pela metade. (Tarefas 1, 3 e 5)
4. Sem rede ao marcar: a marca volta e um aviso aparece. (Tarefa 4)
5. O nome real de um item a reduzir nunca aparece em Hoje, no registro nem no aviso. (Tarefas 2 e 6)

## Arquivos

```
supabase/migrations/0002_habitos.sql        novo
src/shared/lib/day.ts                       + appDay, addDays
src/shared/infra/userChannel.ts             novo (sai do repositório de perfil)
src/features/day/domain/                    item.ts essentials.ts today.ts
src/features/day/application/               ports.ts dayService.ts
src/features/day/infrastructure/            supabaseDayRepository.ts
src/features/day/presentation/              context.tsx useToday.ts TodayBoard.tsx DayRing.tsx
                                            FirstAccess.tsx EditItems.tsx LogUseSheet.tsx day.css
src/app/{providers.tsx,pages/TodayPage.tsx,shell/Dock.tsx}
src/features/auth/                          exportar inclui os hábitos
src/shared/overlay/Toast.tsx                + botão de ação
tests/db/day.test.ts                        novo
tests/unit/{dayRules,dayService,userChannel,todayScreen}.test.ts
```

---

### Task 1: Banco

**Files:** Create `supabase/migrations/0002_habitos.sql`, `tests/db/day.test.ts`. Modelo: `0001_base.sql` e `../ozma/supabase/migrations/20261228000000_routine_core.sql`.

**Interfaces — Produces:**
- `items(id, owner_id, kind 'do'|'reduce', title 1..60, nickname 1..24, block 'morning'|'afternoon'|'night', time_of_day, position, active, created_at)`; `do` exige `block`; `reduce` exige `nickname` e não tem bloco nem horário; `kind` não muda.
- `essential_periods(id, owner_id, item_id, valid_from, valid_until)`: intervalo semiaberto; só item `do`; um período aberto por item.
- `checkins(owner_id, item_id, local_date, created_at)`, chave `(item_id, local_date)`.
- `urge_events(id, owner_id, item_id nullable, local_date, occurred_at, trigger_tag, note <= 500)`; `trigger_tag` in `message, meetup, alone, boredom, anxiety, tired, other`.
- FKs compostas `(item_id, owner_id)`; gatilho `notify_owner` nas quatro tabelas.
- Erro `essentials_limit` quando algum dia passaria de 3.
- `account_wipe()` apaga `urge_events`, `items` (períodos e marcas em cascata) e `settings`.

- [ ] **Step 1: testes que falham** em `tests/db/day.test.ts`, com os helpers de `tests/db/helpers.ts`:
  - `anon não lê as tabelas de hábitos` → `42501` nas quatro.
  - `outra conta não lê nem grava item alheio` → 0 linhas; inserir `checkins` com `item_id` alheio falha (`23503`).
  - `quarto essencial é recusado, inclusive contando período já fechado` → `P0001`.
  - `item a reduzir não vira essencial` → `P0001`.
  - `marcar duas vezes o mesmo dia com on conflict do nothing deixa uma linha`.
  - `o aviso em tempo real não leva nome nem apelido` → payload sem os textos inseridos.
  - `account_wipe apaga só os hábitos de quem chama`.
- [ ] **Step 2:** `pnpm test:db` → FAIL (`relation "public.items" does not exist`).
- [ ] **Step 3:** escrever a migration; `pnpm exec supabase migration up`.
- [ ] **Step 4:** `pnpm test:db` → tudo passa (8 antigos mais 7).

### Task 2: Regras (domínio)

**Files:** Create `src/features/day/domain/{item,essentials,today}.ts`, `tests/unit/dayRules.test.ts`; Modify `src/shared/lib/day.ts`.

**Interfaces — Produces:**
```ts
// shared/lib/day.ts
appDay(date: Date): string                 // vira às 04:00
addDays(day: string, n: number): string
// item.ts
type Kind = 'do' | 'reduce'; type Block = 'morning' | 'afternoon' | 'night'
type Item = { id: string; kind: Kind; title: string; nickname: string | null; block: Block | null; time: string | null; position: number; active: boolean }
type ItemDraft = Pick<Item, 'kind' | 'title' | 'nickname' | 'block' | 'time'>
const TRIGGERS: readonly ['message','meetup','alone','boredom','anxiety','tired','other']; type Trigger
checkItem(d: ItemDraft): string | null     // mensagens do v1 (validation/schema.ts)
compareItems(a: Item, b: Item): number     // bloco, horário (sem horário no fim), posição
// essentials.ts
const MAX_ESSENTIALS = 3; type Period = { id: string; itemId: string; validFrom: string; validUntil: string | null }
essentialIdsOn(periods: Period[], day: string): Set<string>
essentialsFull(periods: Period[], from: string): boolean
planEssentialChange(periods: Period[], change: { itemId: string; essential: boolean }, today: string): EssentialChange  // igual ao v1
// today.ts
type DayRecords = { items: Item[]; periods: Period[]; checked: string[]; used: (string | null)[] }
type Row = { id: string; title: string; block: Block; time: string | null; done: boolean }
type TodayView = { day: string; essentials: Row[]; suggested: Row[]; reduce: { id: string; label: string; uses: number }[]; firstAccess: boolean }
buildToday(records: DayRecords, day: string): TodayView
withCheck(view: TodayView, itemId: string, done: boolean): TodayView
progress(view: TodayView): { done: number; total: number }
```

- [ ] **Step 1: testes que falham:**
  - `o dia vira às 04:00 de São Paulo`: `appDay(new Date('2026-12-29T06:59:00Z'))` = `2026-12-28`; `07:00Z` = `2026-12-29`.
  - `trocar essencial vale amanhã, e no primeiro dia vale hoje`.
  - `essencial sai da lista de sugeridos; arquivado só aparece enquanto ainda é essencial`.
  - `a reduzir leva só o apelido` → `view.reduce[0]` sem a chave `title`; `JSON.stringify(view)` não contém o nome real.
  - `progresso conta só essenciais`.
  - `sem nenhum item, mesmo arquivado, é o primeiro acesso`.
- [ ] **Step 2:** `pnpm test` → FAIL (módulos inexistentes).
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `pnpm test` → passa, inclusive arquitetura.

### Task 3: Casos de uso, Supabase e tempo real

**Files:** Create `application/{ports,dayService}.ts`, `infrastructure/supabaseDayRepository.ts`, `shared/infra/userChannel.ts`, `tests/unit/{dayService,userChannel}.test.ts`; Modify `supabaseProfileRepository.ts`, `providers.tsx`.

**Interfaces — Consumes:** Tarefas 1 e 2. **Produces:**
```ts
// userChannel.ts: um canal `user:<id>` por conta, dividido por todos os repositórios
userChannel(client: SupabaseClient): { watch(onChange: () => void): () => void }
// ports.ts
class DayError extends Error {}            // mensagem pronta para a tela
interface DayRepository {
  read(day: string): Promise<DayRecords>
  items(): Promise<Item[]>; periods(): Promise<Period[]>
  addItem(item: ItemDraft & { position: number }): Promise<string>
  updateItem(id: string, patch: Partial<ItemDraft> & { active?: boolean }): Promise<void>
  openPeriod(itemId: string, from: string): Promise<void>
  setPeriodEnd(periodId: string, until: string | null): Promise<void>
  check(itemId: string, day: string): Promise<void>; uncheck(itemId: string, day: string): Promise<void>
  addUse(u: { itemId: string; day: string; trigger: Trigger; note: string | null }): Promise<string>
  removeUse(id: string): Promise<void>
  exportAll(): Promise<Record<string, unknown>>
  watch(onChange: () => void): () => void
}
// dayService.ts
type Which = 'today' | 'yesterday'; type EditItem = Item & { essential: boolean }
createDayService(repo: DayRepository, now: () => Date) => {
  read(which: Which): Promise<TodayView>
  list(): Promise<EditItem[]>
  setDone(itemId: string, day: string, done: boolean): Promise<void>
  logUse(itemId: string, day: string, trigger: Trigger, note: string): Promise<string>
  undoUse(id: string): Promise<void>
  saveItem(id: string | null, draft: ItemDraft, essential: boolean): Promise<void>
  archive(itemId: string): Promise<() => Promise<void>>   // devolve o Desfazer
  start(drafts: ItemDraft[]): Promise<void>               // primeiro acesso
  watch(onChange: () => void): () => void
}
```

- [ ] **Step 1: testes que falham**, com repositório em memória e relógio fixo:
  - `anteontem é recusado` → `DayError` "Só dá para editar hoje e ontem."
  - `quarto essencial é recusado antes de criar o item` → `items()` continua com 3.
  - `arquivar essencial fecha o período amanhã, e o Desfazer reabre`.
  - `primeiro acesso cria até 3 essenciais valendo hoje`.
  - `dois repositórios ouvindo abrem um canal só` (cliente falso; `client.channel` chamado 1 vez; `SIGNED_OUT` fecha).
- [ ] **Step 2:** `pnpm test` → FAIL.
- [ ] **Step 3:** implementar. `check` usa `upsert` com `ignoreDuplicates`; `essentials_limit` vira `DayError` "São no máximo 3 essenciais."
- [ ] **Step 4:** `pnpm test` → passa.

### Task 4: Tela Hoje (ver e marcar)

**Files:** Create `presentation/{context.tsx,useToday.ts,TodayBoard.tsx,DayRing.tsx,day.css}`, `tests/unit/todayScreen.test.ts`; Modify `TodayPage.tsx`; Delete `src/shared/lib/greeting.ts` e o teste dele em `shell.test.ts`.

**Interfaces — Produces:** `DayProvider({ service })`, `useDay()`, `useToday(): { state, which, setWhich, toggle(row), reload }`.

- [ ] **Step 1: testes que falham** (jsdom, no molde de `overlay.test.ts`, com serviço falso):
  - `tocar marca na hora e o anel vai de 1/3 para 2/3`.
  - `falha ao gravar desfaz a marca e avisa`.
  - `dois toques seguidos terminam desmarcado` (as escritas da mesma linha saem em ordem).
  - `Ontem mostra o dia anterior`.
  - `voltar o foco depois das 04:00 mostra o dia novo`.
  - `erro ao carregar mostra "Tentar de novo"`.
- [ ] **Step 2:** `pnpm test` → FAIL.
- [ ] **Step 3:** implementar com `.card`, `Reveal`, os tokens e `react-icons/fa6`; linhas e pílulas são `button` com `aria-pressed`.
- [ ] **Step 4:** `pnpm test` → passa.

### Task 5: Primeiro acesso e edição

**Files:** Create `presentation/{FirstAccess,EditItems}.tsx`; Modify `TodayBoard.tsx`, `todayScreen.test.ts`.

**Interfaces — Consumes:** `start`, `list`, `saveItem`, `archive`.

- [ ] **Step 1: testes que falham:**
  - `a quarta ideia não marca e explica o limite`.
  - `Começar cria as ideias marcadas e mostra a lista`.
  - `formulário sem nome mostra "Dê um nome." e não grava`.
  - `trocar um essencial avisa "Vale a partir de amanhã."`.
  - `remover oferece Desfazer`.
- [ ] **Step 2:** `pnpm test` → FAIL.
- [ ] **Step 3:** implementar. Ideias: Acordar no horário (manhã), Treinar (manhã), Caminhar (tarde), Ler 10 páginas (noite), Dormir no horário (noite). Formulário: nome, apelido (só a reduzir), período (`Segmented`), horário, essencial.
- [ ] **Step 4:** `pnpm test` → passa.

### Task 6: A reduzir e o botão +

**Files:** Create `presentation/LogUseSheet.tsx`; Modify `TodayBoard.tsx`, `Toast.tsx`, `Dock.tsx`, `shell.css`, `todayScreen.test.ts`, `overlay.test.ts`.

**Interfaces — Produces:** `useToast(): (message: string, tone?: 'error', action?: { label: string; run: () => void }) => void`. O **+** navega para `/` com `state: { registrar: true }`; a tela abre a folha e limpa o estado.

- [ ] **Step 1: testes que falham:**
  - `aviso com ação mostra o botão e chama run`.
  - `registrar em 3 toques sobe o contador; Desfazer volta`.
  - `a folha e o aviso mostram o apelido, nunca o nome`.
  - `+ sem itens a reduzir oferece cadastrar`.
- [ ] **Step 2:** `pnpm test` → FAIL.
- [ ] **Step 3:** implementar com `Overlay variant="drawer"` (voltar do celular e arrastar já funcionam).
- [ ] **Step 4:** `pnpm test` → passa.

### Task 7: Exportar e conferência final

**Files:** Modify `auth/presentation/{context.tsx,DataSection.tsx}`, `providers.tsx`, `tests/unit/account.test.ts`.

**Interfaces — Produces:** `AuthProvider` recebe `exportParts: () => Promise<Record<string, unknown>>`, ligado em `providers.tsx` a `{ habitos: await dayRepository.exportAll() }`.

- [ ] **Step 1: teste que falha:** `o arquivo exportado tem perfil e habitos`.
- [ ] **Step 2:** `pnpm test` → FAIL.
- [ ] **Step 3:** implementar; atualizar a mensagem de "Apagar os dados" se preciso.
- [ ] **Step 4:** `pnpm test`, `pnpm test:db`, `pnpm build` → tudo passa, JS inicial até 180 kB.
- [ ] **Step 5:** no navegador, 360 px e 1280 px, claro e escuro: primeiro acesso, marcar, Ontem, registrar e desfazer, editar, voltar fecha a folha, duas abas atualizam juntas.
