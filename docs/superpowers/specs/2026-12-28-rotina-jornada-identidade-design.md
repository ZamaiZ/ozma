# Ozma: Hoje, Pausa, Jornada e nova identidade

Spec de design · 28/12/2026 · Status: para revisão

## 0. Regras de execução (Claude Code)

Leia antes de tocar em qualquer arquivo:

1. `AGENTS.md`, `.cursor/rules/interface-guidelines.mdc`, `docs/architecture.md`
2. `docs/private/contexto-pessoal.md` (contexto do usuário, fora do git)
3. Os guias em `node_modules/next/dist/docs/` para cada API do Next usada

Regras:

- Uma fase por vez. Ao terminar, pare e reporte.
- **Não** rode git, testes nem build. **Não** publique.
- Única verificação: `pnpm typecheck` (`tsc --noEmit`). `supabase/functions` está fora do `tsconfig`: revise Edge Functions à mão.
- Há alterações não commitadas na árvore. Não reverta nem sobrescreva o que não for da tarefa.
- Escreva migrations, mas não aplique no banco remoto. O usuário aplica pelo SQL Editor.
- Dependência nova só com autorização.
- **Nada do contexto pessoal entra em código, seed, migration, comentário ou log.** Itens, gatilhos e respostas são cadastrados pela interface.

## 1. Objetivo

Levar o Ozma de app de treino a um sistema pessoal de rotina, com três perguntas:

| Pergunta | Módulo |
| --- | --- |
| O que faço hoje? | Hoje |
| Bateu vontade, e agora? | Pausa |
| Estou indo para onde? | Jornada |

**Sucesso é uso, não telas:** registro em pelo menos 5 de cada 7 dias; marcar um item em 1 toque; registrar um uso em até 3 toques; fechar o dia em menos de 1 minuto.

**Fora do escopo:** social, pontos e medalhas, calorias ou peso, chat com IA, módulo financeiro, app nativo, modo offline nos módulos novos.

## 2. O usuário e o que isso exige do design

| Realidade | Consequência |
| --- | --- |
| Usa no celular, muitas vezes à noite e com pouca energia | Um toque para o comum, escuro confortável |
| Tendência a tudo ou nada | Mínimos pequenos, sem streak que zera |
| A decisão acontece antes do ato, muitas vezes numa mensagem | Pausa com resposta pronta para copiar |
| Constrói muito e vende pouco | Bloco de foco pergunta o que saiu dele |
| Dados delicados | Discreto por padrão |

## 3. Princípios

1. **Hoje primeiro.** A home é a ação do dia.
2. **No máximo 3 essenciais.** O resto é bônus.
3. **Deslize é dado.** Sem vermelho, sem bronca, sem "você perdeu".
4. **Calmo.** Sem confete, sem gamificação.
5. **Discreto.** Nada sensível em notificação, URL ou título de aba.
6. **Plano.** Borda no lugar de sombra, um acento por tela.

## 4. Diagnóstico do app atual

- **Verde em toda parte:** `app/styles/tokens.css`, e cores fixas em `app/layout.tsx`, `app/manifest.ts`, `components/theme/theme-provider.tsx`, `theme-selector.module.css`, `auth-shell.module.css`, `components/brand/OzmaLogo.tsx` e nos ícones de `public/brand/`.
- **Escala grande:** títulos de até 5,25rem (auth, home-screen), 4,8rem (training) e 4,5rem (workouts); dock de 76px com raio 26px e botão central de 56px; padding de página até 44px; largura máxima 1600px.
- **Comportamento próprio:** `training.module.css` redefine o mesmo título (`.heroCopy h1`) em vários pontos; `workouts.module.css` passa de 2.500 linhas.
- **Ícones misturados:** o shell usa Lucide e Font Awesome; a regra do repo pede `react-icons/fa6`.
- **Home vazia:** `app/page.tsx` só tem o cabeçalho. É onde nasce o Hoje.

## 5. Identidade: Grafite e Íris

Neutros quentes, um único acento índigo suave. Nenhum verde, inclusive em "sucesso".

### 5.1 Tokens (substituem os valores atuais, mesmos nomes)

```css
:root {
  --radius: 0.5rem;
  --background: #F7F6F3;  --foreground: #17171A;
  --card: #FFFFFF;        --card-foreground: #17171A;
  --popover: #FFFFFF;     --popover-foreground: #17171A;
  --primary: #4B47A8;     --primary-foreground: #FFFFFF;
  --secondary: #ECEBF6;   --secondary-foreground: #322F75;
  --muted: #EFEEEA;       --muted-foreground: #63626A;
  --accent: #EDECE8;      --accent-foreground: #17171A;
  --destructive: #B42335; --destructive-foreground: #FFFFFF;
  --border: #E5E3DD;      --input: #85838C;  --ring: #4B47A8;
  --success: #2D628C;     --success-surface: #E4EEF6; --success-text: #214A6B;
  --warning: #8A5210;     --warning-surface: #FBF0DD; --warning-text: #6F410C;
  --selected: #ECEBF6;    --selected-foreground: #322F75;
  --control-surface: #FFFFFF;
  --chart-1: #4B47A8; --chart-2: #A65917; --chart-3: #2D628C; --chart-4: #A8475C; --chart-5: #63626A;
}
.dark {
  --background: #0E0E11;  --foreground: #ECEBE8;
  --card: #17171B;        --card-foreground: #ECEBE8;
  --popover: #1B1B20;     --popover-foreground: #ECEBE8;
  --primary: #A8A4F4;     --primary-foreground: #16143D;
  --secondary: #242333;   --secondary-foreground: #DEDCFA;
  --muted: #1F1F25;       --muted-foreground: #9E9CA7;
  --accent: #24242B;      --accent-foreground: #ECEBE8;
  --destructive: #FF8290; --destructive-foreground: #0E0E11;
  --border: #2A2A31;      --input: #6F6D7A;  --ring: #A8A4F4;
  --success: #8FC3E6;     --success-surface: #1B2C39; --success-text: #B9DCF2;
  --warning: #E6B272;     --warning-surface: #38291A; --warning-text: #F4D2A6;
  --selected: #242333;    --selected-foreground: #DEDCFA;
  --control-surface: #17171B;
  --chart-1: #A8A4F4; --chart-2: #FFB86C; --chart-3: #8FC3E6; --chart-4: #F29BAB; --chart-5: #9E9CA7;
}
```

- Tokens `sidebar-*` espelham `background`, `foreground`, `primary`, `secondary` e `border`.
- `--brand-lime` e `--brand-mineral`: viram apelidos de `--primary` na fase 1 e saem na fase 4.
- `--info*` permanece.
- Contraste calculado para os pares principais: texto ≥ 4,5:1, borda de campo ≥ 3:1.
- Logo: mudam só as cores (claro `#4B47A8`/`#17171A`, escuro `#A8A4F4`/`#ECEBE8`). A geometria fica.

### 5.2 Escala

| Uso | Tamanho / peso |
| --- | --- |
| Legenda | 12px / 500 |
| Corpo | 14px / 450 |
| Seção | 13px / 600, muted |
| Título de tela | 20px mobile, 22px desktop / 650 |
| Número em destaque | 24px / 650, tabular |
| Cronômetro (Pausa, descanso) | até 48px |

- Nada acima de 24px fora de cronômetro.
- Campos com 16px no mobile (evita zoom no iOS).
- Espaços: 4, 8, 12, 16, 24, 32.
- Página: 16px mobile, 24px desktop. Telas de produto com `max-width: 720px`.
- Raios: 8px controles, 12px cartões, pílula em chips.
- Sombra só em overlay.
- Controles de 36px no desktop; alvo de toque de 44px no mobile.
- Ícones `fa6`, 16px (20px no dock).
- Motion: `RevealGroup` e `tokens.ts` existentes; 150 a 220ms; respeitar movimento reduzido.

## 6. Navegação

Dock mobile de 56px, rótulos de 11px:

```
  Hoje    Treinar    ( Pausa )    Jornada    Menu
```

- **Pausa** no centro: sempre a um toque.
- **Menu:** Planos, Ajustes, Conta e aparência, Administração.
- Desktop: a sidebar atual, com os mesmos itens.

## 7. Telas

### 7.1 Hoje (`/`)

```
Seg, 28 dez                                  ⚙
Dia 1 de 90 · Mês 1: corte e limpeza

ESSENCIAIS                               1 de 3
 ○  Acordar no horário                  07:30
 ○  Bloco de foco · 90 min          [Iniciar]
 ●  Celular fora do quarto              23:00

MANHÃ
 ○  Café da manhã
TARDE
 ○  Treino                          [Treinar]
NOITE
 ○  Jantar

USO DE HOJE
 [ Item A · 0 ]  [ Item B · 1 ]  [ + ]

[ Fechar o dia ]
```

(Nomes ilustrativos.)

- Marcar é otimista, com "Desfazer" no toast.
- O dia vira às **04:00**, fuso `America/Sao_Paulo`.
- Item de treino marca sozinho quando há sessão concluída no dia (composição em `app/_composition`, sem uma feature importar a outra).
- Se ontem não fechou, uma linha discreta: "Ontem ficou em aberto. Hoje, só os essenciais."
- Vazio: onboarding de 3 passos (essenciais, o que reduzir, horários).
- Carregando: skeleton. Erro: inline, com "Tentar de novo".

**Bloco de foco:** cronômetro que sobrevive a recarregar (guarda o horário final). Ao terminar, pergunta **"O que saiu daqui?"**: Cobrança, Proposta, Candidatura, Currículo/portfólio, Só construí, Nada. A Jornada mostra quantos blocos geraram contato com alguém.

### 7.2 Registrar uso (sheet)

Toque no chip, depois "O que veio antes?": Mensagem, Encontro, Sozinho em casa, Tédio, Ansiedade, Cansaço, Outro. Nota opcional. Salvar.

### 7.3 Pausa (`/pausa`)

1. **O quê e quão forte:** item e intensidade de 1 a 5.
2. **Seu plano:** o "se, então" do gatilho, com **[Copiar resposta]** para colar na conversa.
3. **10 minutos:** cronômetro, respiração visual suave, "Sua razão" em uma frase escrita por você.
4. **Como foi:** "Passou" ou "Usei". As duas salvam e agradecem o registro no mesmo tom.

Rodapé fixo e discreto: "Precisa falar com alguém? CVV 188" (`tel:188`).

### 7.4 Planos "se, então" (`/pausa/planos`)

Lista editável: quando (situação), então (ação), resposta pronta (opcional).

### 7.5 Fechar o dia (sheet)

- Essenciais e usos já preenchidos.
- "O que veio antes dos momentos difíceis?"
- "Amanhã, a primeira coisa é…" (aparece no topo do Hoje seguinte)
- Tempo de tela hoje, opcional: o total copiado do celular (o app web não consegue ler esse número). A Jornada mostra a tendência.

### 7.6 Jornada (`/jornada`)

- Ciclo de 90 dias: Mês 1 corte e limpeza, Mês 2 construção, Mês 3 expansão.
- Métricas: dias registrados, dias cumpridos, **voltas**, pausas que passaram, blocos com contato.
- Grade dos últimos 30 dias, tons de índigo.
- Revisões nos dias 15, 30, 45, 60, 75 e 90 (a primeira em 11/01/2027).
- Diagnóstico inicial: onde estou (financeiro, emocional, físico, o que faço, o que finjo, o que adio), onde deveria estar, o que aconteceu (escolhas, padrões, sabotagem, fraquezas, o que deixei de fazer).

Definições:

- **Dia cumprido:** todos os essenciais vigentes marcados.
- **Volta:** dia cumprido logo após um não cumprido.

### 7.7 Revisão (`/jornada/revisao/[dia]`)

Resumo automático do período e três perguntas do caderno:

1. O que fiz que me aproxima da vida que quero?
2. Onde fui fraco?
3. O que vou ajustar hoje e amanhã?

### 7.8 Ajustes (`/ajustes`)

Itens (criar, editar, ordenar, escolher essenciais), horários, lembretes, exportar JSON, apagar meus dados.

**Discreto por padrão:** item a reduzir exige apelido, e as telas mostram só o apelido. O nome aparece apenas em Ajustes.

### 7.9 Alimento (`/alimento`), fase 2b

Fila própria de vídeos, para assistir sem o feed do YouTube.

- Colar o link; título e canal vêm do oEmbed do YouTube, sem chave de API.
- Tema digitado pelo usuário; nenhum tema fixo no código.
- Assistir dentro do Ozma (`youtube-nocookie.com`) e anotar "o que ficou".
- Uma linha no Hoje e uma entrada no Menu. A Jornada mostra o que foi visto por tema.

## 8. Dados

Uma migration por fase (fase 1: `supabase/migrations/20261228000000_routine_core.sql`, que já inclui `journey_cycles`). O SQL completo está no plano. Não alterar as existentes.

```sql
routine_items        (id uuid pk, owner_id uuid, kind text check (kind in ('do','reduce')),
                      title text, nickname text, block text check (block in ('morning','afternoon','night')),
                      time_of_day time, position int, active boolean, created_at timestamptz)
routine_essentials   (id uuid pk, owner_id uuid, item_id uuid, valid_from date, valid_until date)
routine_checkins     (id uuid pk, owner_id uuid, item_id uuid, local_date date,
                      minutes int, outcome_tag text, created_at timestamptz,
                      unique (item_id, local_date))
urge_events          (id uuid pk, owner_id uuid, item_id uuid, local_date date, occurred_at timestamptz,
                      source text check (source in ('log','pause')),
                      outcome text check (outcome in ('passed','used')),
                      trigger_tag text, intensity smallint check (intensity between 1 and 5), note text)
trigger_plans        (id uuid pk, owner_id uuid, trigger_tag text, when_text text,
                      then_text text, reply_text text, position int)
day_closures         (owner_id uuid, local_date date, before_text text, first_tomorrow text,
                      screen_minutes int, closed_at timestamptz, primary key (owner_id, local_date))
journey_cycles       (id uuid pk, owner_id uuid, started_on date, length_days int default 90)
journey_entries      (cycle_id uuid, owner_id uuid, day_mark smallint, field text, body text,
                      updated_at timestamptz, primary key (cycle_id, day_mark, field))  -- 0 = diagnóstico
reminders            (id uuid pk, owner_id uuid, kind text, time_local time,
                      timezone text default 'America/Sao_Paulo', enabled boolean,
                      last_sent_on date, locked_until timestamptz)
```

- RLS em todas: `owner_id = auth.uid()`. Sem leitura por admin, sem `anon`.
- Chaves estrangeiras compostas ou checagem que impeça referenciar item de outro dono.
- Trigger limitando a 3 essenciais vigentes. Trocar essencial fecha o período e abre outro, para o histórico não mudar.

## 9. Arquitetura

```
features/routine/{application,infrastructure/supabase,presentation,validation}
features/journey/{application,infrastructure/supabase,presentation,validation}
app/_composition/{routine,journey}.ts
app/actions/{routine,journey}.ts
app/{page,pausa,jornada,ajustes}
```

- Leitura em Server Components, escrita em Server Actions, validação com zod na borda.
- `presentation → application ← infrastructure`, como em `docs/architecture.md`.
- Cada action confere a sessão.
- CSS Modules por feature; reaproveitar `components/ui`.
- Atualizar `docs/architecture.md`.

## 10. Lembretes

- Reaproveitar as inscrições de `workout_push_subscriptions`. Mover a parte genérica da inscrição para `infrastructure/push/`.
- RPC `routine_push_claim` (só `service_role`), Edge Function `routine-push-dispatch`, cron a cada minuto, segredo próprio.
- `public/sw.js`: separar por `data.kind`. Lembrete de rotina não mostra "Encerrar alarme", não insiste e abre `data.path`. Treino continua igual.
- Texto sempre genérico: "Ozma · Hora de fechar o dia". Nunca nome de item.
- Padrões editáveis: 07:30, 14:00 e 22:30.

## 11. Fases e aceite

| Fase | Prazo | Entrega |
| --- | --- | --- |
| 1 | 03/01 | Tokens, cores fixas, shell e dock; tabelas; Hoje; registrar uso; fechar o dia; itens em Ajustes |
| 2 | 07/01 | Pausa, planos, lembretes |
| 2b | depois da 2, antes da 3 | Alimento: fila de vídeos sem feed (seção 7.9) |
| 3 | 10/01 | Jornada, diagnóstico, revisões, histórico |
| 4 | só com o portão | Redesenho de treino, planos, auth e admin; ícones PNG |

**Portão da fase 4:** pelo menos 10 dos últimos 14 dias registrados.

**Aceite da fase 1**

- `pnpm typecheck` limpo
- Nenhum verde nas telas novas e no shell, em claro e escuro
- Marcar em 1 toque; uso em até 3
- Quarto essencial é recusado
- Recarregar mantém o estado
- Outra conta não vê nada
- 360px de largura sem rolagem horizontal
- Teclado e leitor de tela percorrem o Hoje

**Fase 4:** só visual. Nenhuma mudança de comportamento em execução de treino, offline ou alarmes.

**Depois de cada fase (manual):** aplicar a migration no SQL Editor, rodar `pnpm dev`, percorrer o aceite no celular. Atenção: o app local usa o banco remoto se o `.env.local` apontar para ele.

## 12. Execução

Plano, protocolo de perguntas e prompt inicial: [`../plans/2026-12-28-rotina-jornada-identidade.md`](../plans/2026-12-28-rotina-jornada-identidade.md).
