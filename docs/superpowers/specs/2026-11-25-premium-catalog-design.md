# Ozma — especificação de gestão premium

Estado: direção aprovada na conversa; execução solicitada em 25/11/2026. Este documento reúne o anexo inicial e as decisões posteriores. O escopo é navegação autenticada, padrão reutilizável de CRUD, catálogo administrativo, criação individual/em lote, mídia, edição, status, exclusão e auditoria.

## Restrições e base existente

- Não executar git, typecheck, build, lint ou test; não criar testes. Verificação por leitura e inspeção manual do app, quando disponível.
- Next 16.4.6, React 19, Base UI/shadcn local, TanStack Table 9.3.1, Motion 14 e Supabase. Ler as APIs locais; não copiar exemplos da versão 8 do TanStack.
- Reutilizar tokens, tipografia, marca Ozma, tema e animações existentes. `Sheet` já adapta para Drawer abaixo de 768px. Não duplicar formulário desktop/mobile.
- Catálogo atual tem apenas nomes e vínculo exercício/grupo. Migração aditiva preserva IDs e dados; novos registros e antigos começam ativos. Autorização usa `is_platform_admin()`, nunca metadata editável do usuário.
- Referências: dock em `../tavvi-app/features/admin/shell/components/admin-mobile-dock.tsx`; organização em https://github.com/ZamaiZ/zamai.os; animação e acabamento da 404 local. Referências inspiram composição, não substituem identidade Ozma.

## Decisões de produto

1. Uma home autenticada vazia, com navegação; exercícios/grupos ficam em `/admin/exercises`. `/admin` redireciona ao catálogo. Admin não é redirecionado para fora da home. Rotas admin e operações são protegidas no servidor.
2. Criação de um ou vários registros no mesmo formulário. Edição individual sempre permitida ao admin. Exclusão bloqueada se houver uso; desativação impede novos usos e preserva vínculos existentes.
3. Uma mídia opcional por exercício (imagem, GIF ou vídeo). Seleção e remoção são locais até Salvar. Categoria criada pelo combobox é persistida imediatamente e continua existindo se cancelar o exercício.
4. Grupo inativo impede novos usos dos exercícios associados sem alterar o status individual deles. Combobox de criação só oferece grupos ativos; edição pode manter o grupo inativo atual, mas não selecionar outro inativo.
5. Histórico imutável registra alterações efetivas, inclusive status, categoria e mídia, com antes/depois, usuário e instante do servidor. Salvar sem alterações não cria evento.
6. Treinos concluídos devem preservar nome, categoria e mídia da versão utilizada. Ainda não existe módulo de treinos: preparar contrato de snapshot e retenção, sem inventar telas de treino. Uma mídia só pode ser apagada quando não for corrente nem referenciada por snapshot. Auditoria isolada mantém metadados, não obriga conservar todos os arquivos antigos.

## Navegação e linguagem visual

Sidebar desktop com marca, Início e seção Administração → Exercícios, somente para admin. Rodapé com aparência e saída. Mobile com dock flutuante, acesso a Início, navegação e conta, fundo translúcido, borda e sombra discreta; respeitar safe-area e reservar espaço no conteúdo. Login, registro, recuperação e 404 mantêm seus layouts.

Página sem título/descrição visuais redundantes: breadcrumb com ícone à esquerda; à direita ações Novo grupo e Novo exercício, agrupadas quando mais de uma. Manter h1 acessível. Corpo com toolbar, Tabs superiores opcionais (ausentes neste catálogo), busca e filtro, escolha tabela/grid. Sem cartões de métricas ou demonstrações de skeleton na página de produção.

Usar superfícies com contraste, linhas finas, sombras contidas, detalhes minerais. Bordas e sombra inferior separam imagem do texto. Hierarquia de espaçamento consistente, alvos de toque de 44px, foco visível, rótulo em todo botão apenas com ícone. Nada de animação bloquear foco ou leitura.

## Busca, estado e dados

- InputGroup com ícone, botão pesquisar e depois limpar à direita; pesquisa via Enter ou botão, não a cada tecla. Limpar aplica busca vazia. Filtros aplicam imediatamente e reiniciam paginação.
- Pesquisa engloba atributos de apresentação disponíveis: nome do exercício, nome do grupo e metadados de mídia; grupos são pesquisáveis por nome. IDs e caminhos internos não são campos de busca. Matching sem distinção de caixa; ordenação alfabética estável com ID como desempate.
- Switch com ícones: ligado lista ativos, desligado inativos; legenda inequívoca. No grid, grupos inativos com filhos ativos não desaparecem da visualização de inativos: considerar disponibilidade efetiva dos exercícios.
- Estado distingue carregamento inicial, atualização, vazio real, nenhum resultado e erro. Não mostrar CTA de criar para resolver falha de servidor. Manter conteúdo carregado durante atualizações e erro local em paginação incremental.
- Fonte de dados paginada no servidor; não buscar apenas os primeiros 1000 e filtrar como se fosse o catálogo inteiro. Busca, ordenação e contagem têm o mesmo predicado.

## Tabela desktop

Tabs line Exercícios / Grupos musculares imediatamente antes da tabela. Exercícios: thumb, nome, grupo, status Badge, ações; grupos: nome, quantidade, status e ações. Colunas de dados ordenáveis, padrão nome ascendente; limpar ordenação volta ao padrão. Linhas alternadas e hover discreto. Clique na linha abre detalhes; botões internos não propagam clique.

Menu vertical e ContextMenu compartilham uma definição de ações com ícones: detalhes, editar, ativar/desativar, excluir. Exclusão indisponível explica o uso. Teclado tem alternativa por botão/menu; não tornar controles aninhados inválidos.

Rodapé à esquerda: Exibindo 1–20 de N itens e combobox 20/50/100/200. À direita anterior, números e próximo; janela adapta ao espaço do container, preserva página atual e acesso às extremidades sem duplicar números. Primeira região 3–10 páginas, últimas 3–5 quando couber; em espaços menores reduzir antes de causar overflow. Zero itens exibe 0–0 e nenhum botão de página inválida.

## Grid desktop e mobile

Grupos em raias alfabéticas; exercícios alfabéticos dentro delas. Título do grupo recolhe/expande com animação e aria-expanded. Status à direita, editar e excluir quando cabível. Grupo realmente vazio ganha composição gráfica própria e CTA para criar exercício já associado. Busca sem resultados naquele grupo não deve afirmar que ele está vazio.

Cards com mídia de ponta a ponta, título, menu vertical e Badge. Clique na imagem abre MediaViewer, no restante abre detalhes. Long press abre mesmas ações, com cancelamento ao mover/rolar e supressão do clique posterior; menu visível permanece alternativa. No desktop também há clique direito. Thumb de vídeo/GIF inicia reprodução no hover e para ao sair; reduced-motion mantém poster estático. Mídia com erro tem fallback legível.

Cada grupo carrega mais 25 ao alcançar seu fim, sem recarregar a página inteira. Somente uma requisição em voo por grupo; erro permite repetir; resultados deduplicados por ID. Grupos recolhidos não carregam automaticamente. Botão Carregar mais acessível complementa observer. Paginação de grupos também deve ser limitada quando o catálogo crescer.

## Criação, edição e detalhes

Um Sheet responsivo recebe modo criar exercício/criar grupo/detalhes/editar. Rodapé fixo no painel, conteúdo interno rolável e teclado mobile sem esconder ações. Fechar ou cancelar um formulário alterado confirma descarte; enquanto salvando, prevenir envio duplicado e fechamento acidental.

Exercício: InputGroup nome, combobox grupo com busca, FileUpload. Nome obrigatório 2–120 caracteres; grupo obrigatório válido. Grupo: nome obrigatório 2–80. Trim e primeira letra maiúscula para nomes criados pelo combobox, preservando o restante (não title case). Duplicidade de grupos ignora caixa/espaços; exercícios únicos por grupo/nome conforme regra existente. Detectar duplicatas dentro do lote e no banco; erro ligado ao item/campo. Se outra sessão criar o grupo, reaproveitar o ID retornado em vez de duplicar.

Botão + adiciona novo holder; cada holder tem resumo, Collapsible animado, remover e identificação estável. Erro em holder fechado expande e foca o campo. Categorias usam o mesmo mecanismo de lote, sem campos extras artificiais.

FileUpload permite explorador e arrastar/soltar, anima estados de arraste, arquivo, erro e remoção; mostra nome, tamanho, prévia local e progresso acessível durante o envio. Não faz upload ao selecionar. Object URLs são liberadas ao trocar/remover/fechar. Vídeo pode ter prévia nativa antes de salvar; poster definitivo só é produzido após Salvar. Fallback explica formato não reproduzível.

Detalhes: eyebrow do grupo no exercício; nome à esquerda e switch de status à direita. Tabs Detalhes e Histórico. Mídia abre viewer ampliado com controles de vídeo, Escape, foco devolvido e scroll correto. Grupo mostra seus atributos/contagem. Footer editar e excluir quando permitido. Editar troca o conteúdo com transição no mesmo painel e mantém identidade do registro. Mídia marcada para remoção permanece no servidor até salvar. Excluir abre AlertDialog nomeando o registro e só fecha detalhes após confirmação bem-sucedida.

Histórico apresenta cada alteração com ícone, campos rotulados antes/depois, nome do autor e data/hora pt-BR; paginação incremental; sem expor IDs técnicos como conteúdo principal. Nome do autor é capturado no evento para não desaparecer com mudanças no perfil.

## Persistência, upload e consistência

Novos campos: is_active, updated_at, revision em grupos/exercícios; referência de mídia no exercício. Histórico em tabela própria com RLS; mutações via RPC transacional, autor obtido de auth.uid(), revisão esperada para detectar edição concorrente. FK restringe exclusão de grupo utilizado. Tabela de snapshots de exercício terá conteúdo imutável e referência de mídia com delete restrict; criação de snapshots somente por futura operação de conclusão de treino validada no servidor.

Lote tem operationId idempotente, clientId por entrada e manifesto completo. Autorização/validação antes do upload; arquivos em bucket privado com caminhos únicos, sem overwrite. Preparar operação, enviar arquivos com concorrência máxima 2, confirmar lote em transação de banco após verificar uploads; só então atualizar UI. Arquivos acima de 6 MiB usam TUS com token assinado, blocos de 6 MiB, tentativas com espera e retomada; arquivos menores usam PUT assinado. Falha não publica parte do lote. Repetição de operationId não duplica registros nem histórico. Operações incompletas e arquivos substituídos elegíveis são limpos de forma recuperável; nunca apagar arquivo referenciado ou tratar falha de limpeza como falha de gravação já confirmada.

Parâmetros técnicos iniciais configuráveis: até 25 registros/lote; JPEG, PNG, WebP, GIF até 10 MiB; MP4/WebM até 50 MiB; 250 MiB somados/lote. Validar no cliente, servidor e política de Storage. Não confiar apenas em extensão. Arquivos não trafegam como base64 em JSON. Tokens/URLs assinadas têm escopo e validade curta. A documentação do Supabase recomenda upload retomável acima de 6 MB: https://supabase.com/docs/guides/storage/uploads/standard-uploads . Permissões de Storage seguem RLS: https://supabase.com/docs/guides/storage/security/access-control .

Broadcast existente continua sendo a fonte de invalidação. Agrupar eventos próximos e atualizar consultas afetadas sem apagar rascunhos, filtros, seleção ou itens já carregados. Nova categoria é selecionada a partir da resposta de criação; broadcast reconcilia outras sessões. Reconexão/retorno à aba invalida dados. Capabilities do servidor determinam exclusão; UI nunca é a barreira de segurança.

## Reutilização e movimento

Separar primitivas visuais (header, toolbar, DataTable, empty, status, paginação, painel, upload, viewer) dos adaptadores de catálogo (colunas, schemas, consultas e comandos). Compor por props/slots; não criar framework universal de formulários ou mega componente com dezenas de flags. Uma definição de ações abastece menu e contexto.

Reusar MotionProvider/LazyMotion strict e react-m. Reveal sequencial usa tokens existentes (450ms, 90ms, no máximo 4 slots) e viewport once. Inputs, botão adicionar e arquivos têm grupos de entrada curtos; adicionar novo item não reanima os antigos. Empty states usam composição de ícones com rotação curta e texto/CTA sequenciais; reduzido mostra estado final sem rotação. Skeletons mantêm geometria de tabela/cards e gradiente difuso existente. Collapsible anima sem salto, mantendo acessibilidade.

## Aceitação e limites

Verificar manualmente desktop/mobile, tema claro/escuro, reduced motion, teclado, nomes longos, 0/1/muitos registros, grupo vazio, erro de rede, dupla submissão, conflito de revisão, categoria criada em outra sessão, arquivo inválido, cancelamento e substituição de mídia. Confirmar ausência de acesso administrativo para usuário comum e ausência de escrita pela UI antes de Salvar (exceto categoria inline explicitamente criada).

A infraestrutura remota só será considerada operacional após aplicação das migrações/configuração e inspeção efetiva. Não declarar implantação ou verificação de banco que não tenha ocorrido. Módulo completo de treinos, suas telas e sua conclusão ficam fora desta entrega; contrato de snapshots e proteção de retenção ficam dentro.
