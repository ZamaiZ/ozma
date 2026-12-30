# Refeições, e a saída do "A reduzir" (desenho)

Data: 29/12/2026 · Status: aprovado em 29/12/2026

É a terceira etapa da Entrega 2. Complementa o [`desenho geral`](2026-12-28-ozma-v2-design.md) (seções 11.5, 11.6, 12 e 13) e substitui o que ele diz sobre "A reduzir" e Pausa.

Fonte dos números: `Cardapio de base.pdf` (pasta Downloads). Mockup das telas: `docs/superpowers/mockups/refeicoes-opcoes.html`, opção **B** (fora do git).

## Intenção

Registrar a refeição planejada com um toque, vendo de cara qual é a próxima, com as fotos reais dos pratos. E tirar do app a parte de "A reduzir", que o dono não quer mais.

**Sucesso:** marcar a próxima refeição em 1 toque, no Hoje ou em Refeições; trocar por outra opção em até 3 toques; nenhum sinal de "A reduzir" ou Pausa no app.

**Fracasso:** vermelho ou bronca por passar da meta ou pular refeição; contagem em sequência; refeições contando no anel dos essenciais; hábitos sumindo porque as refeições falharam; muita informação na tela.

## Fora desta etapa

Editar cardápio ou alimentos; tela de Ajustes (metas e horários); passos de refeição no primeiro acesso; lembretes; gráficos e histórico; uso sem rede; fotos extras sem uso no cardápio (morango, melancia, melão e outras); fotos do prato vazio e das garrafas.

## Ordem do trabalho

1. Remover "A reduzir" e Pausa.
2. Construir Refeições.

## Parte 1: remover "A reduzir" e Pausa

**Nas telas:** o cartão "A reduzir" do Hoje, a folha de registro de uso, o grupo e o botão de adicionar na Rotina, a opção do grupo na criação e na edição, o detalhe com usos e gatilhos, e o item de menu "Pausa".

**No banco,** em `0004_remove_reduzir.sql`:

- apaga os registros de uso e a tabela `urge_events`;
- apaga os itens do tipo "a reduzir" (as marcas saem em cascata);
- remove as colunas `kind` e `nickname` de `items`, o gatilho que protegia o tipo, e refaz a regra dos três essenciais sem o tipo;
- exige o bloco do dia em todo item;
- refaz `account_wipe` sem `urge_events`.

"Exportar os dados" deixa de ler `urge_events` e as colunas removidas.

**A exclusão não tem volta.** Quem quiser guardar o histórico exporta os dados em Conta antes de aplicar a migration.

**No roteiro:** saem a Pausa, os planos "se, então", a razão escrita em Ajustes, o marco e a métrica "pausas que passaram", a tabela `trigger_plans`, a pergunta sobre momentos difíceis e os usos no "Fechar o dia", e a meta de "registrar um uso em até 3 toques". O desenho geral é atualizado junto.

## Parte 2: Refeições

### A tela do dia (`/refeicoes`)

```
terça, 29 de dezembro
Refeições                         Ver ontem
 (27 g proteína)  (366 kcal)  (1 L água)      três anéis
┌ Próxima · Almoço · 12:00 ─────────────┐
│           [foto do prato]             │
│         Patinho + macarrão            │
│      563 kcal · 46 g de proteína      │
│             [    Comi    ]            │
│        Trocar         Comi fora       │
└───────────────────────────────────────┘
 Café da manhã   Pote                  ✓
 Lanche          Sanduíche             ○
 Jantar          Frango + arroz        ○
 [ Semana pronta ]           [ Cozinha ]
```

- **Sugestão:** cada refeição já vem com a opção da semana pronta daquele dia da semana. Nada precisa ser preenchido antes.
- **Próxima:** a primeira não marcada, na ordem do dia. Tocar numa linha leva aquela refeição para o destaque; assim se pula uma.
- **Marcar:** "Comi" ou o círculo. Aparece "Desfazer". Tocar no círculo marcado desmarca.
- **Tudo marcado:** o destaque vira um cartão "Dia registrado".
- **Metas:** 1.800 kcal e 145 g de proteína (o meio de 140 a 150 g). A água usa a meta do cartão de água. Passar da meta continua em cor neutra.
- **Horários:** 07:45, 12:00, 16:00 e 19:30. Só aparecem; não bloqueiam nada.
- **Ontem:** como no Hoje, hoje e ontem aceitam registro. O dia vira às 04:00.

### Trocar

Uma folha que sobe, conforme a refeição.

- **Café e lanche:** um cartão por opção, com foto, energia e proteína (5 cafés, 4 lanches).
- **Almoço e jantar, "Monte o prato":** prato que se monta na hora com as fotos, 6 proteínas, 4 carboidratos, o que vai sempre (salada, feijão, azeite) e o total embaixo, com carboidrato e gordura marcados com "≈".
- **Fruta:** onde a opção pede banana ou mamão, uma fileira com as 9 frutas. Trocar a fruta não muda os números.
- **Sem ânimo para cozinhar:** um cartão no fim de toda folha, com a refeição rápida do cardápio.

Escolher **não** marca como comida: a folha tem "Usar" e "Comi". Trocar uma refeição já marcada substitui o registro, e ela continua marcada.

### Comi fora

Campo "O que foi?" (1 a 60 caracteres), energia e proteína opcionais. A refeição fica marcada; os anéis somam só o que foi informado. Desfazer volta para a sugestão.

### Semana pronta

Folha com os sete dias, as quatro opções e os totais de cada um, com o dia atual em destaque. Botão "Voltar às sugestões" desfaz as trocas não marcadas do dia.

### Cozinha (`/refeicoes/cozinha`)

- **Preparo:** domingo e quarta à noite, quantidades cruas e os quatro passos (página 11 do PDF).
- **Compras da semana:** os quatro grupos (página 12), com caixas de marcar guardadas no aparelho e "Desmarcar tudo".
- **Dicas:** molho de iogurte, lentilha no lugar do feijão, pesar na primeira semana, o que fazer se houver inchaço e o aviso final do PDF (estimativas, não prescrição, e quando procurar atendimento).

### No Hoje

Cartão "Próxima refeição" depois da água: foto pequena, refeição, nome e "Comi". Tocar no cartão abre Refeições. Some quando as quatro estão marcadas, e no primeiro acesso, como os outros cartões.

### O botão +

A folha do **+** passa a ter **+1 L** e **Gole** em cima, e embaixo **Comi** (a próxima refeição, pelo nome) e **Comi fora**. Ela substitui a folha de registro de uso.

### Navegação

A aba Refeições aparece no menu do celular e na barra lateral. Jornada e Ajustes continuam ocultos. Hoje o controle é pelo número da entrega (`DELIVERY`), que mostraria os três juntos; passa a ser por item.

### Fotos

As fotos recortadas em `mockups/food-real/itens/` são convertidas para WebP (lado maior de 384 px) e entram no app, só as que o cardápio usa. Carregam apenas nas telas que as mostram. As 9 opções de café e lanche têm foto própria de prato pronto, sem fruta; a fruta aparece ao lado. O prato de almoço e jantar é desenhado em CSS com as fotos dos alimentos, porque a foto do prato vazio ainda não existe.

## Números do cardápio

Café, lanche, proteínas, refeição rápida, frutas e semana pronta: valores do PDF. O que o PDF não traz, por item do prato:

| Item | kcal | Proteína (g) | ≈ Carbo (g) | ≈ Gordura (g) |
| --- | --- | --- | --- | --- |
| Frango 110 g | 179 (PDF) | 35 (PDF) | 0 | 3,5 |
| Patinho 100 g | 219 (PDF) | 36 (PDF) | 0 | 7,5 |
| Músculo 110 g | 213 (PDF) | 34 (PDF) | 0 | 7,5 |
| Lombo 100 g | 210 (PDF) | 36 (PDF) | 0 | 6,5 |
| Atum 130 g | 151 (PDF) | 34 (PDF) | 0 | 1,5 |
| 2 ovos + 60 g frango | 244 (PDF) | 32 (PDF) | 1 | 11 |
| Arroz 100 g | 128 | 2,5 | 28 | 0 |
| Batata 250 g | 130 | 3 | 30 | 0 |
| Macarrão 90 g | 135 | 4,5 | 27 | 1 |
| Cuscuz 120 g | 135 | 2,5 | 30 | 1 |
| Salada, feijão e azeite | 215 | 7 | 24 | 10,5 |

Prato = proteína + carboidrato + fixos. Com esses valores, os sete dias da semana pronta batem com a tabela do PDF com diferença de até 1 kcal e 0,5 g.

Carboidrato e gordura de café e lanche são do PDF. Na refeição rápida são estimados: ≈ 59 g e ≈ 5 g.

## Dados

Migration `0005_refeicoes.sql`, com RLS por dono, aviso em tempo real e inclusão em "Exportar" e "Apagar os dados".

| Tabela | Conteúdo |
| --- | --- |
| `meal_menus` | um registro por conta: versão e o cardápio inteiro em JSON (alimentos, opções, semana, metas, horários) |
| `meal_logs` | um por dia e refeição: escolha, nome, energia, proteína, carboidrato, gordura, origem (cardápio, fora ou rápida) e hora em que foi comida (vazia se só trocada) |

O cardápio de base fica num arquivo de dados, separado das telas, e é gravado na conta na primeira visita. O registro do dia copia os valores: mudar o cardápio depois não muda o passado.

## Código

Funcionalidade nova, `features/nutrition`, nas quatro camadas. Regras puras no domínio (montar o prato, somar o dia, qual é a próxima, sugestão do dia). A água chega à tela de Refeições por uma porta ligada em `app/`, e o Hoje recebe o cartão de refeição do mesmo jeito: uma funcionalidade não importa as telas da outra. A tela responde na hora e volta atrás se não gravar.

O JavaScript inicial está em 176,7 de 180 kB. A tela, a Cozinha, as folhas, o cardápio e, se preciso, o cartão do Hoje carregam sob demanda.

## Abordagens consideradas

| Decisão | Escolhida | Descartada |
| --- | --- | --- |
| Tela do dia | próxima em destaque: foto grande, uma ação | lista (fotos pequenas); grade (nomes quebram, pratos pequenos) |
| Onde fica o cardápio | um registro JSON por conta: simples e editável depois | sete tabelas do desenho geral (muito SQL sem edição ainda); fixo no código (não personaliza) |
| Fora do cardápio | "comi fora" com texto e valores opcionais | só o cardápio (dia parece incompleto); montar com alimentos (o PDF não traz os valores) |
| Dados de "A reduzir" | apagar de vez, escolha do dono | só esconder: deixaria tabela e código mortos |

## Verificação

- **Unidade:** os sete dias da semana pronta contra o PDF (folga de 5 kcal e 2 g); total do prato; próxima refeição, inclusive pulada e dia completo; troca de fruta; "comi fora" sem valores; virada do dia.
- **Banco:** outra conta e `anon` sem acesso; uma refeição por dia e horário; `0004` apaga só o que é de "A reduzir" e mantém hábitos, essenciais e marcas.
- `pnpm build` com JavaScript inicial de até 180 kB; regras de arquitetura.
- **Manual:** 360 px e desktop, claro e escuro, voltar e arrastar em cada folha.

## Publicação

Exporte os dados se quiser guardar o histórico. Aplique `0004` e `0005` no Supabase remoto e publique o app **logo em seguida**: entre uma coisa e outra, o app antigo mostra erro no Hoje.

## Decisões minhas, para conferir

1. A sugestão de cada refeição vem pronta da semana; "Semana pronta" vira consulta e "Voltar às sugestões", em vez do botão de preencher o dia.
2. A próxima é a primeira não marcada; tocar numa linha a leva para o destaque.
3. Refeição rápida no fim de cada folha de troca.
4. Cartão da refeição no Hoje entre água e sono.
5. Caixas da lista de compras guardadas só no aparelho.
6. Proteína com meta única de 145 g.

## A critério de quem constrói

Nomes de componentes, formato do JSON do cardápio, formato das funções do repositório, curvas de animação e o desenho provisório do prato.
