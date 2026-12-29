# Água e sono na tela Hoje (desenho)

Data: 29/12/2026 · Status: para aprovação

Complementa as seções 11.5, 12 e 13 de [`2026-12-28-ozma-v2-design.md`](2026-12-28-ozma-v2-design.md). É a segunda etapa da Entrega 2.

## Intenção

Registrar água com um toque e a noite de sono com dois, direto na tela Hoje, sem abrir outra tela.

**Sucesso:** somar uma garrafa em 1 toque; "Fui dormir" e "Acordei" em 1 toque cada; a água à vista sem rolar em 360 px.

## Fora desta etapa

Lembretes, tela de Ajustes, passos de água e sono no primeiro acesso, gráficos e histórico, cochilos, uso sem rede e as fotos dos alimentos.

**Fracasso:** vermelho ou bronca por meta não batida, confete, água ou sono contando no anel dos essenciais, hábitos sumindo porque água ou sono falharam.

## Ordem no Hoje

```
Essenciais
Água        ▮ ▮ ▯ ▯   2,1 de 4 L
Sono        🌙 21:12 ───── ☀ 05:05   7 h 53
Sugeridos
A reduzir
```

No primeiro acesso, água e sono ficam ocultos, como os outros cartões.

## Água

- O cartão mostra as garrafas que cabem na meta (4 L em garrafas de 1 L = quatro). Se a divisão não for exata, arredonda para cima.
- Tocar numa garrafa que não está cheia, ou em **+1 L**, soma uma garrafa. **Gole** soma 100 ml e enche um pouco a próxima. **Desfazer** tira o último lançamento do dia mostrado.
- Passou da meta: aparece mais uma garrafa e o texto "+0,5 L além", em cor neutra.
- "Ajustar", no cartão: meta, tamanho da garrafa e do gole. Mudar isso não altera o que já foi lançado.
- Hoje e ontem aceitam lançamento. O dia vira às 04:00.
- **Desenho da garrafa:** a foto da garrafa cheia recortada de baixo para cima sobre a foto da vazia (folha 7). Enquanto as fotos não chegam, uma garrafa em SVG faz o mesmo papel.

## Sono

- **Fui dormir** grava a hora e deixa a noite em aberto. **Acordei** fecha a noite e mostra as horas dormidas.
- A noite pertence à data do calendário (America/Sao_Paulo) em que se acorda.
- **Botão principal:** "Acordei" se há noite em aberto, ou se é de manhã (04:00 às 15:00) e a noite de hoje não foi registrada. Nos outros casos, "Fui dormir". O outro continua disponível.
- Tocar nas horas abre a edição. A hora de dormir maior que a de acordar é entendida como do dia anterior.
- Uma noite dura de 1 minuto a 18 horas. Um "Fui dormir" sem "Acordei" vence em 18 horas e é substituído.
- Os horários alvo começam vazios ("Definir horários") e são preenchidos pela tela.
- Em "Ontem", o cartão mostra a noite daquela data e só permite editar.

## O botão +

A folha do **+** passa a ter **+1 L** e **Gole** em cima e o registro de uso embaixo. Registrar um uso continua em três toques.

## Dados

Migration nova `0003_agua_sono.sql`, com RLS por dono, aviso em tempo real e inclusão em "Exportar" e "Apagar os dados".

| Tabela | Conteúdo |
| --- | --- |
| `water_logs` | dia, `amount_ml` (1 a 5000), `goal_ml` vigente no lançamento, criado em |
| `sleep_logs` | noite (vazia enquanto aberta), `slept_at`, `woke_at`; uma noite por data e uma em aberto por conta |
| `settings` (colunas novas) | `water_goal_ml` 4000, `water_bottle_ml` 1000, `water_sip_ml` 100, `sleep_time`, `wake_time` |

A meta vai junto de cada lançamento para os "dias na meta" da Jornada não mudarem quando a meta mudar.

## Código

Dentro de `features/day`: regras puras em `domain/water.ts` e `domain/sleep.ts`, casos de uso e porta próprios, e um carregamento separado para cada cartão. A tela responde na hora e volta atrás se não gravar, como os hábitos. O JavaScript inicial está em 171,8 de 180 kB, então as folhas de ajuste e edição carregam sob demanda.

## Abordagens consideradas

| Decisão | Escolhida | Descartada |
| --- | --- | --- |
| Registro da água | uma linha por lançamento: desfazer e goles saem de graça | um total por dia: menos linhas, mas desfazer exige histórico |
| Visual | quatro garrafas: um toque cada, lidas de relance | uma garrafa grande até a meta: mais figura, contagem menos direta |
| Recorte da etapa | água e sono antes das refeições: chega cedo ao celular | junto com as refeições, ou a Entrega 2 inteira: demoram mais |

## Verificação

- Unidade: total e enchimento das garrafas, garrafa além da meta, desfazer, data da noite, hora de dormir do dia anterior, noite vencida.
- Banco: outra conta e `anon` sem acesso; só uma noite em aberto.
- `pnpm build` com JavaScript inicial de até 180 kB; regras de arquitetura.
- Manual: 360 px e desktop, claro e escuro, movimento reduzido.

## Publicação

A migration precisa ser aplicada no Supabase remoto **antes** de publicar o app novo.

## A critério de quem constrói

Nomes de componentes, formato das funções do repositório, curvas de animação e o desenho da garrafa provisória.
