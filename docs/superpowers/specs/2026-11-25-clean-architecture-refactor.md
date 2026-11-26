# Ozma — organização por feature com Clean Architecture

## Objetivo

Organizar páginas, componentes, hooks, contratos, validações, configurações e estilos para que cada arquivo tenha um papel fácil de reconhecer. Aplicar Clean Architecture onde há regras e integrações de negócio, preservar o comportamento existente e evitar camadas vazias ou regras duplicadas.

## Diagnóstico inicial

- `app/globals.css` tinha 1.569 linhas com tokens, base visual, seletor de tema, auth, home e estilos legados de catálogo.
- Os formulários de auth estavam concentrados em `components/auth/auth-forms.tsx`.
- A apresentação do catálogo estava dividida entre `components/catalog`, `components/management` e `features/catalog`.
- O shell autenticado resolvia sessão, papel de admin e realtime para todas as rotas autenticadas.
- `HomeScreen` estava sem consumidor de rota, mas foi preservado como tela de feature.
- A 404 e alguns painéis do catálogo já tinham CSS Modules locais.

## Princípios adotados

- `app/` é a borda do Next.js e também o composition root: converte requests, valida entradas e monta implementações para as features.
- `presentation/` conhece contratos e casos de uso; não chama diretamente HTTP, Supabase ou storage.
- `application/` define portas, contratos e orquestração sem importar Next, React ou SDKs externos.
- `infrastructure/` implementa portas e traduz protocolos de terceiros.
- As features auth, catalog e home não importam uma à outra. Quando uma rota precisa juntar comportamentos, a composição fica em `app/_composition/`.
- Componentes compartilhados não dependem de features.
- Domínio e estado de apresentação têm tipos separados dos contratos de integração.
- Validação ocorre na borda. O layout não substitui a autorização própria dos Route Handlers, Server Actions e RPCs.
- Não duplicar invariantes já protegidos por Postgres RPCs e migrations.

### Limite de domínio do catálogo

As políticas e invariantes de persistência do catálogo estão nas RPCs e migrations Postgres. Os tipos TypeScript representam contratos de leitura/escrita da aplicação; criar uma pasta `domain/` com cópias dos mesmos dados não criaria um domínio independente. Uma regra nova que precise viver no TypeScript deve introduzir modelo de domínio e política explícitos, sem espelhar a fonte SQL.

## Mapa de diretórios

```text
app/
  _composition/                         # sessão, serviços e adapters montados por rota
  (auth)/ admin/ api/ actions/           # páginas, layouts, Route Handlers e Server Actions
  styles/                                # tokens e regras globais

features/auth/
  application/contracts.ts
  application/ports/auth-provider.ts
  application/use-cases/auth-service.ts
  infrastructure/supabase/auth-provider.ts
  presentation/components/               # formulários por fluxo e componentes compartilhados
  presentation/styles/                   # auth shell e logout
  presentation/types/                    # estado dos formulários
  validation/schema.ts

features/catalog/
  application/contracts/                 # contratos de consulta e escrita
  application/errors.ts
  application/ports/                     # API de browser e repositório server
  application/use-cases/                 # serviços de consulta/escrita
  config/                                # limites, bucket e request size
  infrastructure/http/                  # API client, request, upload e response adapters
  infrastructure/realtime/              # integração browser realtime
  infrastructure/storage/                # upload, verificação, signed media e cleanup
  infrastructure/supabase/               # admin e repositório Supabase
  presentation/components/management/    # tabela, controles, estados e paginação
  presentation/context/                  # serviço injetado na UI
  presentation/hooks/ styles/ types/
  validation/schema.ts

features/home/presentation/
components/dev/ layout/ motion/ theme/ ui/
infrastructure/supabase/                 # cliente e ambiente comuns
hooks/ lib/                               # módulos compartilhados
supabase/migrations/                     # fonte SQL preservada
```

## Direção de dependências

```text
app route → feature presentation → application port/use case ← infrastructure adapter
     └──────────── composition root monta os adapters ────────────┘
```

- `AuthProvider` é definido na aplicação de auth e implementado pelo adaptador Supabase.
- O catálogo expõe portas diferentes para as chamadas de browser e para os RPCs administrativos; a composição da rota injeta os adapters.
- Componentes de catálogo consomem `CatalogClient` via contexto; o workspace não importa o client HTTP.
- Chamadas admin Supabase e de auth no servidor continuam server-only. Realtime é um adapter browser de infraestrutura e só é montado no layout admin.
- A UI do shell recebe ações de conta por `ReactNode`; auth não entra em `components/layout`.

## Estilos

- `app/globals.css` continua importado pelo layout raiz e agora só declara imports globais.
- `app/styles/` contém tokens, base, scrollbars, transições de raiz e keyframes compartilhados.
- Auth, home, tema, shell e workspace do catálogo usam CSS Modules junto às suas responsabilidades.
- O CSS Modules da feature usa uma classe raiz local; classes internas de integração continuam explícitas via `:global`.
- As regras `.catalog-*` antigas foram removidas após a busca de consumidores; a tela admin atual usa `.mg-*` dentro do módulo do workspace.
- A 404 mantém o próprio módulo.

## Preservação funcional

- Não mudar URLs, payloads, contratos HTTP, copy, estados, sessão, anti-enumeração, autorização, uploads, retries, verificação de mídia, histórico ou eventos realtime.
- Não alterar migrations, permissões, credenciais ou dependências.
- Manter a rota de home atual; `HomeScreen` segue preservado e não ganha rota nova neste trabalho.
- O playground de overlays fica identificado em `components/dev/`; a folha preview sem consumidor foi removida.

## Validação permitida

O `AGENTS.md` proíbe `git`, `test`, `build`, `lint` e `typecheck`, além de declarar que não trabalharemos com testes. A revisão desta sessão usa leitura estática, busca de imports e análise dos seletores. Não executar nem adicionar testes ou comandos proibidos.
