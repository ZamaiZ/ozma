# Experiência de treino, notificações e motion — desenho

## Intenção

Corrigir a experiência mobile de execução de treinos e revisar o uso de animações nas views da aplicação. A tela de treino deve caber na largura do aparelho, manter o ícone de halter como único elemento visual de destaque no hero e oferecer um caminho compreensível para ativar e diagnosticar os alarmes de descanso.

O escopo assumido, conforme o pedido de aplicar o padrão às páginas e views, é transversal: começar pela biblioteca, execução e resumo dos treinos; depois revisar as demais views de produto, autenticação e administração sem deixar a interface administrativa lenta ou excessivamente animada.

## Estado observado

- `training.module.css` posiciona `.ambientGlow` com `right: -100px`, enquanto `.page` não limita o overflow horizontal. A página equivalente da biblioteca de treinos já usa `overflow-x: clip`.
- A biblioteca e a execução usam o mesmo `WorkoutOrbArtwork`. No mobile de `/training`, o artwork cai para 175 px, opacidade 0,55 e posição inferior; os textos “Cronômetro salvo” e “Retoma ao voltar” ocupam a mesma faixa visual.
- `components/motion/reveal.tsx` já oferece sequência de entrada, reveal de viewport, movimento reduzido e liberação imediata ao receber foco. As guidelines pedem esse sistema, não uma biblioteca paralela.
- A biblioteca e o editor de treinos já têm agrupamentos de reveal. A tela de execução anima as linhas do histórico, mas deixa cabeçalho, seleção do exercício, prescrição e registro sem uma sequência de página. O resumo anima o hero e os indicadores, mas não as linhas do registro. A home, autenticação e partes do catálogo também usam os mesmos primitivos.
- Ativar alarmes hoje reúne permissão do navegador, leitura da chave pública VAPID, espera pelo Service Worker, inscrição Push e gravação autenticada no banco. A mensagem de sucesso confirma a inscrição; não confirma que o cron enviou um push nem que o sistema tocou som.
- O bip em primeiro plano usa `AudioContext`; com a página suspensa, o app depende de Web Push e das configurações de notificações, foco e volume do dispositivo.

## Objetivos

- Remover o scroll horizontal involuntário da tela de execução mobile.
- Simplificar o hero para título, texto e artwork do halter, sem as duas legendas inferiores. Manter a linguagem orbital da biblioteca, ajustando escala, posição, contraste e ritmo para que o ícone não cruze texto nem metadados.
- Tornar a ativação de alarmes diagnosticável por etapa: suporte e contexto seguro, permissão, Service Worker, chave VAPID, inscrição no navegador e persistência no servidor. Distinguir inscrição ativa de entrega de push e de som emitido pelo aparelho.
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

Corrige `/training`, execução e resumo, melhora o feedback de notificações e completa os reveals nas telas da feature `workouts`. Tem menor alcance imediato, mas deixa sem atendimento o pedido de uniformizar todas as views.

### B. Revisão transversal, começando por treinos — recomendada

Corrige primeiro overflow, hero, alarmes e stages da jornada de treinos; em seguida aplica uma revisão explícita às outras views atuais usando os primitivos compartilhados. Mantém a administração mais contida e a experiência de produto mais editorial. O escopo é maior, então cada grupo de páginas precisa ser revisado por rota e estado.

### C. Revelar o DOM automaticamente em toda a aplicação

Foi descartada. A varredura global não conhece hierarquia semântica, foco, conteúdo dinâmico ou diferenças entre páginas administrativas e de produto, e pode ocultar controles enquanto anima.

## Desenho recomendado

1. Conter o brilho decorativo dentro da largura da página de execução, seguindo a proteção horizontal já usada na biblioteca. Revisar os elementos que criam largura excedente em telas estreitas.
2. Remover as legendas de cronômetro/retomada e reposicionar o artwork compartilhado. Preservar o motivo visual da biblioteca, com menos competição na base do card e movimento contínuo discreto, sem animar dimensões que alterem o layout.
3. Mapear o push por etapa. O estado de sucesso só deve significar que o navegador tem uma inscrição salva no servidor. Erros de permissão, ausência/erro de Service Worker, chave inválida, falha no subscribe ou falha no POST precisam apontar para a etapa correta. Se houver uma ação de teste, ela deve deixar claro quando valida apenas uma notificação local e quando valida a entrega real do cron.
4. Fazer o inventário de rotas e estados visuais. Em cada view, definir poucos stages legíveis — por exemplo, cabeçalho, conteúdo principal, lista e ações — usando sequência na entrada e viewport reveal uma vez em listas longas. Controles continuam imediatamente acessíveis por teclado, e conteúdo não fica invisível com movimento reduzido ou falha de animação.
5. Preservar as diferenças entre contextos: páginas de produto podem ter entradas mais sensoriais; autenticação e administração usam movimento mais curto e discreto para manter orientação e velocidade de tarefa.

## Evidência pendente

Para identificar a falha atual de notificações ainda é necessário observar a mensagem exata após tocar em “Ativar alarmes” e saber se a página está aberta como PWA instalado ou em uma aba do navegador. Isso diferencia bloqueio de permissão, suporte/contexto, chave/subscribe, persistência da inscrição e falha posterior no Cron/Edge Function. O desenho não atribui causa ao PWA ou às chaves sem essa evidência.

## Critérios de aceitação

- A página `/training` não permite deslocamento horizontal em larguras mobile estreitas; o brilho decorativo não aumenta a largura rolável.
- O hero não exibe as frases de cronômetro salvo e retomada; o halter fica visualmente separado do texto e sua animação é mais contida.
- A interface identifica estados de permissão e inscrição e mostra erros úteis sem expor secrets. O sucesso da inscrição não é apresentado como confirmação de entrega ou som.
- As principais views recebem stages coerentes e scroll reveal onde o conteúdo entra progressivamente; listas dinâmicas preservam chaves estáveis, controles focáveis permanecem visíveis e movimento reduzido remove deslocamento/stagger.
- Os temas claro/escuro, safe areas e navegação existentes permanecem legíveis.

## Chamadas para o implementador

- Selecionar as rotas concretas no inventário antes de fazer alterações; não adicionar animação em elementos sem ganho de hierarquia ou orientação.
- Escolher a menor alteração que prove a etapa de push que falha quando a mensagem e o contexto do aparelho forem conhecidos.
- Registrar no resumo final quais verificações visuais/manuais foram feitas. Não executar os comandos proibidos nem testes automatizados.
