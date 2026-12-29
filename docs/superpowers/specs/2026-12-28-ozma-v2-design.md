# Ozma v2: documento de design

Data: 28/12/2026 · Status: para aprovação

Referências de código:

- `../wishlist`: casca do app (voltar do celular, painéis, tema, entradas animadas, realtime, PWA).
- `../ozma` (v1): lógica das funcionalidades. Não é alterado por este projeto.
- [`../mockups/nevoa.html`](../mockups/nevoa.html): identidade aprovada (direção **C · Névoa**). O arquivo também contém as direções A e B, que foram descartadas.
- [`../mockups/cardapio-corpo.html`](../mockups/cardapio-corpo.html): telas de refeições, montagem do prato e medidas do corpo.
- `Cardapio de base.pdf` (na pasta Downloads): cardápio que o app segue. A pasta `mockups/` fica fora do git.

## 1. Intenção

Recriar o Ozma como app pessoal de rotina e treino, leve, fluido e calmo. O v1 ficou pesado, maximalista e com informação demais. O v2 mantém a lógica das funcionalidades, ganha identidade própria e soma refeições, água, sono, medidas do corpo, marcos e anéis.

Cada área responde a uma pergunta:

| Área | Pergunta |
| --- | --- |
| Hoje | O que faço hoje? |
| Treino | Como treino? |
| Refeições | O que comi e bebi? |
| Jornada | Estou indo para onde, e como está meu corpo? |
| Pausa | Bateu vontade, e agora? |

**Sucesso é uso:** registro em pelo menos 5 de cada 7 dias; marcar um item ou uma garrafa em 1 toque; registrar uma refeição planejada em 1 toque; registrar um uso em até 3 toques; fechar o dia em menos de 1 minuto.

## 2. Objetivos

- Todas as funções do v1: contas, chaves de acesso, administração do catálogo, planos, execução, cálculos, alarmes e rotina.
- As funções desenhadas e não construídas no v1: Pausa, planos "se, então", Jornada, revisões, lembretes e fila de vídeos.
- Novas: sugeridos, sono, cardápio ilustrado com macros, água, medidas e bioimpedância, marcos, anéis e exercício medido por tempo.
- Interface simples: uma ação principal por tela e pouca informação à vista.
- Arquitetura em camadas, com as regras em TypeScript puro e testável.

## 3. Fora do escopo

Social e compartilhamento; ranking, XP e níveis; chat com IA; módulo financeiro; app nativo; GPS e rastreamento de corrida; integração com relógio; leitor de código de barras; substituir o despertador do celular; migrar dados do v1.

Para depois: editar o cardápio (alimentos e opções próprios), importar a tabela TACO, ler o laudo da bioimpedância automaticamente e conectar com a balança.

## 4. O que seria fracasso

- Cara de painel genérico ou muita informação na mesma tela.
- Animação que atrasa o toque, ou rolagem engasgada no celular.
- Vermelho ou bronca para um deslize; confete.
- Nome de item sensível em notificação, URL ou título da aba.
- Painel aberto que não fecha pelo gesto de voltar, ou voltar que sai da página com painel aberto.

## 5. Restrições

- Português do Brasil, celular primeiro, sem rolagem horizontal em 360 px.
- Alvo principal: Chrome no Android (inferido de capturas de tela antigas). Em outros navegadores, o vidro perde a refração e mantém o desfoque.
- Notificação web não é despertador: o som e o horário de entrega dependem do sistema.
- Planos gratuitos do Supabase e da Vercel. Um cron diário impede a pausa do Supabase.
- Projeto Supabase novo e banco vazio. As contas e os projetos remotos são criados pelo dono.
- Peso: JavaScript inicial de no máximo 180 kB compactado (o wishlist usa cerca de 118 kB). Catálogo, execução, refeições e Jornada carregam sob demanda.
- Acessibilidade: contraste AA, foco visível, teclado, leitor de tela e movimento reduzido.

## 6. Abordagens consideradas

| Abordagem | Troca | Decisão |
| --- | --- | --- |
| **A. Casca do wishlist e regras em TypeScript** | Reaproveita o difícil que já funciona; custa reescrever o SQL de treinos | **Escolhida** |
| B. Levar o SQL do v1 e refazer só as telas | Treinos prontos antes; herda funções empilhadas e regra escondida no banco | Descartada |
| C. Tudo do zero | Nenhuma herança; reescreve o que já funciona | Descartada |

## 7. Stack

Vite, React 19, TypeScript, React Router, Motion, Zod, `react-icons/fa6`, `@supabase/supabase-js`, `tus-js-client` (envio retomável de mídia), Vitest e pnpm, nas versões do wishlist. CSS puro com tokens, sem Tailwind e sem biblioteca de componentes. Fonte Source Sans 3 hospedada no app (`@fontsource-variable/source-sans-3`). Supabase (Postgres, Auth, Realtime, Storage, Edge Functions, `pg_cron`) e funções da Vercel em `api/`.

## 8. Arquitetura

```
src/
  app/                  composição: rotas, provedores, casca
  features/<nome>/
    domain/             regras puras; recebe o horário como parâmetro
    application/        casos de uso e interfaces (portas)
    infrastructure/     Supabase, IndexedDB, push
    presentation/       telas e componentes React
  shared/               ui, motion, overlay, theme, lib, infraestrutura comum
api/                    funções da Vercel
supabase/               migrations, functions, seed.sql
public/                 sw.js, manifest, ícones
tests/                  unit, db
```

Funcionalidades: `auth`, `catalog`, `workouts`, `execution`, `day`, `nutrition`, `body`, `journey`, `reminders`.

**Regra de dependência:** `presentation → application → domain`; `infrastructure` implementa as portas de `application`. `domain` não importa React, Supabase nem APIs do navegador. Uma funcionalidade não importa a infraestrutura nem as telas de outra; o que cruza (por exemplo, "houve treino hoje") passa por uma porta ligada em `app/`. Um teste lê os imports e falha quando a regra é violada.

**Fluxo de escrita:** a tela chama o caso de uso; o domínio calcula o novo estado; a tela atualiza de imediato; a infraestrutura grava. Se a gravação falhar, a tela volta atrás e avisa.

**O que o banco garante:** RLS, restrições de valor, unicidade (uma sessão ativa por conta, no máximo 3 essenciais vigentes) e poucas funções atômicas onde a gravação precisa ser única: `workout_save`, `execution_write` e `catalog_save`.

`execution_write` recebe o id da operação, a revisão esperada, os campos da sessão e as séries alteradas. Ela recusa revisão antiga e ignora operação repetida. As regras de execução ficam só no domínio, como uma função `aplicar(sessão, comando) → sessão`, usada igual com e sem conexão.

**Tempo real:** gatilhos enviam broadcast para canais privados (`user:<id>` e `catalog`). Ao receber, ao reconectar e ao voltar o foco, o app busca de novo a fatia alterada, agrupando eventos próximos. O navegador fala direto com o Supabase.

## 9. Identidade "Névoa"

Névoa verde ao fundo, vidro nos pontos certos, cantos amplos e **anéis concêntricos** no progresso do dia e nos ciclos concluídos. A marca é o anel aberto com um Z: ver [`2026-12-29-marca-design.md`](2026-12-29-marca-design.md).

| Token | Claro | Escuro |
| --- | --- | --- |
| fundo | `#eaf4ee` | `#08100e` |
| cartão | `rgba(255,255,255,.40)` | `rgba(255,255,255,.06)` |
| tinta | `#112820` | `#e4f4ec` |
| texto secundário | `#4b675b` | `#8fb0a2` |
| primária | `#1d7357` | `#95e0bd` |
| sobre primária | `#ffffff` | `#07241a` |
| pastel | `#c6eeda` | `#143a2c` |
| linha | `rgba(17,40,32,.08)` | `rgba(255,255,255,.08)` |
| borda de luz | `rgba(255,255,255,.95)` | `rgba(255,255,255,.17)` |
| vidro flutuante | `rgba(255,255,255,.52)` | `rgba(24,52,42,.62)` |
| manchas da névoa | `#a9e6c8`, `#bfe3ee`, `#dcefba` | as mesmas, a 20% |

- **Fonte:** Source Sans 3. Título de tela 31 px, peso 600, com `letter-spacing: -.02em`; corpo 16 px.
- **Raios:** cartão 28 px, campo 16 px, menu em pílula.
- **Ícones:** Font Awesome 6.
- **Ilustrações de comida:** as do cardápio, recoloridas para a paleta, em WebP, carregadas só nas telas que as usam.
- **Temas:** claro e escuro. Sem escolha salva, segue o aparelho.

**Vidro em quatro níveis, sem vidro dentro de vidro:**

1. **Fundo:** névoa em gradientes radiais estáticos, sem filtro de desfoque.
2. **Cartão:** translúcido, com borda de luz, sem `backdrop-filter` (sobre a névoa estática o resultado é o mesmo).
3. **Flutuante** (menu, painéis que sobem, barra do descanso): desfoque de 7 px, saturação de 180% e refração nas bordas por mapa de deslocamento em SVG no Chromium.
4. **Leitura densa** (tabelas do admin, histórico): quase opaco.

**Movimento:** entrada em sequência com 60 a 90 ms; toque com mola; números que contam; anel que preenche; troca de tema em círculo. Nada fica esperando animação para ser clicável, e movimento reduzido desliga deslocamentos.

## 10. Navegação

- **Celular:** menu flutuante com Hoje, Treino, **+**, Refeições e Jornada.
- **+:** registro rápido de água, refeição, peso, uso ou bloco de foco.
- **Avatar no topo** (abre o menu): Rotina, Planos, Pausa, Catálogo (admin), Ajustes e Conta.
- **Desktop:** barra lateral recolhível (`Ctrl+B`, costura na divisa) com as telas em grupos; Conta, tema e sair no perfil, no rodapé. `Ctrl+Alt+T` alterna o tema.
- Aba cuja entrega ainda não saiu não aparece. Até a entrega 4, a aba Jornada mostra só o Corpo.

Rotas: `/login`, `/registro`, `/nova-senha`, `/`, `/rotina`, `/refeicoes`, `/treino`, `/treino/:sessao`, `/planos`, `/planos/:id`, `/jornada`, `/corpo`, `/pausa`, `/ajustes`, `/admin/catalogo`.

## 11. Funcionalidades

### 11.1 Conta e acesso

- A primeira conta confirmada vira admin. Depois disso, o banco recusa cadastro de e-mail fora de `allowed_emails` (preenchida pelo SQL Editor).
- Ler ou gravar qualquer dado exige ser o admin ou ter o e-mail em `allowed_emails`. Uma conta criada antes da confirmação do admin não enxerga nada.
- Entrar com e-mail e senha ou chave de acesso (`signInWithPasskey` e `registerPasskey` do supabase-js, API experimental). Esqueci a senha e nova senha. Mínimo de 8 caracteres.
- Login enxuto: marca, e-mail, senha, entrar, entrar com digital e esqueci a senha.
- Conta: perfil, tema, trocar senha, gerenciar chaves (listar, renomear, remover), exportar os dados em JSON, apagar os dados e sair.
- Perfil: nome, data de nascimento (a idade é calculada) e altura.

### 11.2 Catálogo (admin)

- Grupos musculares e exercícios, ativos ou inativos. Exclusão só sem uso.
- Cada exercício tem uma **medida**: carga e repetições, ou tempo com distância opcional.
- Mídia: imagem ou GIF de até 10 MB, vídeo de até 50 MB, miniatura gerada no navegador, envio retomável, bucket privado com URL assinada.
- Cadastro em lote de até 25 registros. Os arquivos sobem primeiro; `catalog_save` grava tudo de uma vez.
- Histórico de alterações por registro (gatilho no banco) e detecção de edição concorrente por revisão.
- Busca, ordenação, paginação, visão em grade e em tabela, exercícios vinculados ao grupo.
- Limpeza diária de arquivos órfãos.
- Toda conta autenticada lê o catálogo ativo e a mídia dele; só o admin escreve.

### 11.3 Planos de treino

- Privados por conta. Nome de 1 a 80 caracteres; de 1 a 100 exercícios, sem repetir.
- Séries prescritas uma a uma: aquecimento, reconhecimento ou trabalho; faixa de repetições (1 a 1000); RIR opcional 0, 1 ou 2. Exercício medido por tempo tem duração alvo e distância opcional.
- Seletor com busca, filtro por grupo, seleção múltipla e reordenação.
- Exercício inativado: o plano continua visível, mas não salva até a troca.
- Revisão desatualizada: o app pede para atualizar antes de salvar.

### 11.4 Execução

- Uma sessão ativa por conta. Começa de um plano e guarda uma cópia congelada dele.
- Escolher o exercício; iniciar a próxima série prescrita ou uma série livre; concluir com repetições (0 a 1000), carga (0 a 10.000 kg, opcional) e descanso (`MM:SS`, até 60 min). Para tempo: duração e distância.
- Descanso padrão: aquecimento 90 s, reconhecimento 120 s, trabalho 150 s, livre 120 s.
- Série concluída pode ser corrigida, inclusive depois do treino encerrado.
- O descanso guarda o horário final e sobrevive a recarregar. Alarme: som em primeiro plano, vibração e notificação com **Encerrar alarme** e **Abrir treino**. Encerrar funciona sem abrir o app: o comando fica na fila local.
- Finalizar com menos de 5 minutos não registra; o app oferece descartar.
- Sem conexão, os comandos entram numa fila local com id único e sincronizam em ordem. Em conflito, o app busca o servidor, reaplica a fila e avisa o que não coube; o dado local não se perde em silêncio. Sessão descartada não volta pela fila.
- Resumo: volume (kg·rep); equivalência (carro de 1,7 t, avião A320 de 73,5 t, baleia-azul de 150 t); tempo de sessão, de execução e de descanso; séries e repetições; tempo e distância; detalhe por exercício.
- Histórico paginado.

### 11.5 Hoje

À vista, sem rolar: data, anel do ciclo, essenciais e água. O resto vem abaixo, e seção sem conteúdo não aparece.

- **Essenciais:** até 3. Trocar um essencial vale a partir de amanhã e não altera o histórico.
- **Sugeridos:** quantos quiser. São bônus e não contam para o dia cumprido. O primeiro acesso oferece ideias para adicionar num toque.
- Itens por bloco (manhã, tarde, noite) e horário. Item ligado a treino é marcado quando há sessão concluída no dia.
- **Água:** garrafas, com meta diária e tamanho configuráveis (padrão: 4 L em garrafas de 1 L), botão de gole (padrão: 100 ml) e desfazer.
- **Próxima refeição:** ilustração, nome e um toque em "Comi".
- **A reduzir:** como no v1. Apelido nas telas, contador, registro com gatilho e nota, desfazer.
- **Bloco de foco:** 25, 50 ou 90 minutos, sobrevive a recarregar e pergunta "O que saiu daqui?".
- **Sono:** horários alvo de dormir e acordar; "Fui dormir" e "Acordei" registram a hora, editável; mostra as horas dormidas. A noite pertence à data em que se acorda.
- **Fechar o dia:** essenciais e usos preenchidos, "o que veio antes dos momentos difíceis?", primeira coisa de amanhã e tempo de tela opcional.
- O dia vira às 04:00 em `America/Sao_Paulo`. Só hoje e ontem aceitam escrita.
- Primeiro acesso em quatro passos: horários, essenciais, a reduzir, refeições e água.

### 11.6 Refeições

O app segue o **cardápio de base**. Ele entra como dado inicial da conta, separado do código das telas, para ser personalizável depois.

**Metas iniciais (editáveis):** 1.800 kcal; proteína 140 a 150 g; carboidrato 180 a 195 g; gordura 50 a 55 g; água 4 L (o cardápio pede de 3 a 4 L); fibra 25 g ou mais, só como lembrete.

**Quatro refeições,** com horários editáveis:

| Refeição | Como se escolhe |
| --- | --- |
| Café da manhã | 1 de 5: ovos no pão, pote, panqueca, tapioca, cuscuz |
| Almoço e jantar | Monte o prato: 1 de 6 proteínas e 1 de 4 carboidratos; salada (200 g ou mais), feijão (100 g) e azeite (10 g) vão sempre |
| Lanche | 1 de 4: sanduíche, patê de atum, tapioca de carne, iogurte com fruta |

**Na tela:**

- **Dia:** anéis de proteína, energia e água; as quatro refeições com ilustração e um toque para marcar como comida.
- **Escolha:** cartões ilustrados com itens, energia e proteína. Os totais mudam na hora.
- **Prato:** desenho do prato, proteínas e carboidratos em cartões, itens fixos e total embaixo.
- **Fruta:** onde o cardápio pede banana ou mamão, troca por qualquer uma das 9 opções.
- **Semana pronta:** um toque preenche o dia com as opções daquele dia da semana.
- **Sem ânimo para cozinhar:** a refeição rápida (pão, frango, iogurte e banana).
- **Cozinha:** o preparo de domingo e de quarta, com quantidades e passos, e a lista de compras da semana com caixas de marcar.
- **Dicas:** molho de iogurte, trocar feijão por lentilha, pesar na primeira semana e o aviso final do cardápio (são estimativas, não prescrição).

**Regras:**

- Energia e proteína de cada item são as do cardápio. A soma da semana pronta reproduz a tabela do PDF, com folga de 5 kcal e 2 g.
- Carboidrato e gordura dos itens do prato não estão no cardápio: entram como estimativa e aparecem com "≈".
- Passar da meta não fica vermelho.
- O registro do dia copia os valores: mudar o cardápio depois não muda o passado.

### 11.7 Corpo

**Pesagem da semana,** no mesmo dia e em jejum: peso, cintura na altura do umbigo e foto (opcional).

**Exame de bioimpedância.** Só a data é obrigatória:

- Local ou aparelho, peso e altura.
- Gordura (% e kg), músculo esquelético, massa magra, massa óssea, água corporal (total, intra e extracelular), proteína, minerais e gordura visceral.
- Taxa metabólica basal, idade metabólica, relação cintura-quadril e ângulo de fase.
- Músculo e gordura por segmento: braços, pernas e tronco.
- Outros campos do laudo (nome, valor e unidade), observação e o laudo anexado em foto ou PDF.

**Acompanhamento:**

- IMC e idade calculados.
- Gráfico de cada medida no tempo e comparação entre dois exames, com a diferença. Sem verde ou vermelho de julgamento.
- Ritmo de peso, pela diferença das últimas 3 semanas. Alvo do cardápio: perder de 0,35 a 0,7 kg por semana.

| Situação | Cartão que aparece |
| --- | --- |
| Perdeu mais de 0,7 kg por semana | Somar 150 a 200 kcal por dia (vale também se vier tontura ou o treino despencar) |
| Três semanas sem mudança | Conferir as medidas e caminhar mais antes de cortar |
| Oito semanas desde o início | Reavaliar o plano inteiro |

O cartão só sugere: a meta muda quando você muda.

### 11.8 Jornada

- Ciclo de 90 dias: mês 1 corte e limpeza, mês 2 construção, mês 3 expansão.
- O primeiro ciclo começa no primeiro acesso; a data pode ser mudada em Ajustes.
- **Dia cumprido:** todos os essenciais vigentes marcados; dia sem essencial não conta. **Volta:** dia cumprido logo após um não cumprido.
- Todas as contagens são acumuladas, nunca em sequência: não há nada que zere.
- Métricas: dias registrados e cumpridos, voltas, pausas que passaram, blocos com contato, treinos, volume, sono, água e proteína. Grade dos últimos 30 dias.
- Diagnóstico inicial e revisões nos dias 15, 30, 45, 60, 75 e 90, com as perguntas do v1.
- **Marcos:** permanentes. Uma vez conquistados, ficam registrados com a data. Aviso num cartão discreto.

| Marco | Degraus |
| --- | --- |
| Treinos concluídos | 1, 10, 25, 50, 100, 250, 500 |
| Volume acumulado | 1,7 t, 10 t, 73,5 t, 150 t, 500 t, 1.000 t |
| Dias cumpridos | 1, 7, 30, 90, 180, 365 |
| Voltas | 1, 5, 20 |
| Dias na meta de água | 7, 30, 90 |
| Dias na meta de proteína | 7, 30, 90 |
| Pausas que passaram | 1, 10, 50 |

- **Anéis:** ciclo que chega ao dia 90 dá um anel, guardado com o resumo dele, sem exigir desempenho mínimo. O próximo ciclo começa quando você confirmar. Nada zera.

### 11.9 Pausa e planos

1. O item, o gatilho e a intensidade, de 1 a 5.
2. O plano "se, então" daquele gatilho, com **Copiar resposta**.
3. Dez minutos, com respiração visual suave e a sua razão, uma frase escrita por você em Ajustes.
4. "Passou" ou "Usei": os dois salvam e agradecem no mesmo tom.

Rodapé discreto: "Precisa falar com alguém? CVV 188". Planos editáveis: situação, ação e resposta pronta opcional.

### 11.10 Fila de vídeos

Colar um link do YouTube; título e canal vêm do oEmbed (por uma função em `api/`); tema digitado; assistir no app por `youtube-nocookie.com`; anotar "o que ficou". No v1 se chamava "Alimento"; o nome muda para não confundir com Refeições.

### 11.11 Lembretes

Acordar, dormir, refeição, água, pesagem da semana, fechar o dia e fim do descanso, cada um com liga/desliga. Texto genérico, sem nome de item. Uma inscrição push por aparelho; Edge Function com `pg_cron` (descanso a cada 15 s, rotina a cada minuto).

## 12. Dados

Uma migration por entrega.

| Entrega | Tabelas |
| --- | --- |
| 1 · Base | `admins`, `allowed_emails`, `settings` |
| 2 · Dia e Corpo | `items`, `essential_periods`, `checkins`, `urge_events`, `day_closures`, `sleep_logs`, `water_logs`, `foods`, `meals`, `meal_options`, `meal_option_items`, `week_plan`, `meal_logs`, `meal_log_items`, `body_measures`, `body_exams`, `reminders`, `push_subscriptions`, `push_jobs`; bucket privado `body` |
| 3 · Treino | `muscle_groups`, `exercises`, `catalog_media`, `catalog_history`, `workouts`, `workout_exercises`, `workout_sets`, `sessions`, `session_sets`, `session_operations`, `discarded_sessions` |
| 4 · Jornada | `cycles`, `journey_entries`, `milestones`, `trigger_plans`, `videos` |

Toda tabela pessoal tem `owner_id` com RLS `owner_id = auth.uid()`. `anon` não lê nada.

## 13. Segurança e privacidade

- RLS em todas as tabelas; chave de serviço só no servidor.
- Cabeçalhos de segurança do wishlist no `vercel.json`, com o domínio do YouTube liberado só na entrega 4.
- Funções em `api/` exigem sessão e limitam a taxa.
- Dados pessoais (nascimento, altura, peso, exames, fotos) entram pela interface. Nada deles vai para código, seed, migration ou log.
- Fotos e laudos ficam em bucket privado, lidos só pela própria conta, com URL assinada.
- `docs/private/` fica fora do git e recebe o contexto copiado do v1.

## 14. Erros e estados

Toda tela tem carregando, vazio e erro com "Tentar de novo". Ações reversíveis mostram "Desfazer". Só a execução funciona sem conexão; as outras áreas avisam que precisam de rede.

## 15. Testes

- Unidade (domínio): dia e virada, essenciais, comandos de execução, volume, macros, semana pronta, água, idade, ritmo de peso, marcos, ciclo.
- Banco (Supabase local): `anon` e outra conta sem acesso, cadastro recusado, limite de 3 essenciais, uma sessão ativa, operação repetida.
- Arquitetura: teste das regras de import.
- Manual: celular e desktop, claro e escuro, voltar e arrastar em cada painel.

## 16. Entregas e aceite

| Entrega | Conteúdo | Aceite |
| --- | --- | --- |
| **1 · Base** | Identidade, casca, menu, painéis, tema, login, chaves, primeira conta, PWA, publicação | Criar a conta admin no celular; segunda conta recusada; voltar fecha cada painel; JS inicial dentro do limite |
| **2 · Dia e Corpo** | Hoje, itens, sono, água, cardápio, medidas e bioimpedância, foco, fechar o dia, lembretes | Um dia inteiro registrado; os 7 dias da semana pronta batem com o PDF; um exame salvo com laudo anexado; quarto essencial recusado; recarregar mantém tudo |
| **3 · Treino** | Catálogo, planos, execução, resumo, histórico, alarmes, fila sem conexão | Um treino completo no celular, com tela bloqueada e um trecho sem rede, sem perder série |
| **4 · Jornada** | Pausa, planos, Jornada, revisões, marcos, anéis, fila de vídeos | Marco aparece ao atingir o degrau; fim de ciclo dá um anel sem zerar nada |

Cada entrega tem seu próprio plano e termina publicada.

## 17. Decisões minhas, para conferir

1. Menu Hoje, Treino, +, Refeições e Jornada; o resto abre pelo avatar.
2. Sugeridos são itens que você cria (com ideias prontas no início) e não contam para o dia cumprido.
3. Exercício medido por tempo, para corrida e cardio.
4. O cardápio de base entra pronto; a tela para editar alimentos e opções fica para depois.
5. Carboidrato e gordura dos itens do prato são estimativas; fibra não é somada.
6. Anel por chegar ao dia 90, sem desempenho mínimo.
7. Degraus dos marcos da seção 11.8.
8. A fila de vídeos entra no fim da entrega 4.
9. Android como alvo principal.
10. **Dia e Corpo saem antes do Treino:** são o que falta hoje, e o v1 continua servindo para treinar.
11. O ritmo de peso só sugere ajustes; não muda metas sozinho.

## 18. A critério de quem constrói

Nomes de arquivos e componentes, formato exato das funções do banco, detalhes de CSS, curvas e durações, escolha dos ícones e portas do Supabase local (diferentes das usadas por `wishlist`, `wedding` e `ozma`).
