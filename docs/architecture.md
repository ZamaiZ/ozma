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
  workouts/
    application/             contratos, portas, erros e orquestração de treinos
    infrastructure/http/     cliente de browser das rotas de treinos
    infrastructure/supabase/ leitura e gravação via sessão autenticada
    presentation/            biblioteca, editor contínuo, seletor e CSS Modules
      context/               porta de API injetada pela composição app
      execution-format.ts    formatação compartilhada de tempos do executor
    validation/              validação de payloads de treino
  routine/
    application/             contratos, porta, políticas puras e casos de uso
    infrastructure/supabase/ implementação do repositório de rotina
    presentation/            tela Hoje, Ajustes, sheets e CSS Modules
    validation/              schemas de entrada
  home/presentation/         tela preservada e seus estilos

components/
  brand/ dev/ layout/ motion/ theme/ ui/
public/brand/                 exports estáticos e variantes da marca
docs/brand/                   guias, especificações e auditoria da marca
infrastructure/supabase/     clientes e ambiente compartilhados
infrastructure/storage/      nomes de buckets usados por mais de uma feature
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
- A feature `workouts` é disponível a qualquer conta autenticada, sem exigir papel de administrador. A composição verifica claims; as tabelas aplicam RLS por `owner_id = auth.uid()` e a RPC `workout_save` valida e grava exercícios e séries prescritas numa transação.
- O seletor de treinos lê apenas grupos e exercícios ativos por uma RPC própria. Treinos existentes continuam exibindo exercícios desativados, mas o salvamento exige que sejam removidos ou substituídos. Mídia privada é assinada só depois que uma RPC confirma catálogo ativo ou referência no treino do próprio usuário.
- A biblioteca e o editor de treinos são uma experiência de produto mobile-first, com CSS Modules próprios e liberdade para usar hierarquia visual, transparência e motion dentro dos tokens e da navegação global. Isso não altera o padrão linear das telas administrativas.
- Tipos de aplicação/HTTP e estado de apresentação ficam separados; tipos inferidos continuam ligados aos schemas que os definem.

## Módulos compartilhados

- `components/brand/` é o ponto de entrada React para os logos reutilizados pelo shell, auth, home e páginas do app; os exports estáticos ficam em `public/brand/` e a documentação em `docs/brand/`.
- `components/ui/sidebar.tsx` e `components/ui/mobile-back.tsx` preservam os pontos de entrada existentes e reexportam implementações divididas por contexto/provider e família de componentes/hooks.
- `components/layout/app-shell.tsx` é visual e recebe ações de conta por `ReactNode`; ele não conhece auth ou catálogo. No mobile, o dock leva às telas principais e o sheet "Menu" reúne o restante e a conta.
- A feature `routine` não importa `workouts`: a função SQL `routine_trained_on` informa se houve treino no dia. As páginas `/` e `/ajustes` leem em Server Components e passam as Server Actions de `app/actions/routine.ts` às telas como props.
- O dia da rotina vira às 04:00 de `America/Sao_Paulo`, em `application/day.ts` e na função SQL. O servidor só aceita escrita para hoje e ontem.
- `components/motion/` concentra tokens, política de movimento reduzido e reveals sequenciais/de viewport. Views compõem etapas semânticas em torno de hero, painéis e listas longas; listas usam chaves estáveis e não reiniciam reveals por busca, paginação ou refetch. Foco de teclado torna o conteúdo visível imediatamente.
- `app/_composition/authenticated-shell.tsx` monta sessão, papel, shell e ações de conta. Realtime de catálogo é opt-in no layout admin.
- `app/_composition/catalog-client.tsx` monta a porta de API de browser e injeta o serviço no workspace.
- `app/_composition/workout-client.tsx` injeta a porta HTTP de treinos no contexto de apresentação; os componentes não importam diretamente o adapter de rede.
- O adapter realtime vive em `features/catalog/infrastructure/realtime/` e só é montado pela composição do layout admin.
- A biblioteca de planos e o executor compartilham a composição `WorkoutClientComposition` em `app/_composition/`. O executor usa um adapter HTTP, uma porta de API e um repositório Supabase próprios; páginas não acessam banco ou rede diretamente.
- O banco é a fonte de verdade das sessões de execução e de cada série registrada. Revisões otimizadas e uma tabela de operações idempotentes protegem atualizações simultâneas; os tópicos privados `workouts:<owner-id>` apenas invalidam dados para refetch.
- `features/workouts/infrastructure/offline/` mantém cópias locais por conta, os valores do conjunto ativo e uma fila ordenada no IndexedDB. A fila conserva comandos não sincronizados e suas chaves estáveis; o Service Worker usa o mesmo banco para ações tomadas numa notificação e só sincroniza dados da conta autenticada.
- `public/sw.js` recebe push e conclui ações autenticadas pela rota de execução. A função `supabase/functions/workout-push-dispatch/` envia avisos da fila do banco; sua chave VAPID e seu agendamento Cron ficam fora do código e seguem `docs/workout-push-setup.md`. O navegador prepara a chave pública e o Service Worker antes do gesto de ativação, mas só pede permissão e cria a inscrição após o clique. O cartão distingue falha de configuração, inscrição gravada, teste local e som; em segundo plano, volume e áudio da notificação são controlados pelo sistema operacional.

## CSS

- `app/globals.css` é o entrypoint e apenas importa Tailwind e a fundação global.
- `app/styles/tokens.css`, `base.css`, `scrollbars.css`, `theme-transitions.css` e `motion.css` mantêm estilos que realmente se aplicam ao app todo.
- Auth, home, seletor de tema, shell e workspace do catálogo usam CSS Modules junto à apresentação.
- A feature de treinos usa CSS Modules para a biblioteca, editor, seletor responsivo e prévia de mídia; temas e estados acessíveis continuam ligados aos tokens globais.
- Folhas de página escopam seletores internos a uma classe raiz local. Classes de integração com componentes UI ficam explícitas como `:global`.
- A ordem de imports de CSS é intencional; alterações visuais devem ser revisadas em desktop/mobile e nos temas claro/escuro quando a validação manual estiver autorizada.

## Regras de manutenção

- Não criar pastas vazias nem abstrações sem consumidor ou fronteira real.
- Manter em `hooks/` apenas comportamento que cruza features ou componentes compartilhados.
- Não renomear nem reordenar migrations já aplicadas.
- Manter configuração de tooling na raiz quando a ferramenta exigir aquele caminho.
- Para alterações em APIs do Next, consultar primeiro os guias locais em `node_modules/next/dist/docs/`.
