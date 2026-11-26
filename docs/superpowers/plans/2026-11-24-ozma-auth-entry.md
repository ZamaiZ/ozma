# Ozma Auth, Home e 404 — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` para executar este plano tarefa por tarefa. A execução foi solicitada nesta sessão.

**Goal:** Entregar login, cadastro, recuperação de senha, home autenticada vazia e 404 da Ozma sobre Supabase Auth server-side, com isolamento RLS como contrato para dados futuros.

**Architecture:** Next.js 16 App Router com `@supabase/ssr`, cookies seguros e Proxy para renovação. Server Actions/Route Handler chamam Supabase com sessão individual; sem cliente no browser, chave secreta ou tabelas de domínio. A home só lê os metadados de Auth do usuário autenticado.

**Tech Stack:** Next 16.4.6, React 19, TypeScript, `@supabase/ssr`, `@supabase/supabase-js`, Zod existente, componentes shadcn/Base UI, Motion existente, Supabase CLI local, Vercel.

**Spec:** [`docs/superpowers/specs/2026-11-24-ozma-auth-entry.md`](../specs/2026-11-24-ozma-auth-entry.md)

## Global Constraints

- Não executar `git`, `typecheck`, `build`, `lint` ou `test`; não criar testes.
- Não criar tabelas públicas/migrações de perfil ou treino nesta etapa.
- Não expor cliente Supabase, URL/chave via `NEXT_PUBLIC_*`, token ou segredo no código cliente; sem chave secreta/service-role.
- Aplicar `HttpOnly`, `Secure` em produção, `SameSite=Lax` ao cookie de sessão; validar claims no servidor.
- Usar o Supabase local em portas 45420–45425 e deixar URLs/credenciais de produção fora do repositório.
- Não publicar nem alterar painel remoto Supabase/Vercel nesta sessão.
- Usar componentes, tokens, marca e motion já existentes; corrigir mobile sem altura fixa/overlap.
- Nenhuma CTA sem fluxo real; home sem dados ou números fictícios.

## Review Focus

Os casos abaixo são riscos a revisar no código, sem adicionar ou executar testes devido à instrução explícita do repositório:

- Cookie ausente, expirado ou forjado: página protegida não aceita sessão sem `getClaims()` válido.
- Falha de ambiente/serviço do Supabase: formulário mostra erro compreensível e a rota protegida falha fechada.
- `next`/callback manipulados: redirecionamentos externos ou com escape de caminho são recusados.
- Login, signup e reset: mensagens não permitem enumeração de contas; senha não volta no estado serializado.
- Home nova: só mostra identidade real, sem atividade, tabela ou CTA inventado.
- Viewport estreito, teclado mobile, tema escuro e movimento reduzido: conteúdo não some, sobrepõe ou depende de cor/movimento.

---

### Task 1: Configuração e cliente Supabase por requisição

**Files:**
- Create: `supabase/config.toml`
- Create: `.env.example`
- Modify: `package.json`, `pnpm-lock.yaml`
- Create: `lib/supabase/config.ts`
- Create: `lib/supabase/server.ts`
- Create: `lib/supabase/proxy.ts`
- Create: `proxy.ts`

**Interface:**
- `getSupabaseEnvironment(): { url: string; publishableKey: string; siteUrl: string }`
- `createSupabaseServerClient(): Promise<SupabaseClient>` request-scoped, com cookies Next e `server-only`.
- Proxy só renova sessão quando existir o cookie Ozma; não faz autorização de página.

- [x] Adicionar dependências oficiais `@supabase/ssr` e `@supabase/supabase-js` alinhadas ao TAVVI.
- [x] Criar configuração local com `project_id = "ozma"`, portas próprias, Auth e confirmação de e-mail local.
- [x] Documentar as três variáveis server-only em `.env.example`, sem valores reais.
- [x] Implementar leitura/validação do ambiente e cliente SSR por requisição.
- [x] Configurar cookie host-only `ozma-auth-token`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` em produção.
- [x] Implementar `proxy.ts` Next 16 para renovar cookie via `getClaims()` e propagar cookies/cache headers da resposta.

### Task 2: Ações e estados de autenticação

**Files:**
- Create: `features/auth/schema.ts`
- Create: `features/auth/state.ts`
- Create: `features/auth/server.ts`
- Create: `app/actions/auth.ts`
- Create: `app/auth/callback/route.ts`

**Interfaces:**
- Schemas Zod para login, signup, pedido de recuperação e nova senha.
- `loginAction`, `registerAction`, `resendConfirmationAction`, `requestPasswordResetAction`, `updatePasswordAction` com `useActionState`.
- `logoutAction` encerra apenas a sessão atual e redireciona para `/login`.

- [x] Fazer parsing estrito de `FormData` e retornar erros por campo sem expor exceções do provider.
- [x] Implementar signup com `display_name` em user metadata, fluxo de confirmação e resposta genérica contra enumeração.
- [x] Implementar password login com resposta genérica para credenciais inválidas e rate limit específico.
- [x] Implementar resend confirmation e reset de senha com resposta genérica para e-mails inexistentes.
- [x] Implementar callback PKCE e permitir somente redirects locais `/` e `/reset-password`.
- [x] Implementar troca de senha após validar a sessão e logout local.

### Task 3: Layout, formulários e responsividade de auth

**Files:**
- Create: `components/auth/auth-shell.tsx`
- Create: `components/auth/auth-forms.tsx`
- Create: `components/auth/password-input.tsx`
- Create: `app/(auth)/login/page.tsx`
- Create: `app/(auth)/register/page.tsx`
- Create: `app/(auth)/forgot-password/page.tsx`
- Create: `app/(auth)/reset-password/page.tsx`
- Modify: `app/layout.tsx`, `app/globals.css`
- Modify: `components/theme-selector.tsx`, `components/ui/switch.tsx`, `components/theme-provider.tsx`
- Create: `components/theme-transition.ts`

- [x] Montar split editorial em desktop e coluna fluida em mobile, usando `OzmaLogo`, `ThemeSelector` e tokens Vital.
- [x] Aplicar Manrope aos novos fluxos e manter Geist Mono para metadados pequenos; não distorcer ou animar a marca.
- [x] Implementar formulários com `Field`, `Input`, `Button`, `Alert`, `Spinner` existentes e labels persistentes.
- [x] Garantir input de 16 px e hit area de 44 px ou maior, preservação de valores não sensíveis e scroll com teclado aberto.
- [x] Exibir cadastro enviado/confirmação e reset solicitado com mensagens sem enumeração de contas.
- [x] Não incluir botão Google, termos sem rota real ou formulário de coleta adicional.
- [x] Trocar o seletor antigo por switch shadcn Sol/Lua e reveal circular iniciado no controle, com fallback e respeito a movimento reduzido.

### Task 4: Home autenticada e saída

**Files:**
- Create: `components/home/home-screen.tsx`
- Modify: `app/page.tsx`
- Reuse: `app/actions/auth.ts`

- [x] Validar claims na página e redirecionar sem sessão para `/login`.
- [x] Ler o nome do usuário server-side; renderizar home vazia e personalizada sem tabela de domínio.
- [x] Mostrar apenas a ação real de sair; não adicionar CTA de treino ainda inexistente.

### Task 5: 404, movimento e metadados

**Files:**
- Create: `app/not-found.tsx`
- Modify: `app/globals.css`, `app/layout.tsx`, `app/manifest.ts` se necessário.

- [x] Criar 404 com composição aprovada, marca estática e link funcional de retorno.
- [x] Dar aos dígitos “404” uma entrada própria e permitir movimento infinito sutil somente nos anéis abstratos.
- [x] Usar `RevealGroup`/`RevealItem` nos reveals e desligar movimento decorativo com `prefers-reduced-motion`.
- [x] Revisar tema claro/escuro, metadados e links sem adicionar rotas falsas.

### Task 6: Revisão final e documentação

**Files:**
- Review: todos os arquivos criados/modificados nas tarefas anteriores.
- Create: `docs/superpowers/sdd/2026-11-24-ozma-auth-entry/progress.md`

- [x] Revisar os casos no Review Focus por leitura do fluxo e dos limites de acesso.
- [x] Confirmar que não existe chamada Supabase em componente cliente e que nenhuma tabela de domínio foi criada.
- [x] Registrar itens externos necessários para produção: URL allowlist/callback, SMTP e variáveis Vercel Production; Preview não pode usar produção.
- [x] Registrar que comandos de validação e testes não foram executados por instrução explícita do repositório.
