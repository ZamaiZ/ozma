# Rotina, Jornada e Identidade: plano de implementação

> **Para o agente:** execute as tarefas em ordem, uma fase por vez. Antes de cada fase, faça a rodada de perguntas. Você pode perguntar quantas vezes precisar.

**Objetivo:** transformar o Ozma num sistema pessoal de rotina (Hoje, Pausa, Jornada) com identidade Grafite e Íris, sem quebrar o treino.

**Arquitetura:** features `routine` e `journey` com portas e casos de uso em `application`, adapters Supabase em `infrastructure`, leitura em Server Components, escrita em Server Actions, RLS por `auth.uid()`.

**Stack:** Next.js 16.4.6 (App Router), React 19, TypeScript, Zod 4, Supabase/Postgres, CSS Modules, shadcn existente, `react-icons/fa6`.

**Spec:** [2026-12-28-rotina-jornada-identidade-design.md](../specs/2026-12-28-rotina-jornada-identidade-design.md)

---

## 1. Protocolo de perguntas

**Não há limite de perguntas.** Pergunte sobre função, design, layout, ferramentas, abordagens e tecnologia sempre que a resposta mudar o que você vai construir. Perguntar é melhor do que supor.

Como perguntar:

1. **Em rodada**, no início de cada fase e quando surgir ambiguidade real.
2. Cada pergunta traz **2 a 4 opções**, a sua **recomendação** e o custo de cada caminho.
3. Marque **[bloqueia]** ou **[segue com o padrão]**.
4. Sem resposta a uma pergunta que não bloqueia, siga a recomendação e anote no registro de decisões (seção 10).
5. Antes de construir uma tela nova, mostre **2 ou 3 variações de layout em ASCII**, com a recomendada primeiro.
6. **Proponha** ferramentas, bibliotecas ou abordagens melhores, com ganho e custo. Instalar só com aprovação.
7. Se discordar da spec ou deste plano, diga e explique. Não siga em silêncio algo que parece errado.

Perguntas bloqueiam sempre que envolvem: apagar dados, mudar o banco de forma destrutiva, dependência nova, mudança de comportamento no treino ou nos alarmes.

## 2. Restrições globais

- Sem `git`, sem testes, sem `build`, sem `lint`, sem publicar.
- Única verificação: `pnpm typecheck`.
- Não aplicar migrations no banco remoto.
- Ler `node_modules/next/dist/docs/` antes de usar APIs do Next.
- Não reverter alterações não commitadas que já existem.
- Nada de `docs/private/` em código, seed, comentário ou log.
- Não registrar em log título de item, nota ou gatilho.

## 3. Foco da revisão

- Um usuário nunca lê nem altera dado de outro.
- O banco recusa um quarto essencial, mesmo sem passar pela interface.
- O dia vira às 04:00 em `America/Sao_Paulo`, igual no TypeScript e no SQL.
- Execução de treino, offline e alarmes continuam iguais.
- Nenhum texto sensível em notificação, URL ou título de aba.

## 4. Ferramentas e abordagens sugeridas

| Tema | Recomendação | Alternativa a considerar |
| --- | --- | --- |
| Dados | Acesso direto com RLS e constraints | RPCs, como em `workouts` |
| Escrita | Server Actions | Route Handlers, se um dia houver offline |
| Marcação imediata | `useOptimistic` do React 19 | Estado local |
| Formulários | `<form>` + `useActionState` + Zod | `react-hook-form` (instalado, sem uso encontrado) |
| Sheets no mobile | `components/ui/drawer` | `components/ui/sheet` |
| Desfazer | `components/ui/toast` (falta montar o `Toaster`) | Botão inline |
| Datas | Função pura com `Intl` | `date-fns` + `@date-fns/tz` (dependência nova) |
| Grade de 30 dias | CSS Grid | `recharts`, só para tendência |
| Componentes | shadcn já presente | Nenhuma biblioteca visual nova |

## 5. Fase 1: tema, shell e Hoje (até 03/01)

### Rodada de perguntas da fase 1

| # | Pergunta | Recomendação | Tipo |
| --- | --- | --- | --- |
| 1 | Tema padrão: claro, escuro ou do sistema? | Sistema | padrão |
| 2 | Densidade do Hoje: lista contínua ou cartões por bloco? | Lista contínua | padrão |
| 3 | Onboarding em 3 passos ou formulário único? | 3 passos | padrão |
| 4 | Bloco de foco em tela cheia ou barra fixa? | Barra fixa | padrão |
| 5 | Editar dias passados é permitido? Até quando? | Só ontem | bloqueia |
| 6 | Horários são só rótulo ou ordenam a lista? | Ordenam dentro do bloco | padrão |
| 7 | Itens a reduzir aparecem com nome ou apelido? | Apelido, se houver | bloqueia |
| 8 | Acesso direto com RLS ou RPCs? | RLS | padrão |

### Tarefa 1: tokens e cores

**Arquivos:** modificar `app/styles/tokens.css`, `app/layout.tsx`, `app/manifest.ts`, `components/theme/theme-provider.tsx`, `components/theme/theme-selector.module.css`, `features/auth/presentation/styles/auth-shell.module.css`, `components/brand/OzmaLogo.tsx`, `public/brand/favicon/favicon.svg`

- [ ] Aplicar os tokens da seção 5.1 da spec, claro e escuro.
- [ ] Manter `--brand-lime` e `--brand-mineral` como apelidos de `var(--primary)`. Há usos em `workouts.module.css`, `skeleton.module.css`, `not-found.module.css`, `home-screen.module.css`, auth e seletor de tema. A remoção é da fase 4.
- [ ] Procurar verdes fixos (`#c5f36b`, `#315b40`, `#f5f7f2`, `#101512` e equivalentes em `rgb`) e trocar por token.
- [ ] `themeColor` e manifest: `#F7F6F3` e `#0E0E11`.
- [ ] `pnpm typecheck`.

### Tarefa 2: shell compacto

**Arquivos:** modificar `components/layout/app-shell.tsx`, `app-shell.module.css`

- [ ] Dock de 56px: Hoje, Treinar, Pausa, Jornada, Menu. Nas fases sem rota, Pausa e Jornada ficam ocultas.
- [ ] Menu: Planos, Ajustes, Conta, Administração.
- [ ] Ícones do shell em `fa6`.
- [ ] Padding 16px mobile e 24px desktop.
- [ ] Largura de 720px só nas telas novas; admin mantém a atual.
- [ ] Alvos de toque de 44px.
- [ ] `pnpm typecheck`.

### Tarefa 3: banco

**Arquivo:** criar `supabase/migrations/20261228000000_routine_core.sql`

- [ ] Usar o SQL do anexo A.
- [ ] Entregar ao usuário com a instrução de aplicar no SQL Editor.

### Tarefa 4: domínio e portas

**Arquivos:** criar em `features/routine/`: `application/contracts.ts`, `application/day.ts`, `application/ports/routine-repository.ts`, `application/use-cases/routine-service.ts`, `validation/schema.ts`

- [ ] `day.ts` com o código do anexo B.
- [ ] Contratos e porta do anexo C.
- [ ] Casos de uso: arquivar item fecha o período essencial antes. Não há exclusão individual de item.
- [ ] Schemas Zod com os mesmos limites do SQL.
- [ ] `pnpm typecheck`.

### Tarefa 5: adapter e composição

**Arquivos:** criar `features/routine/infrastructure/supabase/routine-repository.ts`, `app/_composition/routine.ts`, `app/actions/routine.ts`

- [ ] Seguir `app/_composition/workouts.ts`: cliente de servidor, `getClaims`, erro tipado.
- [ ] Cada action valida sessão e entrada.
- [ ] Traduzir `routine_essentials_limit` para "Você já tem 3 essenciais. Troque um."
- [ ] Treino do dia: RPC `routine_trained_on`.
- [ ] `pnpm typecheck`.

### Tarefa 6: tela Hoje

**Arquivos:** modificar `app/page.tsx`, `app/_composition/authenticated-shell.tsx` (montar `Toaster`); criar em `features/routine/presentation/`: `components/{today-screen,check-row,focus-bar,reduce-chips,log-use-sheet,close-day-sheet,onboarding}.tsx` e `styles/`

- [ ] Mostrar variações de layout e esperar a escolha.
- [ ] Marcação otimista com desfazer.
- [ ] Bloco de foco guarda o horário final em `localStorage`, com `try/catch`, e pergunta o que saiu.
- [ ] Registrar uso em até 3 toques.
- [ ] Fechar o dia.
- [ ] Estados: vazio, carregando, erro, dia fechado.
- [ ] `aria-live` para mudanças; movimento reduzido.
- [ ] `pnpm typecheck`.

### Tarefa 7: itens em Ajustes

**Arquivos:** criar `app/ajustes/page.tsx`, `features/routine/presentation/components/items-settings.tsx`

- [ ] Criar, editar, ordenar, arquivar, escolher essenciais.
- [ ] Data de início do ciclo, gravada em `journey_cycles`.
- [ ] Atualizar `docs/architecture.md`.
- [ ] `pnpm typecheck`.

**Aceite manual:** o da seção 11 da spec.

## 6. Fase 2: Pausa e lembretes (até 07/01)

### Perguntas

| # | Pergunta | Recomendação | Tipo |
| --- | --- | --- | --- |
| 1 | Pausa abre com o último item escolhido? | Sim | padrão |
| 2 | Duração ajustável? | 10 min, ajustável de 5 a 20 | padrão |
| 3 | Vibração ou som ao terminar? | Vibração curta | padrão |
| 4 | Quais lembretes ligados de início? | Só o da noite | bloqueia |
| 5 | Edge Function nova ou estender a atual? | Nova | bloqueia |

### Tarefas

- [ ] **Migration** `20270103000000_routine_pause.sql`: `trigger_plans` e `reminders`, mesmas regras de RLS; RPC `routine_push_claim` só para `service_role`, com bloqueio de linha (`for update skip locked`) e `last_sent_on` para não repetir no dia.
- [ ] **Planos se/então:** `app/pausa/planos/page.tsx`, com criar, editar e ordenar.
- [ ] **Pausa:** `app/pausa/page.tsx`, quatro passos, copiar resposta com `navigator.clipboard`, cronômetro por horário final, CVV 188 no rodapé.
- [ ] **Push:** mover a inscrição genérica para `infrastructure/push/` sem mudar o comportamento do treino.
- [ ] **Edge Function** `supabase/functions/routine-push-dispatch/`, segredo próprio, texto genérico. Fora do `tsc`: revisar à mão.
- [ ] **Service Worker:** separar por `data.kind`; o caminho do treino fica idêntico.
- [ ] **Documentar** cron e segredos em `docs/routine-push-setup.md`.
- [ ] `pnpm typecheck`.

## 7. Fase 3: Jornada (até 10/01)

### Perguntas

| # | Pergunta | Recomendação | Tipo |
| --- | --- | --- | --- |
| 1 | Diagnóstico: digitar do caderno ou só a partir da revisão? | Digitar, campo a campo, sem obrigar | padrão |
| 2 | Grade: intensidade por essenciais ou binária? | Intensidade | padrão |
| 3 | Revisão atrasada bloqueia algo? | Não, só destaca | padrão |
| 4 | Exportar em JSON ou também texto legível? | Os dois | padrão |

### Tarefas

- [ ] **Migration** `20270108000000_journey.sql`: `journey_entries`, com chave estrangeira composta para `journey_cycles` e RLS.
- [ ] **Feature** `features/journey/` com métricas em funções puras (`cycleDay`, `countComebacks`).
- [ ] **Telas** `app/jornada/page.tsx` e `app/jornada/revisao/[dia]/page.tsx` (params assíncronos).
- [ ] **Diagnóstico** e revisões nos dias 15 a 90, com resumo automático.
- [ ] **Exportar** e **apagar meus dados**, com confirmação digitada.
- [ ] `pnpm typecheck`.

## 8. Fases 4 e 5

**Portão da fase 4:** pelo menos 10 dos últimos 14 dias registrados. Se não bater, não comece; ajuste o Hoje para ficar mais fácil.

Fase 4, só visual:

- [ ] Planejar tela por tela, com antes e depois em ASCII.
- [ ] `training.module.css`: unificar títulos repetidos.
- [ ] `workouts.module.css`: dividir por componente e aplicar a escala.
- [ ] Auth, admin, 404; remover `--brand-*` e, após checar referências, `features/home`.
- [ ] SVGs e PNGs da marca (perguntar a ferramenta antes).

Fase 5, opcional: Oportunidades (empresa, vaga, link, status, próxima ação, data). Perguntar antes de desenhar.

## 9. Riscos

| Risco | Resposta |
| --- | --- |
| Polir sem usar | Fase 1 pequena e portão na fase 4 |
| Quebrar alarmes do treino | Caminho do treino intocado no Service Worker |
| App local gravando no banco real | Avisar antes de cada migration |
| Dado sensível vazando | Apelido, texto genérico, sem log |
| TypeScript e SQL discordarem do dia | Uma regra só, nos anexos A e B |

## 10. Registro de decisões

| Data | Pergunta | Decisão | Motivo |
| --- | --- | --- | --- |
| 28/12 | Tema padrão | Sistema | Já é o comportamento atual |
| 28/12 | Layout do Hoje | Lista contínua | Cabe mais na tela do celular |
| 28/12 | Onboarding | 3 passos | Padrão do plano |
| 28/12 | Bloco de foco rodando | Barra fixa acima do dock | Dá para marcar outros itens |
| 28/12 | Editar dias passados | Só ontem | Cobre esquecimento sem reescrever o histórico |
| 28/12 | Horários | Ordenam dentro do bloco | Padrão do plano |
| 28/12 | Itens a reduzir | Apelido obrigatório; só o apelido aparece | Discreto por padrão |
| 28/12 | Acesso a dados | RLS direto, sem RPCs | Padrão do plano |
| 28/12 | Troca de essencial | Vale amanhã; no primeiro dia, na hora. Períodos são `[valid_from, valid_until)` | Não permite trocar à noite para "cumprir" o dia |
| 28/12 | Blocos no mesmo dia | Um registro por dia, somando minutos; resultado com contato prevalece | Mantém o SQL simples |
| 28/12 | Cronômetro | 90 min, com 25 e 50; marca a partir de 25 min | Mínimo pequeno e constante |
| 28/12 | Ontem em aberto | Botão "Completar ontem" | Resolve na própria linha |
| 28/12 | Início do ciclo | Dia do primeiro cadastro, editável | O app fica pronto depois de 28/12 |
| 28/12 | Botão [+] do Hoje | Cadastra item a reduzir | A spec não definia |
| 28/12 | Tempo de tela | Total informado no "Fechar o dia" | Um app web não lê a tela do celular |
| 28/12 | Vídeos | Fase 2b: fila própria, sem feed, depois da Pausa e antes da Jornada | Pedido novo |
| 28/12 | Limite de 3 essenciais | O trigger conta períodos sobrepostos, não só os abertos | O anexo A aceitava um 4º com data final futura |
| 28/12 | Porta do anexo C | As operações viram o serviço; o repositório expõe leituras e gravações simples | Regras ficam em `application`, não no adapter |

## Anexo A: migration da fase 1

Rodada num Postgres local (PGlite) com `auth` simulado: limite de 3 essenciais, isolamento entre contas, acesso anônimo negado e virada do dia passaram. Não foi aplicada no Supabase.

```sql
create table public.routine_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('do','reduce')),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  nickname text check (char_length(btrim(nickname)) between 1 and 24),
  block text check (block in ('morning','afternoon','night')),
  time_of_day time,
  feature text check (feature in ('focus','training')),
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  check (kind = 'do' or (block is null and time_of_day is null and feature is null)),
  check (kind = 'reduce' or block is not null)
);

create table public.routine_essentials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null,
  valid_from date not null,
  valid_until date check (valid_until >= valid_from),
  foreign key (item_id, owner_id) references public.routine_items (id, owner_id) on delete cascade
);
create unique index routine_essentials_open_item
  on public.routine_essentials (item_id) where valid_until is null;

create function public.routine_essentials_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.valid_until is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text, 0));
    if not exists (select 1 from public.routine_items i where i.id = new.item_id and i.kind = 'do') then
      raise exception 'routine_essential_kind';
    end if;
    if (select count(*) from public.routine_essentials e
        where e.owner_id = new.owner_id and e.valid_until is null and e.id <> new.id) >= 3 then
      raise exception 'routine_essentials_limit';
    end if;
  end if;
  return new;
end $$;

create trigger routine_essentials_guard
  before insert or update on public.routine_essentials
  for each row execute function public.routine_essentials_guard();

create table public.routine_checkins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null,
  local_date date not null,
  minutes integer check (minutes between 1 and 600),
  outcome_tag text check (outcome_tag in ('charge','proposal','application','portfolio','build_only','nothing')),
  created_at timestamptz not null default now(),
  unique (item_id, local_date),
  foreign key (item_id, owner_id) references public.routine_items (id, owner_id) on delete cascade
);
create index routine_checkins_owner_date on public.routine_checkins (owner_id, local_date);

create table public.urge_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid,
  local_date date not null,
  occurred_at timestamptz not null default now(),
  source text not null check (source in ('log','pause')),
  outcome text not null check (outcome in ('passed','used')),
  trigger_tag text check (trigger_tag in ('message','meetup','alone','boredom','anxiety','tired','other')),
  intensity smallint check (intensity between 1 and 5),
  note text check (char_length(note) <= 500),
  check (source = 'pause' or outcome = 'used'),
  foreign key (item_id, owner_id) references public.routine_items (id, owner_id) on delete set null (item_id)
);
create index urge_events_owner_date on public.urge_events (owner_id, local_date);

create table public.day_closures (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  local_date date not null,
  before_text text check (char_length(before_text) <= 500),
  first_tomorrow text check (char_length(first_tomorrow) <= 140),
  closed_at timestamptz not null default now(),
  primary key (owner_id, local_date)
);

create table public.journey_cycles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  started_on date not null,
  length_days integer not null default 90 check (length_days between 7 and 366),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (owner_id, started_on)
);

do $$
declare t text;
begin
  foreach t in array array['routine_items','routine_essentials','routine_checkins','urge_events','day_closures','journey_cycles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t || '_owner', t);
  end loop;
end $$;

create function public.routine_trained_on(p_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workout_execution_sessions s
    where s.owner_id = (select auth.uid())
      and s.status = 'completed'
      and ((s.ended_at - interval '4 hours') at time zone 'America/Sao_Paulo')::date = p_date
  );
$$;
revoke all on function public.routine_trained_on(date) from public, anon;
grant execute on function public.routine_trained_on(date) to authenticated;
```

## Anexo B: `features/routine/application/day.ts`

```ts
export const APP_TIME_ZONE = "America/Sao_Paulo"
export const DAY_ROLLOVER_HOUR = 4

export function toLocalDate(instant: Date, timeZone: string = APP_TIME_ZONE): string {
  const shifted = new Date(instant.getTime() - DAY_ROLLOVER_HOUR * 3_600_000)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(shifted)
}

export function cycleDay(startedOn: string, localDate: string): number {
  return Math.round((Date.parse(localDate) - Date.parse(startedOn)) / 86_400_000) + 1
}

/** Recebe os dias do ciclo em ordem, sem buracos. */
export function countComebacks(fulfilled: readonly boolean[]): number {
  return fulfilled.filter((done, i) => done && i > 0 && !fulfilled[i - 1]).length
}
```

## Anexo C: contratos e porta

```ts
export type ItemKind = "do" | "reduce"
export type DayBlock = "morning" | "afternoon" | "night"
export type ItemFeature = "focus" | "training"
export type TriggerTag =
  | "message" | "meetup" | "alone" | "boredom" | "anxiety" | "tired" | "other"
export type FocusOutcome =
  | "charge" | "proposal" | "application" | "portfolio" | "build_only" | "nothing"

export type TodayItem = {
  id: string
  title: string
  block: DayBlock
  time: string | null
  feature: ItemFeature | null
  essential: boolean
  done: boolean
}
export type ReduceItem = { id: string; label: string; usesToday: number }
export type TodayView = {
  localDate: string
  cycleDay: number | null
  items: TodayItem[]
  reduce: ReduceItem[]
  yesterdayOpen: boolean
  firstThing: string | null
  closed: boolean
}
export type ItemInput = {
  id?: string
  kind: ItemKind
  title: string
  nickname: string | null
  block: DayBlock | null
  time: string | null
  feature: ItemFeature | null
  position: number
}

export interface RoutineRepository {
  readToday(localDate: string): Promise<TodayView>
  setDone(input: { itemId: string; localDate: string; done: boolean; minutes?: number; outcome?: FocusOutcome }): Promise<void>
  logUse(input: { itemId: string; localDate: string; trigger: TriggerTag; note?: string }): Promise<{ eventId: string }>
  removeUse(eventId: string): Promise<void>
  closeDay(input: { localDate: string; beforeText?: string; firstTomorrow?: string }): Promise<void>
  saveItem(input: ItemInput): Promise<{ id: string }>
  setEssential(input: { itemId: string; essential: boolean; localDate: string }): Promise<void>
  archiveItem(input: { itemId: string; localDate: string }): Promise<void>
  startCycle(input: { startedOn: string }): Promise<void>
}
```

## Prompt inicial

```
Leia, nesta ordem:
1. docs/superpowers/plans/2026-12-28-rotina-jornada-identidade.md
2. docs/superpowers/specs/2026-12-28-rotina-jornada-identidade-design.md
3. docs/private/contexto-pessoal.md

Comece pela rodada de perguntas da Fase 1. Pergunte quantas coisas precisar
sobre função, design, layout, ferramentas, abordagem e tecnologia, sempre com
opções e sua recomendação. Proponha o que achar melhor do que está no plano.
Não escreva código antes das respostas às perguntas que bloqueiam.
Sem git, sem testes, sem build. Só pnpm typecheck.
```
