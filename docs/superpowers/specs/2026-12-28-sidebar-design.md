# Barra lateral "Quieta" com costura: documento de design

Data: 2026-12-28. Mockup: [`../mockups/sidebar.html`](../mockups/sidebar.html), direção **A** com alça **3**.

## Intenção

A barra lateral do computador fica mais sóbria, limpa e hierárquica. O perfil vira um popover e o tema passa a ter só claro e escuro, como nos outros apps (referência: `../wishlist`).

## Fora do escopo

- Menu flutuante do celular (o *dock*).
- Outras telas, rotas novas ou itens de entregas futuras.
- Tokens de cor, fonte e a névoa de fundo.

## Abordagens consideradas

| Abordagem | Troca | Escolha |
| --- | --- | --- |
| **A · Quieta**: sem painel, fio de divisa, grupos, perfil no rodapé | A mais sóbria; usa menos vidro | **Escolhida** |
| B · Flutuante: painel de vidro solto, itens em pílula | Próxima do dock; ocupa e pesa mais | Descartada |
| C · Índice: perfil no topo, dois níveis de item | Hierarquia mais forte; mais densa | Descartada |

Alças: anel pontilhado, cápsula e **costura** (escolhida, a mais sutil).

## Desenho

### Barra

- Fundo transparente, para a névoa passar por trás, e um fio de 1 px na divisa.
- Largura de 236 px aberta e 68 px recolhida, com transição curta.
- Marca (anéis e "OZMA") no topo, levando a `/`.
- Grupos com rótulo pequeno em caixa alta: **Dia** (Hoje, Treino, Refeições, Jornada) e **Gestão** (Planos, Pausa, Catálogo, Ajustes). Só aparece o que já foi entregue, e grupo vazio some com o rótulo.
- Item atual: texto em tinta, ícone na cor primária e um traço de 2 px na borda esquerda, sem pílula.
- Recolhida: só ícones, divisores no lugar dos rótulos e dica ao passar o mouse ou focar.
- "Conta", "Sair", "Recolher" e o seletor de tema saem da lista e do rodapé.

### Costura (recolher e expandir)

- Linha pontilhada esmaecida no meio da divisa, com uma conta de vidro de 22 px.
- Ao passar o mouse ou focar, a linha se estende pela altura toda e a conta mostra a seta.
- É um botão com área de toque maior que o desenho, `aria-expanded` e nome "Recolher menu" ou "Expandir menu". `Ctrl+B` continua valendo, e a escolha continua salva no aparelho.

### Perfil

- Rodapé: avatar, nome do perfil (sem nome, o e-mail) e e-mail. Recolhida, só o avatar.
- O popover abre para cima (recolhida, para o lado) com: identificação, **Tema** (interruptor sol e lua, atalho `Ctrl+Alt+T`), **Conta e dados**, **Alterar senha** e **Sair**.
- "Alterar senha" abre o mesmo painel de troca de senha que a tela Conta usa.
- Fecha com clique fora, `Esc` (o foco volta ao perfil), voltar do navegador e troca de tela.

### Tema

- A escolha é só `light` ou `dark`. Sem escolha salva, o app segue o aparelho; um `system` salvo antes é tratado do mesmo jeito.
- O interruptor substitui o seletor de três opções no popover, no menu do avatar no celular e na tela Conta.
- A revelação circular e o `Ctrl+Alt+T` continuam.
- O documento de design do app (seções 9 e 10) passa a dizer "claro e escuro".

## Como conferir

- `pnpm test` e `pnpm build` passam.
- No navegador, nos dois temas: aberta, recolhida, popover nos dois estados, e tudo alcançável só pelo teclado.
- Com movimento reduzido, nada desliza.

## A critério de quem constrói

Divisão em componentes, curvas e durações das animações, e o ajuste fino de opacidades, mantendo o contraste legível.
