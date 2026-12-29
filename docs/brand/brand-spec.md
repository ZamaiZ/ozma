# Ozma: marca na identidade Névoa

## Desenho

- **Símbolo:** anel aberto com um Z, viewBox 64. Anel de raio 25, traço 7, tracejado `127 30`, rotação −45°. Z `M17 24.5 H47 L17 39.5 H47`, rotação −35°, pontas e cantos arredondados. O Z não toca o anel.
- **Símbolo pequeno (até 32 px):** traço 5,5 e Z `M20 24 H44 L20 40 H44`. Usado nos favicons.
- **Nome:** `ozma` minúsculo desenhado em curvas (202×54), sem fonte.
- **Lockups:** horizontal (270×64) em cabeçalhos; vertical (202×138) em composições centralizadas; símbolo sozinho em navegação compacta.

Fonte única da geometria e das cores: `src/shared/brand/geometry.ts`.

## Variantes

| Variante | Símbolo | Nome | Uso |
| --- | --- | --- | --- |
| light | `#1d7357` | `#112820` | fundo claro |
| dark | `#95e0bd` | `#e4f4ec` | fundo escuro |
| inverse | `#08100e` | `#08100e` | fundo menta ou pastel |
| green | `#eaf4ee` | `#eaf4ee` | fundo verde |
| mono-black | `#000000` | `#000000` | uma cor |
| mono-white | `#ffffff` | `#ffffff` | uma cor |

## Ícones de app

`verde` (`#1d7357` + `#eaf4ee`) é o principal: PWA, iPhone, favicon. `clara` (`#eaf4ee` + `#1d7357`) e `noite` (`#08100e` + `#95e0bd`) ficam no catálogo. Fundo cheio, sem cantos arredondados, exceto nos favicons.

## Aplicação

Preserve a proporção. Não estique, rotacione, nem aplique sombra ou gradiente. Área de proteção: 1/8 da altura do símbolo.

## Arquivos

Tudo é gerado por `node tools/build-icons.ts` em `public/img/brand/`, mais `public/favicon.ico` e `public/favicon.svg`. Não edite os arquivos gerados: a pasta `public/img/brand/` é apagada a cada geração.
