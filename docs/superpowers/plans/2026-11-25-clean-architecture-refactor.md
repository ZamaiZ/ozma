# Clean Architecture por feature — plano executado

> Implementação realizada nesta sessão. O `AGENTS.md` proíbe `git`, `test`, `build`, `lint` e `typecheck`; nenhum desses comandos foi executado e nenhum teste foi adicionado.

**Objetivo:** organizar estilos, apresentação, regras, validação e integrações de auth e catálogo sem mudar o comportamento público do produto.

**Arquitetura:** `app/` é a borda Next e composition root. Apresentação depende de contratos/casos de uso; infraestrutura implementa portas. As invariantes do catálogo continuam nas RPCs/migrations Postgres, sem uma segunda regra duplicada em TypeScript.

**Spec:** [Clean Architecture refactor](../specs/2026-11-25-clean-architecture-refactor.md). Convenções permanentes: [architecture.md](../../architecture.md).

## Restrições preservadas

- Não executar `git`, testes, build, lint ou typecheck; não adicionar testes.
- Não alterar migrations, permissões, URLs, payloads, mensagens, dependências ou credenciais.
- Manter auth/Supabase server-only e a autorização em cada endpoint/ação.
- Não criar pastas vazias nem abstrações sem consumidor ou fronteira real.

## Etapas realizadas

### 1. Spec, plano e arquitetura — concluída

- Criados spec, plano e guia de arquitetura com responsabilidades e direção de imports.
- Registrado que o catálogo usa RPC/migrations como fonte das invariantes de domínio.

### 2. CSS e tema — concluída

- `app/globals.css` reduzido de 1.569 linhas para entrypoint de imports.
- Tokens, base, scrollbars, view transitions e keyframes compartilhados separados em `app/styles/`.
- Auth, home, seletor de tema, shell e workspace do catálogo isolados em CSS Modules.
- Regras `.catalog-*` antigas removidas após busca de consumidores.
- Mantido o CSS Module da 404.

### 3. UI compartilhada e composição do shell — concluída

- `sidebar.tsx` e `mobile-back.tsx` preservam os imports públicos e reexportam provider/contexto e componentes/hooks divididos por responsabilidade.
- List controls do admin movidos e separados em cabeçalho, toolbar, estados e paginação.
- `AppShell` recebe `accountActions: ReactNode`, sem importar auth.
- Sessão, papel e composição de conta ficaram em `app/_composition/authenticated-shell.tsx`.
- Realtime é opcional na composição e habilitado pelo layout admin, não pelo shell genérico.
- Folha do shell convertida em CSS Module.

### 4. Auth vertical — concluída

- Componentes movidos para `features/auth/presentation/components/`.
- Login, registro, recuperação/redefinição, logout e UI compartilhada separados; barrel preserva os imports das páginas.
- Estado de formulário e campos ficam em `presentation/types`; códigos/inputs ficam em contratos da aplicação e textos em apresentação.
- Criada porta `AuthProvider`, serviço da aplicação e adaptador Supabase.
- Schemas ficam em `features/auth/validation/`; Server Actions continuam na borda Next e chamam a composição.

### 5. Catálogo vertical — concluída

- Workspace, componentes, management, hooks, tipos de painel, estilos e realtime agrupados em `features/catalog/presentation/`.
- Contratos de leitura/escrita e erros separados; configurações HTTP, mídia e storage centralizadas.
- Criadas portas de API browser e repositório server com composições próprias.
- `management-server.ts` separado em adapters Supabase/RPC, HTTP e storage/mídia.
- O client foi separado em request, operações HTTP e upload TUS/poster/verificação.
- O adapter realtime foi movido para `infrastructure/realtime/` e é montado só pelo layout admin.
- Route Handlers continuam com autorização e schemas; consultas/ações seguem por serviço e repositório.

### 6. Home, órfãos e fechamento — concluída

- `HomeScreen` movido para `features/home/presentation/` e recebe ações de conta por slot, sem dependência direta de auth.
- Playground de overlays movido para `components/dev/`.
- Preview CSS sem consumidor e helper de highlight não referenciado removidos.
- Clientes Supabase comuns movidos para `infrastructure/supabase/`.
- Hooks locais do catálogo movidos para a feature; `hooks/use-mobile.ts` permanece compartilhado.
- Pastas vazias da árvore de código removidas; configurações de tooling ficaram na raiz.

## Revisão estática

- Busca sobre 171 arquivos fonte encontrou 363 referências de import local, sem import quebrado.
- A análise de camadas encontrou zero imports de `infrastructure/` na apresentação.
- As 18 folhas CSS foram analisadas pelo parser do Prettier, sem erros de sintaxe; seletores `.mg-*` estão encapsulados pelo módulo do workspace ou explicitamente globais para conteúdo em portal.
- `app/globals.css` tem 10 linhas e apenas o entrypoint/imports globais.
- Não foi feita revisão visual nem execução da aplicação. Sem teste/build/lint/typecheck, o comportamento em runtime não foi validado nesta sessão.
