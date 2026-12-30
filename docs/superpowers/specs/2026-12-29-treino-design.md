# Treino e mapa muscular: documento de desenho

Data: 29/12/2026 · Status: aprovado em 29/12/2026

Referências:

- [Desenho geral do v2](2026-12-28-ozma-v2-design.md): as seções 11.2 a 11.4 e 11.7 continuam valendo no que não for mudado aqui. Onde houver diferença, vale este documento.
- `../ozma` (v1): lógica de fichas, execução, descanso e resumo. Não é alterado.
- [`../mockups/treino.html`](../mockups/treino.html): protótipo clicável. A direção aprovada da tela de músculos é a **C (Lupa) com a folha de detalhe da A**.
- `../mockups/treino-spike/`: scripts da prova que gerou a figura. São descartáveis e servem de referência para a ferramenta definitiva. A pasta `mockups/` fica fora do git.

## 1. Intenção

Treinar pelo v2 (cadastrar, montar fichas, executar, descansar, registrar) e **ver no corpo o que foi trabalhado**, para acompanhar o progresso. O mapa muscular precisa ser anatomicamente fiel, frente e costas, na divisão de músculos da seção 7. O acabamento é o da identidade Névoa, com nível premium.

## 2. Objetivos

- Todas as funções de treino do v1 e do desenho geral: catálogo, fichas, execução, descanso com alarme, sem conexão, resumo e histórico.
- Figura do corpo com 42 músculos tocáveis, em camada superficial e profunda, clara e escura.
- Séries por semana em cada músculo, comparadas com uma meta.
- Evolução de carga por exercício e do peso corporal.
- Biblioteca pronta de cerca de 150 exercícios em português, já ligados aos músculos.
- Concluir uma série em 1 toque quando a carga e as repetições se repetem.

## 3. Fora do escopo

Bioimpedância e foto de corpo; Jornada; rede social; relógio; modelo 3D que gira no aparelho; sugestão por IA; criar ou renomear músculos pela interface; mídia de terceiros na biblioteca; importar dados do v1.

Desde 30/12, o modelo 3D que gira deixa de estar fora do escopo: ver [Corpo em 3D](2026-12-30-corpo-3d-design.md).

## 4. O que seria fracasso

- Figura aproximada, caricata ou com músculo no lugar errado.
- Cor sem número, ou músculo que só dá para alcançar tocando na figura.
- Série perdida por falta de rede ou tela bloqueada.
- Mais de um toque para concluir uma série planejada.
- Vermelho ou bronca para músculo abaixo da meta.

## 5. Restrições

- As do desenho geral: português do Brasil, celular primeiro, 360 px sem rolagem lateral, Chrome no Android, JavaScript inicial até 180 kB, planos gratuitos, contraste AA, movimento reduzido.
- Telas de treino e a figura carregam sob demanda.
- Notificação web não é despertador: som e horário dependem do aparelho.
- A figura vem de um atlas masculino.

## 6. Abordagens consideradas

**Como exibir a figura**

| Abordagem | Troca | Decisão |
| --- | --- | --- |
| **A. Imagens geradas de um atlas 3D** | Fiel e leve (a prova pesa 560 kB); não gira | **Escolhida** |
| B. Modelo 3D no aparelho | Gira; pesa vários MB e exige biblioteca 3D | Descartada |
| C. Desenho vetorial à mão ou biblioteca pronta | Leve; sem os músculos profundos e sem a fidelidade pedida | Descartada |

Revisto em 30/12: a tela Músculos passa a 3D e as imagens ficam nas miniaturas e como reserva ([Corpo em 3D](2026-12-30-corpo-3d-design.md)).

**Tela de músculos**

| Direção | Troca | Decisão |
| --- | --- | --- |
| A. Atlas (figura inteira e folha) | A mais bonita parada; divisões pequenas somem no celular | Folha de detalhe aproveitada |
| B. Painel (frente e costas com lista) | Compara tudo de uma vez; figura pequena | Descartada |
| **C. Lupa (grupo aproxima a figura)** | Mostra cada divisão; vê-se um grupo por vez | **Escolhida** |

## 7. Músculos

A lista é fixa no código, com um identificador por músculo. "Onde aparece" é a vista em que o músculo é mais visível.

| Grupo | Músculo (`id`) | Onde aparece |
| --- | --- | --- |
| Peito | Peitoral clavicular (`peito_clav`), esternal (`peito_esternal`), costal ou abdominal (`peito_costal`) | frente |
| Peito | Peitoral menor (`peitoral_menor`) | frente, profunda |
| Peito | Serrátil anterior (`serratil`) | profunda |
| Costas | Latíssimo do dorso (`latissimo`); trapézio superior, médio e inferior (`trapezio_sup`, `trapezio_med`, `trapezio_inf`) | costas |
| Costas | Redondo maior (`redondo_maior`), romboides maior e menor (`romboide_maior`, `romboide_menor`), eretores da espinha (`eretores`) | costas, profunda |
| Ombros | Deltoide anterior (`delt_ant`), lateral (`delt_lat`), posterior (`delt_post`) | frente e costas |
| Ombros | Manguito rotador (`manguito`) | costas, profunda |
| Bíceps | Cabeça longa (`biceps_longa`), cabeça curta (`biceps_curta`) | frente |
| Bíceps | Braquial (`braquial`) | frente, profunda |
| Tríceps | Cabeça longa (`triceps_longa`), lateral (`triceps_lateral`), ancôneo (`anconeo`) | costas |
| Tríceps | Cabeça medial (`triceps_medial`) | frente, profunda |
| Antebraço | Braquiorradial (`braquiorradial`), flexores do punho e dedos (`flexores_punho`), pronadores e supinadores (`pronadores_supinadores`) | frente |
| Antebraço | Extensores do punho e dedos (`extensores_punho`) | costas |
| Core | Reto abdominal (`reto_abdominal`), oblíquos externos e internos (`obliquos`) | frente |
| Core | Transverso do abdômen (`transverso`) | frente, profunda |
| Core | Quadrado lombar (`quadrado_lombar`) | costas, profunda |
| Pernas | Quadríceps (`quadriceps`), flexores do quadril (`flexores_quadril`), tibial anterior (`tibial_anterior`), adutores (`adutores`) | frente |
| Pernas | Posteriores (`posteriores`), glúteo máximo (`gluteo_max`), glúteo médio (`gluteo_med`), panturrilhas (`panturrilhas`) | costas |
| Pernas | Glúteo mínimo (`gluteo_min`) | costas, profunda |
| Pescoço | Cervical (`cervical`) | frente; costas, profunda |

- O braquiorradial estava em Bíceps e em Antebraço: é um músculo só, em Antebraço.
- Reto femoral conta como quadríceps. Sartório e tensor da fáscia lata contam como flexores do quadril. Grácil e pectíneo contam como adutores. Estruturas fora da lista (face, mãos, pés, intercostais) ficam neutras.

## 8. A figura

Desde 30/12, as imagens e o modelo 3D saem de três arquivos do atlas, na mesma ferramenta: ver [Corpo em 3D](2026-12-30-corpo-3d-design.md).

**Origem.** `MuscularSystem100.fbx` (cerca de 37 MB) do [repositório do Z-Anatomy](https://github.com/Z-Anatomy/Unity-app_Z-Anatomy), feito sobre o BodyParts3D. O arquivo não entra no git.

**Geração.** Uma ferramenta em `tools/` lê o atlas e grava em `public/img/body/`, que entra no git. O `three` é dependência só de desenvolvimento. São quatro vistas (frente e costas, superficial e profunda), cada uma com:

- **relevo** (WebP): luz e sombra em cinza, com transparência;
- **mapa** (PNG sem perda): o músculo de cada ponto, mais a marca de tendão ou preenchimento.

O app pinta a figura num `canvas`: a cor vem do tema e das séries, o relevo dá o volume, e o toque é resolvido lendo o mapa. Há também um conjunto pequeno para as miniaturas de listas.

**Regras do desenho** (provadas no spike):

- Ficam de fora bolsas, bainhas, cápsulas, cartilagens e fáscias que cobrem músculos. A aponeurose toracolombar e o trato iliotibial aparecem.
- Camada profunda: saem trapézio, latíssimo, peitoral maior, deltoide, esternocleidomastóideo, bíceps, glúteos máximo e médio, tensor da fáscia lata, reto e oblíquos. Só do lado esquerdo do corpo saem também o transverso e os eretores, para mostrar o que há atrás.
- O reto abdominal aparece através da lâmina do oblíquo externo, com as próprias fibras.
- Vãos onde o osso fica sob a pele são preenchidos em tom neutro. Na profunda, a silhueta superficial fica ao fundo.

**Acabamento pendente, para a primeira fatia:** há um vão na cintura na vista profunda, e rosto e mãos estão crus. A saída provável é usar também o esqueleto do mesmo atlas (`SkeletalSystem100.fbx`, cerca de 41 MB). O download depende do seu sim.

**Tamanho e nitidez.** A prova usa 760×1800 px por vista. A figura precisa continuar nítida com aproximação de 3× num celular, e o total das imagens não passa de 1 MB.

**Licença.** Crédito a "BodyParts3D, DBCLS, CC BY-SA 2.1 JP" e "Z-Anatomy, CC BY-SA 4.0" em Conta e num `LICENSE.txt` junto das imagens. As imagens geradas ficam sob CC BY-SA 4.0.

**No código.** A lista de músculos vai em `shared/lib` (regra pura) e o componente da figura em `shared/ui`, porque catálogo, fichas, execução e evolução usam os dois.

## 9. Como o trabalho é contado

- Cada exercício tem músculos **principais** (contam 1) e **auxiliares** (contam 0,5). Exige ao menos um principal. Cardio pode não ter músculo.
- Contam as séries concluídas de **trabalho** e **livres**, com ao menos 1 repetição ou duração maior que zero. Aquecimento e reconhecimento não contam. Vale o que já foi concluído, inclusive na sessão em andamento.
- Períodos: **7 dias** (hoje e os 6 anteriores, com o dia virando às 04:00), **4 semanas** e **12 semanas** (média pelas semanas com histórico, no mínimo 1). A série pertence ao dia em que a sessão começou.
- **Meta** por músculo, mínimo e máximo por semana, editável. Começam com 10 a 20: `peito_clav`, `peito_esternal`, `latissimo`, `trapezio_med`, `delt_ant`, `delt_lat`, `delt_post`, `biceps_longa`, `biceps_curta`, `triceps_longa`, `triceps_lateral`, `triceps_medial`, `quadriceps`, `posteriores`, `gluteo_max`, `panturrilhas`, `reto_abdominal`. Os demais começam sem meta.

| Cor | Músculo com meta | Músculo sem meta |
| --- | --- | --- |
| neutra | nenhuma série | nenhuma série |
| nível 1 | menos da metade do mínimo | menos de 5 séries |
| nível 2 | da metade até o mínimo | 5 ou mais |
| nível 3 | dentro da meta | não usa |
| nível 4 (outro tom, nunca vermelho) | acima do máximo | não usa |

As cores são as do protótipo, e a legenda descreve os níveis em palavras (pouco, quase, na meta, acima), porque a meta muda por músculo.

O mapa usa a ligação atual do catálogo: corrigir os músculos de um exercício corrige também o passado.

## 10. Telas

### 10.1 Navegação

A aba **Treino** tem três partes: **Treinar**, **Músculos** e **Evolução**. Parte que ainda não saiu não aparece. O nome na interface é **Ficha** (o item "Planos" do menu passa a "Fichas").

Rotas: `/treino`, `/treino/musculos`, `/treino/evolucao`, `/treino/historico`, `/treino/:sessao`, `/fichas`, `/fichas/:id`, `/admin/catalogo`.

### 10.2 Músculos

De cima para baixo: título; período (7 dias, 4 semanas, 12 semanas); figura com os botões **corpo todo**, **virar** e **camada**; fileira de grupos; cartão.

- **Sem grupo escolhido:** o cartão diz quantos músculos estão na meta e lista, como botões, os que têm meta e não tiveram estímulo.
- **Tocar num grupo:** a figura aproxima, vira para o melhor lado, abre a camada certa e destaca o grupo. O cartão lista os músculos com séries e barra em relação à meta.
- **Tocar num músculo** (na figura, na lista ou no resumo): destaca, enquadra na parte visível e abre a folha.
- **Folha:** grupo, nome, anel, séries por semana e meta (com edição), situação em texto ("Faltam 3 para a meta"), exercícios que contribuíram e há quantos dias. Sem estímulo, sugere exercícios da biblioteca em que ele é principal. Fecha pelo voltar do celular.
- **Sem nenhum treino:** figura neutra e uma frase explicando como ela se acende. A navegação pelos músculos funciona.
- **Acessibilidade:** todo músculo é alcançável por grupos e lista; número acompanha a cor; movimento reduzido tira a animação de aproximar.

### 10.3 Treinar

- Cartão da **próxima ficha** (a seguinte, na ordem das fichas, à última concluída), com frente e costas do que ela trabalha e **Começar treino**. Com sessão aberta, vira **Continuar treino**.
- Semana em curso com os dias treinados.
- Fichas, cada uma com uma miniatura do que trabalha, em ordem que você muda; **Nova ficha**; acesso ao histórico. Sem treino concluído, a próxima é a primeira.

### 10.4 Montar ficha

- Nome (1 a 80 caracteres) e de 1 a 100 exercícios, sem repetir, com reordenação.
- **Prévia do corpo** que acende conforme os exercícios entram (principal e auxiliar).
- **Aviso de músculo que falta:** nos grupos em que a ficha já tem algum principal, se um músculo com meta não é principal em nenhum exercício, sugere um. Um aviso por vez.
- Séries uma a uma: aquecimento, reconhecimento ou trabalho; faixa de repetições (1 a 1000); RIR alvo opcional (0, 1, 2). Por tempo: duração e distância. Exercício pode ficar sem série prescrita.
- Descanso por exercício, opcional; vazio usa o padrão do tipo.
- Seletor com busca, filtro por grupo e músculo (pelos principais do exercício), seleção múltipla e miniatura do que cada um trabalha.
- Exercício inativado: a ficha abre, mas não salva até a troca. Revisão antiga: pede para atualizar.

### 10.5 Execução

- Uma sessão ativa por conta, com cópia congelada da ficha. Exercícios em qualquer ordem.
- Topo: ficha, posição, tempo de sessão. Cartão com a figura do exercício, músculos, **última vez** e a mídia.
- Lista de séries; carga e repetições já preenchidas (as da mesma série na última vez; sem histórico, o início da faixa), com botões de mais e menos e digitação.
- RIR feito, opcional (0, 1, 2, 3+).
- **Concluir série** é o único toque. A série só vira registro ao ser concluída; o início dela é o fim do descanso anterior ou a escolha do exercício. Trocar de exercício é livre.
- A carga é o número que você anota: o app não dobra halteres.
- Série livre a qualquer momento. Por tempo: duração e distância.
- Corrigir série concluída, mesmo depois do treino.
- A tela fica acesa durante a sessão, com opção de desligar.
- **Finalizar** com menos de 5 minutos não registra e oferece descartar.

### 10.6 Descanso e alarme

- Padrão: aquecimento 90 s, reconhecimento 120 s, trabalho 150 s, livre 120 s; até 60 min. Barra flutuante com anel, **−15 s**, **+15 s** e **Pular**.
- O horário final fica gravado e sobrevive a recarregar.
- Alarme com som em primeiro plano, vibração e notificação com **Encerrar alarme** e **Abrir treino**. Encerrar funciona sem abrir o app. O texto não cita dados pessoais.
- Com a tela bloqueada, depende de service worker, chaves VAPID, Edge Function e `pg_cron` a cada 15 s. O v2 ainda não tem nenhum deles. O app pede a permissão de notificação no primeiro treino. Os lembretes, mais adiante, reaproveitam a mesma base.

### 10.7 Sem conexão

Só a execução funciona sem rede. O app, a figura e o que a sessão precisa ficam guardados no aparelho. Cada comando vai para uma fila no IndexedDB com id único e é enviado em ordem. Em conflito, o app busca o servidor, reaplica a fila e avisa o que não coube. Sessão descartada não volta pela fila. Começar um treino sem rede funciona, porque as fichas ficam guardadas no aparelho.

### 10.8 Fim do treino e histórico

- A figura acende na ordem em que você treinou.
- Volume em kg levantados (todas as séries concluídas com carga, como no v1) e a equivalência (carro de 1,7 t, A320 de 73,5 t, baleia-azul de 150 t); tempos de sessão, execução e descanso; séries, repetições, tempo e distância; detalhe por exercício.
- **Recordes** batidos: maior carga e maior carga estimada do exercício. A primeira vez de um exercício não conta como recorde.
- Histórico paginado; cada sessão abre o mesmo resumo.

### 10.9 Evolução

- Por exercício: **carga estimada para 1 repetição** (carga × (1 + repetições ÷ 30), só em séries de 1 a 12 repetições, de trabalho ou livres) e maior carga. Sem carga, gráfico de repetições; por tempo, de duração.
- Total de séries por semana.
- Peso corporal (10.10).

### 10.10 Peso e cintura

- Pesagem da semana: peso (20 a 300 kg), cintura opcional (40 a 200 cm) e data, uma por data. Entra pelo **+** e pela Evolução.
- Gráfico, diferença, IMC (com a altura do perfil) e ritmo das últimas 3 semanas, com os três cartões de sugestão da seção 11.7 do desenho geral (o início das 8 semanas é a primeira pesagem).

### 10.11 Catálogo e biblioteca

- Só o admin escreve; toda conta membro lê o que está ativo.
- Exercício: nome único, medida (carga e repetições, ou tempo com distância opcional), músculos principais e auxiliares (escolhidos na lista, com a figura acendendo), ativo ou inativo. Exclusão só sem uso.
- Mídia opcional: imagem ou GIF até 10 MB, vídeo até 50 MB, miniatura gerada no navegador, envio retomável, bucket privado com URL assinada. Sem mídia, a miniatura é a figura com os músculos.
- Do desenho geral: cadastro em lote de até 25, histórico de alterações, edição concorrente por revisão, busca, ordenação, paginação, grade e tabela, limpeza diária de órfãos.
- **Não há cadastro de grupos musculares:** os músculos são os da seção 7. Isso substitui a parte de grupos da seção 11.2.
- **Biblioteca:** cerca de 150 exercícios comuns, sem mídia, gravados por migration. Você revisa a lista antes de ela entrar.

## 11. Dados

| Tabela | Conteúdo |
| --- | --- |
| `exercises`, `exercise_muscles` | catálogo global e a ligação com os músculos (`principal` ou `auxiliar`) |
| `catalog_media`, `catalog_history` | mídia e alterações |
| `workouts`, `workout_exercises`, `workout_sets` | fichas |
| `sessions`, `session_sets`, `session_operations`, `discarded_sessions` | execução |
| `muscle_targets` | metas alteradas por conta |
| `body_measures` | peso e cintura por data |
| `push_subscriptions`, `push_jobs` | alarme |

- Tabela pessoal tem `owner_id` com RLS e exige conta membro. O banco recusa músculo fora da lista, segunda sessão ativa e operação repetida.
- Funções atômicas: `catalog_save`, `workout_save`, `execution_write` (como no desenho geral).
- Exportar e apagar dados passam a incluir as tabelas pessoais novas.
- Tempo real: canal `user:<id>` para o que é da conta e `catalog` para o catálogo.
- Hábito da rotina ganha a opção de marcar sozinho quando há treino concluído no dia (seção 11.5 do geral).

## 12. Arquitetura

As camadas e o teste de imports continuam. Funcionalidades: `catalog`, `workouts`, `execution`, `body`. O que cruza passa por porta ligada em `app/`.

Regras puras no domínio: séries por músculo e níveis de cor; `aplicar(sessão, comando) → sessão`, igual com e sem rede; recordes e carga estimada; aviso de músculo que falta; resumo; ritmo de peso.

## 13. Erros, estados e testes

Toda tela tem carregando, vazio e erro com "Tentar de novo". Ação reversível mostra "Desfazer". Gravação que falha volta atrás e avisa.

- **Unidade:** contagem por músculo (pesos, tipos que não contam, períodos, virada do dia), comandos de execução e reaplicação em conflito, descanso padrão, recordes, ritmo de peso, aviso de músculo.
- **Ativos:** os 42 músculos aparecem em alguma vista; todo exercício da biblioteca tem músculos válidos.
- **Banco:** `anon` e outra conta sem acesso, uma sessão ativa, operação repetida, apagar dados.
- **Manual no Android:** treino com tela bloqueada e um trecho sem rede; claro e escuro; voltar em cada painel; troca de cor da figura sem engasgo.

## 14. Entregas e aceite

O Treino passa à frente do que falta de Dia e Corpo (foco, fechar o dia, lembretes). Até a fatia 3, o v1 continua servindo para treinar. Cada fatia tem seu plano, uma migration e termina publicável.

| Fatia | Conteúdo | Aceite |
| --- | --- | --- |
| **1 · Figura e catálogo** | Ferramenta e imagens, tela Músculos sem dados de treino, catálogo, biblioteca, créditos | Os 42 músculos tocáveis; cada exercício mostra os seus; criar e editar um com mídia |
| **1b · Figura em 3D** | Modelo 3D na tela Músculos, rosto novo, miniaturas do mesmo modelo, sem migration ([desenho](2026-12-30-corpo-3d-design.md)) | Abre em menos de 1 s já baixado; gira sem travar; os 42 músculos alcançáveis |
| **2 · Fichas** | Montar, prévia, aviso | Ficha criada no celular com o corpo acendendo; exercício inativo impede salvar |
| **3 · Execução** | Sessão, descanso, alarme, sem rede, resumo, histórico, hábito ligado | Um treino completo com tela bloqueada e trecho sem rede, sem perder série |
| **4 · Evolução e peso** | Mapa com séries reais, períodos, metas, gráficos, pesagem | Uma semana conhecida bate com a conta feita à mão; pesagem pelo **+** |

**Passos que são seus:** aplicar as migrations no remoto; antes da fatia 3, gerar as chaves VAPID, publicar a Edge Function e agendar o cron (a fatia 3 escreve o passo a passo em `docs/DEPLOY.md`).

## 15. Decisões minhas, para conferir

1. Músculos fixos, sem cadastro de grupos.
2. Aquecimento e reconhecimento não contam como séries no mapa.
3. Meta de 10 a 20 só nos 17 músculos da seção 9; os outros são acompanhados sem meta.
4. Períodos de 7 dias, 4 e 12 semanas. "Ciclo" entra com a Jornada.
5. Corrigir os músculos de um exercício vale para o passado.
6. "Ficha" no lugar de "Plano"; Músculos e Evolução dentro da aba Treino.
7. Descanso ajustável por exercício e RIR feito anotado na série.
8. A série começa sozinha no fim do descanso (no v1 havia o toque "iniciar").
9. Tela acesa durante o treino.
10. Não pedidos por você: prévia do corpo, aviso de músculo que falta, recordes e carga estimada.
11. Um toque no músculo já abre a folha.

## 16. A critério de quem constrói

Nomes de arquivos e componentes, resolução das imagens dentro do limite, pintura na linha principal ou em worker, formato das funções do banco, detalhes de CSS, curvas, durações e ícones.
