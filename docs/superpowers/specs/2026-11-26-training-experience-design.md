# Execução de treino e motion — desenho

## Intenção

Corrigir a experiência mobile de execução de treinos e revisar o uso de animações nas views da aplicação. A tela de execução deve separar o exercício atual, o registro da série e o histórico concluído, sem expor configurações de notificação ou textos promocionais.

O escopo assumido, conforme o pedido de aplicar o padrão às páginas e views, é transversal: começar pela biblioteca, execução e resumo dos treinos; depois revisar as demais views de produto, autenticação e administração sem deixar a interface administrativa lenta ou excessivamente animada.

## Estado observado

- `training.module.css` posiciona `.ambientGlow` com `right: -100px`, enquanto `.page` não limita o overflow horizontal. A página equivalente da biblioteca de treinos já usa `overflow-x: clip`.
- A biblioteca e a execução usam o mesmo `WorkoutOrbArtwork`. No mobile de `/training`, o artwork cai para 175 px, opacidade 0,55 e posição inferior; os textos “Cronômetro salvo” e “Retoma ao voltar” ocupam a mesma faixa visual.
- `components/motion/reveal.tsx` já oferece sequência de entrada, reveal de viewport, movimento reduzido e liberação imediata ao receber foco. As guidelines pedem esse sistema, não uma biblioteca paralela.
- A biblioteca e o editor de treinos já têm agrupamentos de reveal. A tela de execução anima as linhas do histórico, mas deixa cabeçalho, seleção do exercício, prescrição e registro sem uma sequência de página. O resumo anima o hero e os indicadores, mas não as linhas do registro. A home, autenticação e partes do catálogo também usam os mesmos primitivos.
- A tela `/training` antes reunia ativação, teste e diagnóstico de notificações. A decisão atual remove esses controles da interface; inscrições existentes e o comportamento de alarme durante uma execução permanecem.
- O bip em primeiro plano usa `AudioContext`; com a página suspensa, inscrições push existentes continuam sujeitas às configurações de notificação, foco e volume do dispositivo.

## Objetivos

- Remover o scroll horizontal involuntário da tela de execução mobile.
- Simplificar o hero para título, texto e artwork do halter, sem as duas legendas inferiores. Manter a linguagem orbital da biblioteca, ajustando escala, posição, contraste e ritmo para que o ícone não cruze texto nem metadados.
- Dividir a execução em abas para o que está em andamento e as séries concluídas, mantendo o encerramento sempre acessível.
- Exibir miniatura do exercício e separar os detalhes prescritos do formulário de registro.
- Usar entrada de descanso `MM:SS` via teclado, sem picker, mantendo o contrato de descanso em segundos.
- Remover configurações de notificação da tela de treino e limpar textos motivacionais da interface.
- Revisar todas as views com entradas sequenciais por blocos relevantes e scroll reveal pontual, mantendo cada tela com sua própria cadência.
- Preservar navegação, contratos, autenticação, acessibilidade, tokens de tema, foco de teclado e preferência de movimento reduzido.

## Fora do escopo

- Substituir o Web Push existente por notificações nativas ou outro provedor.
- Alterar chaves, secrets, Cron remoto ou aplicar migrations em bancos remotos.
- Prometer ou forçar som quando o sistema operacional, modo silencioso, foco ou bateria do aparelho o bloquear.
- Animar automaticamente todo elemento do DOM ou criar uma segunda infraestrutura de motion.
- Reestruturar a arquitetura de dados ou as regras de execução dos treinos.

## Restrições

- Seguir `AGENTS.md`, `.cursor/rules/interface-guidelines.mdc` e `docs/architecture.md`.
- Reusar `RevealGroup` / `RevealItem` e `components/motion/tokens.ts`; respeitar movimento reduzido e foco imediato.
- Não executar `git`, `typecheck`, `build`, `lint` ou `test`; não criar testes.
- Antes de alterar APIs Next.js, consultar a documentação local da versão instalada.
- Não ler, imprimir ou alterar valores secretos da Vercel ou do Supabase.

## Abordagens consideradas

### A. Corrigir somente o fluxo de treinos

Corrige `/training`, execução e resumo, remove a configuração de notificações da tela e completa os reveals nas telas da feature `workouts`. Tem menor alcance imediato, mas deixa sem atendimento o pedido de uniformizar todas as views.

### B. Revisão transversal, começando por treinos — recomendada

Corrige primeiro a hierarquia da execução, o registro de descanso e os stages da tela de treinos; em seguida aplica limpeza de textos motivacionais nas views identificadas usando os primitivos compartilhados. Mantém a administração mais contida e a experiência de produto mais editorial.

### C. Revelar o DOM automaticamente em toda a aplicação

Foi descartada. A varredura global não conhece hierarquia semântica, foco, conteúdo dinâmico ou diferenças entre páginas administrativas e de produto, e pode ocultar controles enquanto anima.

## Desenho recomendado

1. Conter o brilho decorativo dentro da largura da página de execução, seguindo a proteção horizontal já usada na biblioteca. Revisar os elementos que criam largura excedente em telas estreitas.
2. Remover as legendas de cronômetro/retomada e reposicionar o artwork compartilhado. Preservar o motivo visual da biblioteca, com menos competição na base do card e movimento contínuo discreto, sem animar dimensões que alterem o layout.
3. Na execução, usar as abas existentes de UI com ícones Font Awesome 6. A aba de andamento abre primeiro, mostra exercício, mídia, prescrição e formulário; a aba concluída lista todas as séries já registradas. O botão de encerramento permanece visível e abre a confirmação existente.
4. Remover o preparo de ação de tela bloqueada e os textos de configuração de push da interface. Manter o cronômetro e alarmes existentes, incluindo inscrições já salvas.
5. Revisar textos de início e autenticação para substituir slogans por rótulos e instruções diretas. Preservar a tela de resumo do treino passado.
6. Fazer o inventário de estados visuais e definir poucos stages legíveis, usando sequência na entrada e viewport reveal em listas longas. Controles continuam acessíveis por teclado; movimento reduzido remove deslocamento e stagger.

## Evidência pendente

Não há evidência pendente sobre ativação de notificações para este redesenho. A interface deixa de oferecer novas inscrições; a entrega em segundo plano continua dependendo das inscrições e permissões já existentes.

## Critérios de aceitação

- A página `/training` não permite deslocamento horizontal em larguras mobile estreitas; o brilho decorativo não aumenta a largura rolável.
- O hero não exibe as frases de cronômetro salvo e retomada; o halter fica visualmente separado do texto e sua animação é mais contida.
- A tela de treino não exibe card de configuração de push, teste de som ou preparo de botão de tela bloqueada; o descanso e os alarmes existentes continuam funcionando.
- A execução diferencia exercício atual, registro, detalhes prescritos e séries concluídas; as abas têm ícones, transições e suporte a movimento reduzido.
- O descanso é editável via teclado em `MM:SS` e persiste como segundos sem alterar APIs ou banco.
- As telas de início e autenticação não exibem textos motivacionais vazios; mensagens de validação e instruções funcionais permanecem.
- As principais views recebem stages coerentes e scroll reveal onde o conteúdo entra progressivamente; listas dinâmicas preservam chaves estáveis, controles focáveis permanecem visíveis e movimento reduzido remove deslocamento/stagger.
- Os temas claro/escuro, safe areas e navegação existentes permanecem legíveis.

## Chamadas para o implementador

- Selecionar as rotas concretas no inventário antes de fazer alterações; não adicionar animação em elementos sem ganho de hierarquia ou orientação.
- Preservar os dados e a apresentação do resumo do treino concluído.
- Registrar no resumo final quais verificações visuais/manuais foram feitas. Não executar os comandos proibidos nem testes automatizados.
