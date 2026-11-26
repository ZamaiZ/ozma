# Ozma — autenticação, home inicial e 404

## Estado e precedência

Esta especificação consolida a direção aprovada pelo usuário nesta conversa. O spec de UI/UX em Downloads é uma referência de produto e visual; as decisões explícitas do usuário prevalecem quando houver conflito.

## Objetivo

Substituir o playground que ocupa a rota inicial por uma experiência real de entrada da Ozma: cadastro, login, confirmação de e-mail, recuperação e redefinição de senha, home autenticada vazia e página 404. A interface deve preservar a identidade existente e corrigir o layout de autenticação em mobile.

## Escopo

- Login com e-mail e senha.
- Cadastro pessoal com nome, e-mail e senha.
- Confirmação de e-mail por link e callback PKCE.
- Solicitação de recuperação e redefinição de senha.
- Encerramento da sessão atual.
- Home protegida em `/`, sem tabelas ou dados de treino.
- 404 própria em `app/not-found.tsx`.
- Supabase local para desenvolvimento e Supabase remoto para produção na Vercel.
- Todas as chamadas Supabase ficam em código server-only: Server Actions, Server Components e Route Handler.
- Não adicionar cliente Supabase no browser, OAuth Google, tabela de perfil, tabela de treino, módulo de treino, métricas fictícias ou CTA sem destino.

## Rotas

| Rota | Acesso | Comportamento |
|---|---|---|
| `/` | autenticado | Home pessoal vazia; sem dados de atividade. Sem sessão, redireciona para `/login`. |
| `/login` | público | E-mail e senha; erro genérico; link de recuperação e cadastro; sem Google. |
| `/register` | público | Nome, e-mail e senha; confirmação por e-mail quando exigida; sem tabela `profiles`. |
| `/forgot-password` | público | Envia solicitação com resposta genérica, sem revelar se o e-mail existe. |
| `/reset-password` | sessão de recuperação | Atualiza senha após callback de recuperação válido. |
| `/auth/callback` | callback | Troca o código PKCE pela sessão e redireciona apenas para destinos locais permitidos. |
| não encontrada | pública | 404 Ozma com CTA de retorno ao início/login. |

## Arquitetura e sessão

- Usar `@supabase/ssr` e `@supabase/supabase-js` no servidor, com um cliente criado por requisição e variáveis de ambiente sem prefixo `NEXT_PUBLIC_`.
- Usar somente a chave publicável do Supabase para o fluxo de usuário. Não adicionar chave secreta/service-role ao caminho de autenticação.
- Guardar a sessão em cookie host-only com `HttpOnly`, `SameSite=Lax`, `Path=/` e `Secure` em produção. Não implementar armazenamento próprio de senha ou token.
- `proxy.ts` atualiza sessão expirada e propagada pelo cookie; ele não é a única barreira de autorização.
- Páginas e mutações validam a identidade no servidor com `auth.getClaims()`. A home consulta somente os metadados necessários via Auth; nenhum dado pessoal é carregado sem sessão.
- Server Actions validam `FormData` no servidor com Zod, retornam estados serializáveis mínimos e nunca confiam em `user_id` enviado pelo cliente.
- E-mail e senha são geridos pelo Supabase Auth. O nome é salvo em `user_metadata`; isso não concede privilégios.
- Nenhuma tabela pública é criada nesta fase. Quando surgirem dados de produto, cada linha pessoal deverá ter `user_id` vinculado a `auth.users.id`; as políticas RLS devem exigir `auth.uid() = user_id` para leitura, alteração e exclusão, e `WITH CHECK` para inserção/alteração.
- Banco compartilhado por ambiente; usuários compartilham o projeto Supabase, mas as futuras linhas pessoais ficam isoladas por RLS. Não provisionar um projeto por conta.

## Ambientes

- `supabase/config.toml` configura o ambiente local com `project_id = "ozma"` e portas distintas do TAVVI (API `45421`, database `45422`, shadow `45420`, Studio `45423`, e-mail local `45424`).
- Confirmação de e-mail local habilitada; e-mails de desenvolvimento ficam no capturador local do Supabase.
- `.env.example` documenta `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SITE_URL`, sem valores secretos.
- A produção usa variáveis server-only na Vercel e URL de callback allow-listed no Supabase remoto. Nenhuma alteração remota ou publicação é parte da implementação desta sessão.
- Deploy Preview nunca aponta para o projeto de produção. Preview com auth real exige Supabase staging; sem staging, deve ser tratado como visual e não receber credenciais de produção.

## Interface e interação

- Usar lockup/brandmark vetorial oficial, sem deformar, sombrear ou animar o logo.
- Manter tokens claro/escuro existentes do Vital. Manrope, aprovada no preview e no spec, será a tipografia de UI e títulos; Geist Mono permanece apenas em metadados pontuais.
- Desktop: composição em duas colunas, com painel de marca e arte abstrata de um lado e formulário do outro.
- Mobile: fluxo em coluna, logo e controle de tema compactos, formulário como conteúdo principal, rolagem natural com teclado aberto e sem arte sobre campos/botões.
- Inputs, labels, erros e botões usam componentes shadcn existentes; sem placeholders como único rótulo. Alvos de toque têm pelo menos 44 px; inputs usam corpo de 16 px em mobile.
- O controle global de tema é um switch shadcn acessível, com Sol/Lua e estado claro/escuro. O indicador desliza com uma transição longa e suave; a troca de tema usa View Transitions com reveal circular iniciado no switch e expandido até os cantos.
- Mensagens de erro não distinguem conta existente de inexistente quando isso puder enumerar usuários. Preservar e-mail/nome em falha; nunca persistir senha após resposta.
- Usar a infraestrutura de `MotionProvider`, `RevealGroup` e `RevealItem` para entradas sequenciais/reveal. Movimentos infinitos ficam restritos aos anéis abstratos; o brandmark fica estático. Os dígitos 404 têm entrada própria, sem contagem falsa. `prefers-reduced-motion` remove movimento não essencial.
- O reveal de tema dura aproximadamente 800 ms e o indicador 480 ms, com curva contínua e borda levemente suavizada. Se o navegador não oferecer View Transitions, a troca continua funcional sem o reveal; com movimento reduzido, a troca é imediata.
- Home sem histórico informa que o espaço está pronto, mas não apresenta botões de treino ainda inexistentes.

## Acessibilidade e segurança

- Manter contraste e foco visível nos dois temas; erros associados aos campos e anunciados por leitores de tela.
- O switch anuncia estado on/off, pode ser operado por teclado e mantém foco visível.
- Inputs incluem `autocomplete`, tipos semânticos e suporte a colar/gerenciadores de senha.
- Ações são tratadas como endpoints públicos: autenticar quando necessário, validar toda entrada, restringir redirecionamentos e retornar apenas dados usados pela UI.
- Nunca confiar em cookie sem validação de claims; nunca usar `getSession()` como autorização.
- Respostas dependentes de sessão não podem ser compartilhadas em cache entre usuários.
- Movimentos decorativos respeitam preferência de movimento reduzido.

## Fora de escopo

- Tabelas `profiles`, treino, preferências ou qualquer tabela de domínio.
- CRUD ou registro de treino, agenda, métricas, onboarding de saúde ou dados de saúde.
- Google, outros provedores OAuth, MFA, convites, multi-tenancy ou papel administrativo.
- Criar/alterar projeto Supabase remoto, cadastrar segredos na Vercel ou publicar deploy.
- Criar ou executar testes, build, lint, typecheck ou comandos Git; restrições explícitas do repositório.

## Critérios de conclusão

- Rotas e fluxos definidos acima implementados, com mensagens reais de loading/erro/sucesso.
- Nenhum acesso Supabase do browser, chave secreta, tabela de domínio ou dado fictício.
- Sessão verificada server-side; callback sem open redirect; sessão atual pode ser encerrada.
- 404 e telas de autenticação responsivas e adaptadas à preferência de movimento reduzido.
- Documentação de variáveis e ambiente local entregue sem credenciais.
- Revisão por leitura dos diffs e arquivos alterados. Não executar validações proibidas pelo usuário.
