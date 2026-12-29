# Ozma v2, Entrega 1 (Base) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar a base do Ozma v2: identidade Névoa, casca com painéis, login com chave de acesso, primeira conta admin, conta e perfil, instalável no celular.

**Architecture:** App Vite + React que fala direto com o Supabase, com camadas por funcionalidade (`domain`, `application`, `infrastructure`, `presentation`) vigiadas por um teste de imports. A casca, os painéis e o tema são adaptados de `C:\Users\Eduardo Zamai\Documents\wishlist`; o banco guarda as regras de acesso em RLS e gatilhos.

**Tech Stack:** Node 22.22, pnpm 10.34.5, Vite 8, React 19.3, TypeScript 7, React Router 7, Motion 15, react-icons/fa6, supabase-js 2.120+, Supabase CLI 3 (Docker), Vitest 5, Vercel.

**Spec:** `C:\Users\Eduardo Zamai\Documents\ozma-v2\docs\superpowers\specs\2026-12-28-ozma-v2-design.md`

## Global Constraints

- Raiz do projeto: `C:\Users\Eduardo Zamai\Documents\ozma-v2`. Todos os caminhos abaixo partem dela. O `ozma` e o `wishlist` são só leitura.
- Português do Brasil, celular primeiro, sem rolagem horizontal em 360 px.
- JavaScript inicial de no máximo 180 kB compactado.
- Contraste AA, foco visível, teclado, leitor de tela e movimento reduzido.
- CSS puro com tokens, sem Tailwind e sem biblioteca de componentes. Fonte Outfit hospedada no app.
- Ícones Font Awesome 6 (`react-icons/fa6`).
- `domain` não importa React, Supabase nem APIs do navegador, e recebe o horário como parâmetro.
- Dados pessoais entram pela interface. Nada deles vai para código, seed, migration, teste ou log.
- `docs/private/` fica fora do git.
- Dependências novas além das deste plano só com autorização.
- Publicar (push, deploy, `db push` remoto) é passo do dono; quem executa não publica.

## Decisões deste plano, para conferir

1. O menu de baixo mostra só abas já entregues: nesta entrega, **só Hoje**. Conta abre pelo avatar.
2. Conta é uma página própria, `/conta`.
3. O login só mostra "Criar conta" enquanto não existe admin. Convidados usam `/registro`.
4. A altura é digitada em metros (aceita `1,80`, `1.80` ou `180`) e guardada em cm.
5. O tema (claro, escuro, sistema) vale por aparelho.
6. O service worker chega na entrega 2, com as notificações. Aqui o app já instala.

## Review Focus

1. Uma segunda conta criada antes da confirmação do admin e confirmada depois não pode ganhar acesso. (Tarefa 2)
2. Falha de rede ao conferir o acesso não pode deslogar nem mandar para o login. (Tarefa 5)
3. Cancelar a digital ou usar navegador sem passkey não pode mostrar erro nem travar o botão. (Tarefa 5)
4. Voltar com dois painéis empilhados fecha só o de cima; painel que recusa fechar não deixa sair da página. (Tarefa 4)
5. Altura digitada como `1,80` e data de nascimento no futuro não podem gravar lixo. (Tarefa 7)

## Arquivos

```
package.json  tsconfig.json  vite.config.ts  vitest.config.ts  index.html
vercel.json  .gitignore  .env.example  README.md  .claude/launch.json
tools/            check-bundle.ts, build-icons.ts
api/              keepalive.ts
public/           manifest.webmanifest, img/pwa/*.png
supabase/         config.jsonc, migrations/0001_base.sql
src/main.tsx
src/app/          App.tsx, providers.tsx, pages/TodayPage.tsx
src/app/shell/    AppShell.tsx, Dock.tsx, Sidebar.tsx, AvatarMenu.tsx, nav.ts, shell.css
src/shared/lib/   day.ts, coalesce.ts                       (puro)
src/shared/theme/ theme.ts, transitionTheme.ts, ThemePicker.tsx, tokens.css, base.css
src/shared/motion/ Reveal.tsx, stagger.ts
src/shared/overlay/ Overlay.tsx, Confirm.tsx, Toast.tsx, useBackClose.ts, useDialogFocus.ts, dismiss.ts, overlay.css
src/shared/ui/    RingsMark.tsx, Segmented.tsx, PasswordInput.tsx, useMedia.ts, refraction.ts
src/shared/infra/ supabase.ts
src/features/auth/domain/         messages.ts, access.ts, password.ts, profile.ts, export.ts
src/features/auth/application/    ports.ts
src/features/auth/infrastructure/ supabaseAuthGateway.ts, supabaseProfileRepository.ts
src/features/auth/presentation/   context.tsx, Guard.tsx, AuthFrame.tsx, LoginPage.tsx, RegisterPage.tsx,
                                  NewPasswordPage.tsx, AccountPage.tsx, ProfileForm.tsx, PasswordForm.tsx,
                                  PasskeySection.tsx, DataSection.tsx, auth.css
tests/            arch/, unit/, db/
```

---

### Task 1: Esqueleto do projeto e regras de arquitetura

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore`, `.env.example`, `.claude/launch.json`, `src/main.tsx`, `src/app/App.tsx`, `tools/check-bundle.ts`
- Test: `tests/arch/rules.ts`, `tests/arch/sources.ts`, `tests/arch/rules.test.ts`, `tests/unit/bundle.test.ts`

**Interfaces:**
- Produces: `checkImports(files: { path: string; code: string }[]): string[]`; `readSources(dir: string): Promise<{ path: string; code: string }[]>` (caminhos com `/`, a partir da raiz); `initialScripts(html: string): string[]`.
- Scripts: `dev`, `build` (`tsc --noEmit && vite build && node tools/check-bundle.ts`), `test` (`vitest run tests/unit tests/arch`), `test:db` (`vitest run tests/db`).

- [ ] **Step 1: `git init` e arquivos de configuração**

Base: os equivalentes do wishlist. Dependências: `react`, `react-dom`, `react-router-dom`, `motion`, `react-icons`, `@supabase/supabase-js` nas versões do wishlist, e `@fontsource-variable/outfit@^6.0.0`. De desenvolvimento: as do wishlist, sem `opentype.js`. Sem `zod`, `undici` nem `tus-js-client` por enquanto. `packageManager: pnpm@10.34.5`, `engines.node: >=22.12`, `pnpm.onlyBuiltDependencies: ["esbuild", "sharp", "supabase"]`. `tsconfig.include` leva também `tools`. `vitest.config.ts` com `include: ['tests/**/*.test.ts']` e `fileParallelism: false`. `.gitignore`: o do wishlist mais `docs/private/`.

Copiar `..\ozma\docs\private\` para `docs\private\` sem abrir nem citar o conteúdo.

Run: `pnpm install` e depois `git status --porcelain`
Expected: instalação sem erro; nada de `docs/private/` na lista.

- [ ] **Step 2: Escrever os testes que falham**

```ts
// tests/arch/rules.test.ts
import { describe, expect, it } from 'vitest'
import { checkImports } from './rules'
import { readSources } from './sources'

const bad = (path: string, code: string) => checkImports([{ path, code }]).length

describe('regras de arquitetura', () => {
  it('domain não importa pacote nem usa API do navegador ou relógio', () => {
    expect(bad('src/features/day/domain/a.ts', `import { x } from 'react'`)).toBe(1)
    expect(bad('src/features/day/domain/a.ts', `export const n = () => Date.now()`)).toBe(1)
    expect(bad('src/features/day/domain/a.ts', `export const w = () => window.innerWidth`)).toBe(1)
    expect(bad('src/features/day/domain/a.ts', `import { y } from '../../../shared/lib/day'`)).toBe(0)
  })
  it('application não importa infrastructure', () => {
    expect(bad('src/features/auth/application/a.ts', `import { g } from '../infrastructure/g'`)).toBe(1)
  })
  it('presentation não fala com o Supabase', () => {
    expect(bad('src/features/auth/presentation/A.tsx', `import { createClient } from '@supabase/supabase-js'`)).toBe(1)
    expect(bad('src/features/auth/presentation/A.tsx', `import { c } from '../../../shared/infra/supabase'`)).toBe(1)
  })
  it('uma funcionalidade não importa tela nem infraestrutura de outra', () => {
    expect(bad('src/features/body/presentation/A.tsx', `import { P } from '../../auth/presentation/P'`)).toBe(1)
    expect(bad('src/features/body/application/a.ts', `import type { Profile } from '../../auth/domain/profile'`)).toBe(0)
  })
  it('shared não conhece features; import() também conta', () => {
    expect(bad('src/shared/ui/A.tsx', `const m = () => import('../../features/auth/presentation/P')`)).toBe(1)
  })
  it('o código do projeto respeita as regras', async () => {
    expect(checkImports(await readSources('src'))).toEqual([])
  })
})
```

```ts
// tests/unit/bundle.test.ts
import { expect, it } from 'vitest'
import { initialScripts } from '../../tools/check-bundle'

it('lista o script de entrada e os pré-carregados', () => {
  const html = '<script type="module" crossorigin src="/assets/i.js"></script><link rel="modulepreload" crossorigin href="/assets/v.js">'
  expect(initialScripts(html)).toEqual(['/assets/i.js', '/assets/v.js'])
})
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `pnpm test`
Expected: FAIL, módulos `./rules` e `check-bundle` não existem.

- [ ] **Step 4: Implementar**

`checkImports`: uma frase por violação, com o caminho. Regras:

| Camada | Pode importar |
| --- | --- |
| `domain` | `domain` da própria funcionalidade e `shared/lib`; nenhum pacote; sem `window`, `document`, `localStorage`, `navigator`, `Date.now(` e `new Date()` |
| `application` | `domain` e `application` (inclusive de outra), `shared/lib`; nenhum pacote |
| `infrastructure` | o acima da própria e de outras, `shared/*`, pacotes |
| `presentation` | própria `presentation`, `domain` e `application` de qualquer uma, `shared/*` menos `shared/infra`, pacotes menos `@supabase/*` |
| `shared` | `shared`, pacotes; `shared/lib` segue as regras de `domain` |
| `app` e `main.tsx` | tudo |

`tools/check-bundle.ts`: soma o gzip (`node:zlib`) dos arquivos de `initialScripts(dist/index.html)`, imprime `JS inicial: N kB` e sai com código 1 acima de 180000 bytes. Só executa quando chamado direto. `src/app/App.tsx` é um título "Ozma".

- [ ] **Step 5: Verificar**

Run: `pnpm test` e depois `pnpm build`
Expected: testes PASS; build imprime `JS inicial: …` abaixo de 180 kB.

- [ ] **Step 6: Commit** — `git add -A && git commit -m "chore: esqueleto do projeto e regras de arquitetura"`

---

### Task 2: Banco: acesso, perfil e tempo real

**Files:**
- Create: `supabase/config.jsonc` (via `pnpm exec supabase init`), `supabase/migrations/0001_base.sql`
- Test: `tests/db/helpers.ts`, `tests/db/base.test.ts`

**Interfaces:**
- Produces: tabelas `public.admins(user_id)`, `public.allowed_emails(email)`, `public.settings(owner_id, name, birth_date, height_cm, updated_at)`; RPCs `is_member(): boolean`, `signup_open(): boolean`, `account_wipe(): void`; tópico privado `user:<uid>`.
- Helpers: `pool`, `withCleanTx(fn)` (abre transação, esvazia `auth.users`, `admins` e `allowed_emails` dentro dela e sempre desfaz), `mkUser(c, email, { confirmed = true }?): Promise<string>`, `confirmUser(c, id)`, `as(c, 'anon' | 'authenticated' | 'postgres', userId?)` (claims `role` e `sub`), `rejects(c, code, sql, params?)`.

- [ ] **Step 1: Configurar o Supabase local**

`project_id: "ozma-v2"`. Portas: api 57321, db 57322, shadow 57320, pooler 57329, studio 57323, smtp 57324, analytics 57327, inspector 57083. Em `auth`: `site_url: http://localhost:5173`, `additional_redirect_urls` com `/` e `/nova-senha` em `localhost` e `127.0.0.1`, `minimum_password_length: 8`, `email.enable_confirmations: false`, `passkey.enabled: true`, `webauthn: { rp_display_name: "Ozma", rp_id: "localhost", rp_origins: ["http://localhost:5173"] }`.

Run: `pnpm exec supabase start`
Expected: serviços de pé, API em `http://127.0.0.1:57321`.

- [ ] **Step 2: Escrever os testes que falham** (helpers adaptados de `wishlist/tests/db/helpers.ts`, porta 57322)

```ts
// tests/db/base.test.ts
import { afterAll, describe, expect, it } from 'vitest'
import { as, confirmUser, mkUser, pool, rejects, withCleanTx } from './helpers'

afterAll(() => pool.end())

const count = async (c: import('pg').PoolClient, sql: string) => (await c.query(sql)).rowCount
const member = async (c: import('pg').PoolClient) => (await c.query('select public.is_member() m')).rows[0].m
const allow = (c: import('pg').PoolClient, email: string) => c.query('insert into public.allowed_emails (email) values ($1)', [email])

describe('primeira conta', () => {
  it('a primeira confirmada vira admin; a confirmada depois não entra', () =>
    withCleanTx(async (c) => {
      const a = await mkUser(c, 'a@example.test', { confirmed: false })
      const b = await mkUser(c, 'b@example.test', { confirmed: false })
      await confirmUser(c, b)
      await confirmUser(c, a)
      expect((await c.query('select user_id from public.admins')).rows).toEqual([{ user_id: b }])
      await as(c, 'authenticated', a)
      expect(await member(c)).toBe(false)
      await rejects(c, '42501', `insert into public.settings (name) values ('x')`)
    }))

  it('com admin, só cadastra e-mail da lista, sem diferenciar maiúsculas', () =>
    withCleanTx(async (c) => {
      expect((await c.query('select public.signup_open() o')).rows[0].o).toBe(true)
      await mkUser(c, 'dono@example.test')
      expect((await c.query('select public.signup_open() o')).rows[0].o).toBe(false)
      await rejects(c, 'P0001', `insert into auth.users (id, email) values (gen_random_uuid(), 'x@example.test')`)
      await allow(c, 'convidada@example.test')
      await mkUser(c, 'Convidada@Example.test')
    }))
})

describe('acesso', () => {
  it('anon não lê nada', () =>
    withCleanTx(async (c) => {
      await as(c, 'anon')
      for (const t of ['settings', 'admins', 'allowed_emails']) await rejects(c, '42501', `select * from public.${t}`)
    }))

  it('cada conta vê e grava só o próprio perfil, e perde o acesso ao sair da lista', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await allow(c, 'convidada@example.test')
      const g = await mkUser(c, 'convidada@example.test')
      await as(c, 'authenticated', dono)
      await c.query(`insert into public.settings (name) values ('D')`)
      await as(c, 'authenticated', g)
      expect(await count(c, 'select * from public.settings')).toBe(0)
      await rejects(c, '42501', `insert into public.settings (owner_id, name) values ($1, 'x')`, [dono])
      await c.query(`insert into public.settings (name) values ('G')`)
      await as(c, 'postgres')
      await c.query('delete from public.allowed_emails')
      await as(c, 'authenticated', g)
      expect(await count(c, 'select * from public.settings')).toBe(0)
    }))

  it('altura fora de 100 a 250 cm é recusada', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await mkUser(c, 'dono@example.test'))
      await rejects(c, '23514', `insert into public.settings (height_cm) values (99)`)
    }))

  it('mudança no perfil avisa o canal privado do dono', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await as(c, 'authenticated', dono)
      await c.query(`insert into public.settings (name) values ('D')`)
      await as(c, 'postgres')
      expect(await count(c, `select * from realtime.messages where topic = 'user:${dono}' and private`)).toBe(1)
    }))

  it('account_wipe apaga só o que é de quem chama', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await allow(c, 'convidada@example.test')
      const g = await mkUser(c, 'convidada@example.test')
      for (const id of [dono, g]) {
        await as(c, 'authenticated', id)
        await c.query(`insert into public.settings (name) values ('x')`)
      }
      await c.query('select public.account_wipe()')
      await as(c, 'postgres')
      expect((await c.query('select owner_id from public.settings')).rows).toEqual([{ owner_id: dono }])
    }))
})
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `pnpm test:db`
Expected: FAIL, `relation "public.admins" does not exist`.

- [ ] **Step 4: Escrever `0001_base.sql`**

Funções de acesso (o resto é determinado pelas interfaces e pelos testes):

```sql
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create unique index admins_single on public.admins ((true));

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
      and (exists (select 1 from public.admins a where a.user_id = u.id)
        or exists (select 1 from public.allowed_emails e where e.email = lower(u.email)))
  )
$$;

create function public.claim_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger claim_admin after insert or update of email_confirmed_at on auth.users
  for each row execute function public.claim_admin();

create function public.guard_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins) then return new; end if;
  if tg_op = 'UPDATE' and exists (select 1 from public.admins a where a.user_id = new.id) then return new; end if;
  if not exists (select 1 from public.allowed_emails e where e.email = lower(coalesce(new.email, ''))) then
    raise exception 'signup_not_allowed';
  end if;
  return new;
end $$;
create trigger guard_signup before insert or update of email on auth.users
  for each row execute function public.guard_signup();
```

Demais itens:

- `allowed_emails.email` com `check (email = lower(email))`. `admins` e `allowed_emails`: RLS ligada, sem política, sem permissão para `anon` e `authenticated`.
- `settings`: `owner_id uuid primary key default auth.uid()` com `on delete cascade`; `name text not null default ''` até 60; `birth_date date` a partir de 1900-01-01; `height_cm smallint` de 100 a 250; gatilho de `updated_at`. Política única para `authenticated`: `owner_id = auth.uid() and public.is_member()` em `using` e `with check`. `revoke all` de `anon`; `grant select, insert, update, delete` a `authenticated`.
- `signup_open()`: `not exists(admins)`, liberada para `anon`. `account_wipe()`: `security invoker`, apaga `settings` de `auth.uid()`.
- `notify_owner()`: `realtime.broadcast_changes('user:' || coalesce(new.owner_id, old.owner_id), …)`, como em `wishlist/supabase/migrations/0004_broadcast.sql`; política em `realtime.messages`: `realtime.topic() = 'user:' || auth.uid()::text and public.is_member()`.
- `revoke all` de todas as funções de gatilho para `public, anon, authenticated`.

- [ ] **Step 5: Verificar**

Run: `pnpm exec supabase db reset` e depois `pnpm test:db`
Expected: 7 testes PASS.

- [ ] **Step 6: Commit** — `git commit -am "feat: banco com primeira conta admin e perfil"` (incluir arquivos novos)

---

### Task 3: Identidade Névoa e tema

**Files:**
- Create: `src/shared/theme/{tokens.css,base.css,theme.ts,transitionTheme.ts,ThemePicker.tsx}`, `src/shared/ui/{RingsMark.tsx,Segmented.tsx}`, `src/shared/motion/{Reveal.tsx,stagger.ts}`
- Test: `tests/unit/theme.test.ts`, `tests/unit/contrast.test.ts`

**Interfaces:**
- Produces: `type ThemeChoice = 'light' | 'dark' | 'system'`; `resolveTheme(saved: string | null, prefersDark: boolean): 'light' | 'dark'`; `readChoice(storage: Pick<Storage, 'getItem'> | null): ThemeChoice | null`; `setThemeChoice(choice: ThemeChoice): void`; `useThemeChoice(): ThemeChoice`; `transitionTheme(next: ThemeChoice, anchor?: { x: number; y: number }): void`; `<ThemePicker />`; `<RingsMark size={number} />`; `<Segmented label options value onChange />`; `<Reveal as? y? />`.
- Tokens: `--bg --card --ink --mu --pri --on --pas --line --edge --glass --mist-1 --mist-2 --mist-3 --mist` (85% claro, 20% escuro). Valores: tabela da seção 9 do design.

- [ ] **Step 1: Testes que falham**

```ts
// tests/unit/theme.test.ts
import { expect, it } from 'vitest'
import { readChoice, resolveTheme } from '../../src/shared/theme/theme'

it('escolha salva vale; sistema e valor estranho seguem o aparelho', () => {
  expect(resolveTheme('dark', false)).toBe('dark')
  expect(resolveTheme('system', true)).toBe('dark')
  expect(resolveTheme('system', false)).toBe('light')
  expect(resolveTheme(null, true)).toBe('dark')
  expect(resolveTheme('roxo', false)).toBe('light')
})

it('armazenamento bloqueado não quebra', () => {
  expect(readChoice({ getItem: () => { throw new Error('blocked') } })).toBeNull()
})
```

`tests/unit/contrast.test.ts`: lê `tokens.css`, separa o bloco `:root` do `:root[data-theme='dark']`, calcula a razão WCAG e exige `>= 4.5`, nos dois temas, para `ink/bg`, `mu/bg`, `on/pri`, `pri/bg` e `mu` sobre `mist-1` misturado em `bg` na proporção `--mist` (mistura em sRGB).

- [ ] **Step 2: Rodar** — `pnpm test` → FAIL, módulo `theme` não existe.

- [ ] **Step 3: Implementar**

- `theme.ts` e `transitionTheme.ts`: adaptar de `wishlist/src/theme/`, com a opção `system` e a chave `ozma-theme`. `theme-color`: `#eaf4ee` e `#08100e`.
- `base.css`: importa Outfit; corpo 15 px, título de tela 31 px peso 300; raios 28 px (cartão) e 16 px (campo); classes `.btn`, `.field`, `.card`, `.alert`, `.notice`, `.reveal` adaptadas do `base.css` do wishlist; `.glass` (nível 3: `blur(7px) saturate(180%)`, `--glass`, borda `--edge`); `.dense` (nível 4, quase opaco). Cartão não usa `backdrop-filter`.
- Névoa: `body::before` fixo com três gradientes radiais estáticos em `0% 0%`, `105% 42%` e `5% 100%` (`#a9e6c8`, `#bfe3ee`, `#dcefba`).
- `RingsMark`: três anéis concêntricos em SVG, cor `--pri`, `aria-hidden`.
- `Reveal` e `stagger`: copiar do wishlist, 70 ms por item.

- [ ] **Step 4: Verificar** — `pnpm test && pnpm build` → PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat: identidade Névoa e tema"`

---

### Task 4: Painéis e gesto de voltar

**Files:**
- Create: `src/shared/overlay/{Overlay.tsx,Confirm.tsx,Toast.tsx,useBackClose.ts,useDialogFocus.ts,dismiss.ts,overlay.css}`, `src/shared/ui/useMedia.ts`
- Test: `tests/unit/backClose.test.ts`

**Interfaces:**
- Produces: `<Overlay open onClose title subtitle? variant?="full"|"drawer"|"confirm" footer? canClose? />`; `<Confirm open title message confirmLabel danger? onConfirm onClose />`; `<ToastProvider>` e `useToast(): (message: string, tone?: 'error') => void`; `registerLayer(close: () => boolean | void): () => void`; `useBackClose(open, onClose)`; `shouldDismiss(offsetY, velocityY): boolean`; `useMedia(query)`, `PHONE`.

- [ ] **Step 1: Teste que falha**

```ts
// @vitest-environment jsdom
// tests/unit/backClose.test.ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { shouldDismiss } from '../../src/shared/overlay/dismiss'

const back = () => window.dispatchEvent(new PopStateEvent('popstate'))
const load = () => import('../../src/shared/overlay/useBackClose')

beforeEach(() => {
  vi.useFakeTimers() // o acerto do histórico é adiado: não pode vazar para o teste seguinte
  vi.resetModules()
  window.history.replaceState(null, '')
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

it('voltar fecha só o painel do topo', async () => {
  const { registerLayer } = await load()
  const a = vi.fn()
  const b = vi.fn()
  const offA = registerLayer(a)
  const offB = registerLayer(b)
  back()
  expect(b).toHaveBeenCalledTimes(1)
  expect(a).not.toHaveBeenCalled()
  offB()
  offA()
})

it('painel que recusa fechar recoloca a entrada no histórico', async () => {
  const { registerLayer } = await load()
  const push = vi.spyOn(window.history, 'pushState')
  const off = registerLayer(() => false)
  back()
  expect(push).toHaveBeenCalledTimes(2)
  off()
  push.mockRestore()
})

it('arraste fecha por distância ou velocidade, só para baixo', () => {
  expect(shouldDismiss(111, 0)).toBe(true)
  expect(shouldDismiss(20, 600)).toBe(true)
  expect(shouldDismiss(50, 100)).toBe(false)
  expect(shouldDismiss(-10, 900)).toBe(false)
})
```

- [ ] **Step 2: Rodar** — `pnpm test` → FAIL, módulos não existem.

- [ ] **Step 3: Implementar** copiando de `wishlist/src/overlay/`, `wishlist/src/hooks/{useBackClose,useDialogFocus,useMedia}.ts` e `wishlist/src/styles/overlay.css`. Ajustes: caminhos, tokens novos, painel com nível 3 de vidro e raio 28 px, e tirar a referência a `.tray` do arraste.

- [ ] **Step 4: Verificar** — `pnpm test && pnpm build` → PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat: painéis que fecham com o voltar"`

---

### Task 5: Entrada: login, registro, nova senha e guarda

**Files:**
- Create: `src/features/auth/domain/{messages.ts,access.ts,password.ts}`, `src/features/auth/application/ports.ts`, `src/features/auth/infrastructure/supabaseAuthGateway.ts`, `src/shared/infra/supabase.ts`, `src/shared/ui/PasswordInput.tsx`, `src/features/auth/presentation/{context.tsx,Guard.tsx,AuthFrame.tsx,LoginPage.tsx,RegisterPage.tsx,NewPasswordPage.tsx,auth.css}`, `src/app/providers.tsx`
- Modify: `src/app/App.tsx`, `src/main.tsx`
- Test: `tests/unit/auth.test.ts`

**Interfaces:**
- Consumes: RPCs `is_member`, `signup_open`; `Reveal`, `RingsMark`, tema.
- Produces:

```ts
export type AuthFailure = { code?: string; status?: number; name?: string; message: string }
export type Session = { userId: string; email: string }
export type Passkey = { id: string; name: string | null; createdAt: string; lastUsedAt: string | null }

export interface AuthGateway {
  session(): Promise<Session | null>
  onSessionChange(listener: (event: 'in' | 'out' | 'recovery') => void): () => void
  isMember(): Promise<boolean> // lança quando a rede falha
  signupOpen(): Promise<boolean>
  signIn(email: string, password: string): Promise<void> // métodos lançam AuthFailure
  signUp(email: string, password: string): Promise<'signed-in' | 'confirm-email'>
  sendPasswordReset(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  signOut(): Promise<void>
  passkeys: {
    signIn(): Promise<void>
    register(): Promise<void>
    list(): Promise<Passkey[]>
    rename(id: string, name: string): Promise<void>
    remove(id: string): Promise<void>
  }
}
```

- `authMessage(e: AuthFailure): string`; `passkeyMessage(e: AuthFailure): string | null`; `type Access = 'loading' | 'anon' | 'member' | 'denied' | 'offline'`; `resolveAccess(i: { hasSession: boolean; member: boolean | null; failed: boolean; previous: Access }): Access`; `normalizeEmail(s): string`; `passwordProblem(next: string, again: string, current?: string): string | null`; `<AuthProvider gateway>` e `useAuth(): { gateway: AuthGateway }`.

- [ ] **Step 1: Testes que falham**

```ts
// tests/unit/auth.test.ts
import { expect, it } from 'vitest'
import { resolveAccess } from '../../src/features/auth/domain/access'
import { authMessage, passkeyMessage } from '../../src/features/auth/domain/messages'
import { normalizeEmail, passwordProblem } from '../../src/features/auth/domain/password'

it('mensagens', () => {
  expect(authMessage({ code: 'invalid_credentials', message: '' })).toBe('E-mail ou senha incorretos.')
  expect(authMessage({ status: 429, message: '' })).toBe('Muitas tentativas. Aguarde um instante e tente de novo.')
  expect(authMessage({ message: 'Database error saving new user' })).toBe('Este e-mail não tem permissão para criar a conta.')
  expect(passkeyMessage({ name: 'NotAllowedError', message: '' })).toBeNull()
  expect(passkeyMessage({ name: 'AbortError', message: '' })).toBeNull()
  expect(passkeyMessage({ message: 'boom' })).toBe('Não foi possível usar a digital. Entre com a senha.')
})

it('falha de rede não desloga nem tira quem já entrou', () => {
  const at = (hasSession: boolean, member: boolean | null, failed: boolean, previous: 'loading' | 'member') =>
    resolveAccess({ hasSession, member, failed, previous })
  expect(at(false, null, false, 'loading')).toBe('anon')
  expect(at(true, true, false, 'loading')).toBe('member')
  expect(at(true, false, false, 'member')).toBe('denied')
  expect(at(true, null, true, 'loading')).toBe('offline')
  expect(at(true, null, true, 'member')).toBe('member')
})

it('senha e e-mail', () => {
  expect(passwordProblem('1234567', '1234567')).toBe('Use pelo menos 8 caracteres.')
  expect(passwordProblem('12345678', '12345679')).toBe('As senhas não são iguais.')
  expect(passwordProblem('12345678', '12345678', '12345678')).toBe('A nova senha precisa ser diferente da atual.')
  expect(passwordProblem('12345678', '12345678')).toBeNull()
  expect(normalizeEmail('  Eu@Exemplo.COM ')).toBe('eu@exemplo.com')
})
```

- [ ] **Step 2: Rodar** — `pnpm test` → FAIL.

- [ ] **Step 3: Implementar domínio e porta.** `authMessage` parte de `wishlist/src/lib/authErrors.ts`.

- [ ] **Step 4: Adaptador Supabase**

`shared/infra/supabase.ts`: `createClient(VITE_SUPABASE_URL || 'http://127.0.0.1:57321', VITE_SUPABASE_ANON_KEY || 'missing-anon-key', { auth: { experimental: { passkey: true } } })`. A chave local sai de `pnpm exec supabase status` e vai para `.env.local`. Passkeys: `signInWithPasskey`, `registerPasskey`, `auth.passkey.list`, `.update({ passkeyId, friendlyName })`, `.delete({ passkeyId })`. O adaptador lança o `error` devolvido. Dentro de `onAuthStateChange` não se chama o Supabase (trava a sessão); adie com `setTimeout(0)`.

- [ ] **Step 5: Telas**

Base: `wishlist/src/features/auth/`. Tudo em um cartão pequeno e centrado, com pouco texto.

- Login: marca (`RingsMark` e "Ozma"), e-mail, senha, **Entrar**, **Entrar com digital** (só existe se `window.PublicKeyCredential`), "Esqueci a senha" e, se `signupOpen()`, "Criar conta". Sem link mágico. "Esqueci a senha" responde o mesmo para qualquer e-mail.
- Registro: e-mail, senha, confirmar. Com `confirm-email`, mostra "Confira o seu e-mail para confirmar a conta."
- Nova senha: sem sessão de recuperação, mostra "Este link expirou. Peça outro na tela de entrada."
- Guard: `loading`, `anon` (vai para `/login`), `offline` (**Tentar de novo**), `denied` (sai e explica), `member` (conteúdo).
- Rotas `/login`, `/registro`, `/nova-senha` e `/` protegida; registro e nova senha com `React.lazy`. `providers.tsx` monta o gateway e os provedores.

- [ ] **Step 6: Verificar**

Run: `pnpm test && pnpm build`, depois `pnpm dev`
Expected: PASS. No navegador, em 360 px: `/registro` cria a primeira conta e entra; sair e entrar de novo funciona; um segundo e-mail mostra "Este e-mail não tem permissão para criar a conta."; com o Supabase parado, a guarda mostra "Sem conexão" em vez do login.

- [ ] **Step 7: Commit** — `git commit -m "feat: login, registro e guarda de acesso"`

---

### Task 6: Casca: vidro, menu, barra lateral e Hoje

**Files:**
- Create: `src/app/shell/{nav.ts,AppShell.tsx,Dock.tsx,Sidebar.tsx,AvatarMenu.tsx,shell.css}`, `src/shared/ui/refraction.ts`, `src/app/pages/TodayPage.tsx`
- Modify: `src/app/App.tsx`
- Test: `tests/unit/shell.test.ts`

**Interfaces:**
- Consumes: `useAuth`, `Overlay`, `transitionTheme`, `useThemeChoice`, `RingsMark`.
- Produces: `DELIVERY = 1`; `type NavItem = { to: string; label: string; icon: IconType; since: number }`; `TABS`, `MENU: NavItem[]`; `availableAt(items: NavItem[], delivery: number): NavItem[]`; `displacementAt(x, y, w, h, radius, bezel = 20): [number, number]`; `useRefraction(ref, radius = 32): void`.
- `TABS`: Hoje (1), Treino (3), Refeições (2), Jornada (2). `MENU`: Conta (1), Ajustes (2), Planos (3), Catálogo (3), Pausa (4). O botão **+** nasce na entrega 2.

- [ ] **Step 1: Testes que falham**

```ts
// tests/unit/shell.test.ts
import { expect, it } from 'vitest'
import { availableAt, MENU, TABS } from '../../src/app/shell/nav'
import { displacementAt } from '../../src/shared/ui/refraction'

const labels = (d: number) => availableAt(TABS, d).map((t) => t.label)

it('só aparece o que já foi entregue', () => {
  expect(labels(1)).toEqual(['Hoje'])
  expect(labels(2)).toEqual(['Hoje', 'Refeições', 'Jornada'])
  expect(labels(3)).toEqual(['Hoje', 'Treino', 'Refeições', 'Jornada'])
  expect(availableAt(MENU, 1).map((t) => t.label)).toEqual(['Conta'])
})

it('a lente só desloca na borda', () => {
  expect(displacementAt(150, 32, 300, 64, 32)).toEqual([128, 128])
  const [left] = displacementAt(0, 32, 300, 64, 32)
  const [right] = displacementAt(299, 32, 300, 64, 32)
  const [, top] = displacementAt(150, 0, 300, 64, 32)
  expect(left).toBeGreaterThan(230)
  expect(right).toBeLessThan(26)
  expect(top).toBeGreaterThan(230)
})
```

- [ ] **Step 2: Rodar** — `pnpm test` → FAIL.

- [ ] **Step 3: Implementar a lente** (do mockup aprovado)

```ts
export function displacementAt(x: number, y: number, w: number, h: number, radius: number, bezel = 20): [number, number] {
  const rad = Math.min(h / 2, radius)
  const px = x + 0.5 - w / 2
  const py = y + 0.5 - h / 2
  const qx = Math.abs(px) - (w / 2 - rad)
  const qy = Math.abs(py) - (h / 2 - rad)
  const inside = rad - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0)
  let nx = 0
  let ny = 0
  if (qx > 0 && qy > 0) {
    const l = Math.hypot(qx, qy)
    nx = (Math.sign(px) * qx) / l
    ny = (Math.sign(py) * qy) / l
  } else if (qx > qy) nx = Math.sign(px)
  else ny = Math.sign(py)
  const m = inside >= 0 && inside < bezel ? (1 - inside / bezel) ** 2 : 0
  return [128 - nx * m * 127, 128 - ny * m * 127]
}
```

`useRefraction`: só quando `'userAgentData' in navigator` (Chromium). A cada mudança de tamanho (`ResizeObserver`), pinta o mapa em um canvas (R e G de `displacementAt`, B 128), cria um `<filter color-interpolation-filters="sRGB">` com `feImage` do canvas e `feDisplacementMap scale="38"`, e aplica `backdrop-filter: url(#id) blur(7px) saturate(180%)`. Remove o filtro ao desmontar. Sem Chromium, fica o `.glass` do CSS.

- [ ] **Step 4: Casca**

Base: `wishlist/src/shell/`.

- Dock flutuante em pílula (64 px, `.glass`, lente), largura conforme as abas; aba ativa com fundo `--pas`.
- Topo com o avatar (iniciais), que abre um `Overlay` com o menu (`availableAt(MENU, DELIVERY)`), o tema e **Sair**.
- Desktop (a partir de 900 px): barra lateral recolhível com `Ctrl+B`; `Ctrl+Alt+T` alterna o tema fora de campos de texto; link "Ir para o conteúdo".
- Hoje: data por extenso, saudação, `RingsMark` e um cartão "Ainda não há nada para hoje." com **Completar perfil**.

- [ ] **Step 5: Verificar**

Run: `pnpm test && pnpm build`, depois `pnpm dev`
Expected: PASS. Em 360 px não há rolagem horizontal; o voltar do navegador fecha o menu sem sair da página; em 1280 px aparece a barra lateral; o texto atrás do dock não atrapalha a leitura dos rótulos.

- [ ] **Step 6: Commit** — `git commit -m "feat: casca com menu de vidro"`

---

### Task 7: Conta: perfil, senha, chaves e dados

**Files:**
- Create: `src/shared/lib/{day.ts,coalesce.ts}`, `src/features/auth/domain/{profile.ts,export.ts}`, `src/features/auth/infrastructure/supabaseProfileRepository.ts`, `src/features/auth/presentation/{AccountPage.tsx,ProfileForm.tsx,PasswordForm.tsx,PasskeySection.tsx,DataSection.tsx}`
- Modify: `src/features/auth/application/ports.ts`, `src/features/auth/presentation/context.tsx`, `src/app/providers.tsx`, `src/app/App.tsx`, `src/app/pages/TodayPage.tsx`
- Test: `tests/unit/account.test.ts`

**Interfaces:**
- Consumes: `AuthGateway`, `passwordProblem`, `passkeyMessage`, `Confirm`, `useToast`, `ThemePicker`.
- Produces: `localDay(date: Date, timeZone = 'America/Sao_Paulo'): string` (`YYYY-MM-DD`); `coalesce(fn: () => void, waitMs: number): { run(): void; cancel(): void }`; `type Profile = { name: string; birthDate: string | null; heightCm: number | null }`; `ageOn(birthDate: string, today: string): number`; `parseHeight(input: string): number | null` (cm); `validateProfile(p: Profile, today: string): string | null`; `buildExport(parts: Record<string, unknown>, exportedAt: string): string`;

```ts
export interface ProfileRepository {
  load(): Promise<Profile> // sem linha: { name: '', birthDate: null, heightCm: null }
  save(profile: Profile): Promise<void> // upsert
  wipe(): Promise<void> // rpc account_wipe
  watch(onChange: () => void): () => void
}
```

`useAuth()` passa a devolver `{ gateway, profiles }`.

- [ ] **Step 1: Testes que falham**

```ts
// tests/unit/account.test.ts
import { expect, it, vi } from 'vitest'
import { buildExport } from '../../src/features/auth/domain/export'
import { ageOn, parseHeight, validateProfile } from '../../src/features/auth/domain/profile'
import { coalesce } from '../../src/shared/lib/coalesce'
import { localDay } from '../../src/shared/lib/day'

const today = '2026-12-28'
const empty = { name: '', birthDate: null, heightCm: null }

it('idade', () => {
  expect(ageOn('1990-03-10', today)).toBe(36)
  expect(ageOn('1990-12-28', today)).toBe(36)
  expect(ageOn('1990-12-29', today)).toBe(35)
  expect(ageOn('2004-02-29', '2027-02-28')).toBe(22)
})

it('altura em metros ou centímetros', () => {
  expect(parseHeight('1,80')).toBe(180)
  expect(parseHeight('1.80')).toBe(180)
  expect(parseHeight('180')).toBe(180)
  expect(parseHeight('')).toBeNull()
  expect(parseHeight('abc')).toBeNull()
})

it('perfil inválido não grava', () => {
  expect(validateProfile({ ...empty, birthDate: '2027-01-01' }, today)).toBe('A data de nascimento está no futuro.')
  expect(validateProfile({ ...empty, birthDate: '1899-12-31' }, today)).toBe('Confira a data de nascimento.')
  expect(validateProfile({ ...empty, heightCm: 99 }, today)).toBe('A altura vai de 1,00 a 2,50 m.')
  expect(validateProfile({ ...empty, name: 'x'.repeat(61) }, today)).toBe('O nome vai até 60 caracteres.')
  expect(validateProfile(empty, today)).toBeNull()
})

it('o dia é o de São Paulo', () => {
  expect(localDay(new Date('2026-12-29T02:00:00Z'))).toBe('2026-12-28')
})

it('avisos juntos viram uma carga', () => {
  vi.useFakeTimers()
  const load = vi.fn()
  const c = coalesce(load, 120)
  c.run()
  c.run()
  vi.advanceTimersByTime(120)
  expect(load).toHaveBeenCalledTimes(1)
  c.run()
  c.cancel()
  vi.advanceTimersByTime(500)
  expect(load).toHaveBeenCalledTimes(1)
  vi.useRealTimers()
})

it('exportação', () => {
  expect(JSON.parse(buildExport({ perfil: empty }, '2026-12-28T12:00:00Z'))).toEqual({
    app: 'ozma',
    versao: 1,
    exportadoEm: '2026-12-28T12:00:00Z',
    perfil: empty,
  })
})
```

- [ ] **Step 2: Rodar** — `pnpm test` → FAIL.

- [ ] **Step 3: Implementar domínio, `shared/lib` e o repositório**

`watch`: canal privado `user:<uid>`, como em `wishlist/src/hooks/useWishlist.tsx` (`realtime.setAuth()`, evento `*`, e recarga ao assinar, ao voltar o foco e ao voltar a rede), agrupado por `coalesce(…, 120)`.

- [ ] **Step 4: Página `/conta`** (carregada com `React.lazy`), em cartões:

- **Perfil:** nome, data de nascimento (mostra a idade), altura em metros. Salvar só com `validateProfile` nulo. Se outro aparelho mudar o perfil, o formulário sem edição se atualiza; com edição, não é sobrescrito.
- **Aparência:** `ThemePicker` com Claro, Escuro e Sistema.
- **Segurança:** trocar senha em painel (confere a atual antes, como `wishlist/src/shell/PasswordForm.tsx`); chaves de acesso: adicionar, listar, renomear em painel, remover com `Confirm`. Sem suporte no navegador, explica em uma linha.
- **Seus dados:** **Exportar** baixa `ozma-dados-<dia>.json`; **Apagar os dados e sair** pede `Confirm` com `danger`, chama `wipe()` e depois `signOut()`. Se `wipe()` falhar, não sai e avisa.
- **Sair.**

A página tem estados de carregando e de erro com **Tentar de novo**. Se salvar falhar, o que foi digitado fica na tela e um aviso aparece.

`TodayPage` usa o nome do perfil na saudação.

- [ ] **Step 5: Verificar**

Run: `pnpm test && pnpm test:db && pnpm build`, depois `pnpm dev`
Expected: PASS. Duas abas abertas: salvar o nome em uma atualiza a outra em poucos segundos; o voltar fecha cada painel; exportar baixa o arquivo.

- [ ] **Step 6: Commit** — `git commit -m "feat: conta, perfil e chaves de acesso"`

---

### Task 8: PWA, segurança e publicação

**Files:**
- Create: `public/manifest.webmanifest`, `tools/build-icons.ts`, `public/img/pwa/{icon-192,icon-512,maskable-512,apple-touch-180}.png`, `api/keepalive.ts`, `api/_lib/{env.ts,supabase.ts}`, `vercel.json`, `docs/DEPLOY.md`, `README.md`
- Modify: `index.html`, `vite.config.ts`
- Test: `tests/unit/keepalive.test.ts`

**Interfaces:**
- Consumes: RPC `signup_open`.
- Produces: `handleKeepalive(authHeader: string | undefined, ctx: { secret: string | undefined; deps: { ping: () => Promise<void> } }): Promise<{ status: number; body: { ok: boolean } }>`.

- [ ] **Step 1: Teste que falha**

```ts
// tests/unit/keepalive.test.ts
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
```

- [ ] **Step 2: Rodar** — `pnpm test` → FAIL.

- [ ] **Step 3: Implementar** copiando `wishlist/api/keepalive.ts`, `_lib/env.ts` e `_lib/supabase.ts` (só o cliente anon).

- [ ] **Step 4: PWA e cabeçalhos**

- Manifest: `name` e `short_name` "Ozma", `lang` `pt-BR`, `display` `standalone`, `background_color` e `theme_color` `#eaf4ee`, ícones 192, 512 e maskable.
- `build-icons.ts` (com `sharp`): fundo `#1d7357`, três anéis `#c6eeda`; a versão maskable com os anéis dentro de 80% da área.
- `index.html`: `lang="pt-BR"`, `viewport-fit=cover`, `theme-color`, `noindex`, manifest e ícones.
- `vercel.json`: o do wishlist, com `functions` e `crons` só de `keepalive`. A CSP mantém `data:` em `img-src` (o mapa da lente é uma imagem `data:`).
- `.env.example`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CRON_SECRET`.

- [ ] **Step 5: `docs/DEPLOY.md`**

Adaptar `wishlist/docs/DEPLOY.md`, nesta ordem: projeto Supabase novo; `link` e `db push`; e-mail com confirmação ligada e senha mínima 8; URLs do site, `/` e `/nova-senha`; **Passkeys** ligadas com o domínio final como RP ID; projeto na Vercel com as variáveis; **criar a sua conta logo após o primeiro deploy** e conferir em Authentication → Users que não há conta desconhecida; como liberar outra pessoa (`insert into public.allowed_emails`). O cadastro continua ligado no painel: quem barra é o banco.

- [ ] **Step 6: Verificar**

Run: `pnpm test && pnpm test:db && pnpm build`
Expected: PASS; `JS inicial` abaixo de 180 kB; `dist/` com o manifest e os ícones.

- [ ] **Step 7: Commit** — `git commit -m "feat: instalação, cabeçalhos e publicação"`

- [ ] **Step 8: Aceite no celular (com o dono, depois que ele publicar)**

1. Criar a conta admin no celular.
2. Outro e-mail em `/registro` é recusado.
3. O gesto de voltar fecha cada painel: menu, trocar senha, renomear chave, confirmar apagar.
4. Instalar como app; alternar os três temas.
5. Cadastrar a digital, sair e entrar com ela.
6. Perfil salvo aparece em outro aparelho.
