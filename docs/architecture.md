# Arquitetura da Ozma

## Estrutura

```text
app/
  _composition/              composição de implementações Next
  (auth)/ admin/ api/        adapters de páginas e HTTP
  actions/                   adapters de Server Actions
  styles/                    tokens e CSS realmente globais

features/
  auth/
    application/             contratos, porta e casos de uso
    infrastructure/supabase/ implementação de AuthProvider
    infrastructure/webauthn/ cerimônia WebAuthn no navegador
    presentation/            formulários, estado de tela e CSS Modules
    validation/              schemas de entrada
  catalog/
    application/             contratos, portas e serviços
    config/                  limites de mídia, HTTP e storage
    infrastructure/          adapters HTTP, realtime, Supabase e storage
    presentation/            workspace, componentes, hooks, contexto e estilos
    validation/              schemas de entrada
  home/presentation/         tela preservada e seus estilos

components/
  brand/ dev/ layout/ motion/ theme/ ui/
public/brand/                 exports estáticos e variantes da marca
docs/brand/                   guias, especificações e auditoria da marca
infrastructure/supabase/     clientes e ambiente compartilhados
hooks/                       hooks compartilhados
lib/                          utilitários compartilhados
supabase/migrations/          fonte de persistência e políticas SQL
```

Não há uma pasta `domain/` vazia nas features. Os invariantes do catálogo estão nas RPCs e migrations Postgres; duplicá-los como uma segunda implementação TypeScript criaria duas fontes de verdade. Se surgir política de negócio que precise existir fora do banco, ela ganha modelo e regra de domínio explícitos.

## Limites e dependências

```text
app adapters → composição → application ports/use cases ← infrastructure adapters
                                  ↑
                           presentation
```

- `app/` conhece as implementações necessárias para montar cada fluxo.
- `presentation/` depende de casos de uso, contratos e componentes compartilhados; não importa HTTP, Supabase ou storage.
- `application/` declara contratos, portas e orquestrações sem depender de Next, React ou SDKs externos.
- `infrastructure/` implementa as portas e traduz os protocolos externos.
- A cerimônia WebAuthn roda no navegador, mas os desafios, a verificação e a gravação da sessão passam pelo adapter Supabase no servidor; a sessão continua em cookie `HttpOnly`.
- Auth e catálogo não importam código uma da outra. A composição ocorre em `app/_composition/`.
- Cada Route Handler e Server Action valida entradas e preserva a autorização na própria borda. A proteção visual do layout não substitui autorização.
- Tipos de aplicação/HTTP e estado de apresentação ficam separados; tipos inferidos continuam ligados aos schemas que os definem.

## Módulos compartilhados

- `components/brand/` é o ponto de entrada React para os logos reutilizados pelo shell, auth, home e páginas do app; os exports estáticos ficam em `public/brand/` e a documentação em `docs/brand/`.
- `components/ui/sidebar.tsx` e `components/ui/mobile-back.tsx` preservam os pontos de entrada existentes e reexportam implementações divididas por contexto/provider e família de componentes/hooks.
- `components/layout/app-shell.tsx` é visual e recebe ações de conta por `ReactNode`; ele não conhece auth ou catálogo.
- `app/_composition/authenticated-shell.tsx` monta sessão, papel, shell e ações de conta. Realtime de catálogo é opt-in no layout admin.
- `app/_composition/catalog-client.tsx` monta a porta de API de browser e injeta o serviço no workspace.
- O adapter realtime vive em `features/catalog/infrastructure/realtime/` e só é montado pela composição do layout admin.

## CSS

- `app/globals.css` é o entrypoint e apenas importa Tailwind e a fundação global.
- `app/styles/tokens.css`, `base.css`, `scrollbars.css`, `theme-transitions.css` e `motion.css` mantêm estilos que realmente se aplicam ao app todo.
- Auth, home, seletor de tema, shell e workspace do catálogo usam CSS Modules junto à apresentação.
- Folhas de página escopam seletores internos a uma classe raiz local. Classes de integração com componentes UI ficam explícitas como `:global`.
- A ordem de imports de CSS é intencional; alterações visuais devem ser revisadas em desktop/mobile e nos temas claro/escuro quando a validação manual estiver autorizada.

## Regras de manutenção

- Não criar pastas vazias nem abstrações sem consumidor ou fronteira real.
- Manter em `hooks/` apenas comportamento que cruza features ou componentes compartilhados.
- Não renomear nem reordenar migrations já aplicadas.
- Manter configuração de tooling na raiz quando a ferramenta exigir aquele caminho.
- Para alterações em APIs do Next, consultar primeiro os guias locais em `node_modules/next/dist/docs/`.
