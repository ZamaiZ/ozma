# Skeleton com gradiente difuso — design

## Intenção

Substituir o bloco cinza pulsante do componente `Skeleton` por uma superfície de loading com uma luz difusa em movimento que acompanha o tema global do app. O tema escuro recebe a versão mais expressiva; no claro, o efeito permanece discreto.

## Objetivos

- Manter dimensões, formato e uso atual dos placeholders.
- Fazer o loading parecer parte da identidade visual Ozma, usando os tokens minerais e lima com baixa intensidade.
- Deixar a animação suave e legível, sem competir com o conteúdo da tela.
- Respeitar `prefers-reduced-motion`, mantendo uma versão estática do gradiente.

## Fora de escopo

- Alterar a estrutura da sidebar existente ou sua largura aleatória.
- Adicionar dependências, estado React ou animação baseada em JavaScript.
- Aplicar blur à forma inteira a ponto de apagar sua silhueta.
- Criar uma nova rota ou um sistema de demonstração interativo.

## Abordagens consideradas

1. **Shimmer linear:** simples, mas convencional e pouco próximo da luz difusa solicitada.
2. **Blur na forma inteira:** mais chamativo, porém enfraquece o contorno que comunica o formato do conteúdo.
3. **Gradiente difuso dentro da forma — escolhida:** conserva a silhueta e move uma luz suave dentro dos limites do skeleton. Eduardo escolheu esta direção e destacou o tema escuro, mantendo a adaptação ao tema global.

## Direção visual e comportamento

- Trocar `animate-pulse` e `bg-muted` por uma base tonal suave e uma camada decorativa de gradiente difuso.
- Recortar a camada ao formato existente e deslocar a luz continuamente para a direita em `0.8s`, sem padrão espiral, inversão, pausa ou reflow. O gradiente repetido deve manter a emenda invisível entre ciclos.
- No tema claro, usar contraste baixo e tons minerais discretos. No escuro, aumentar a luminosidade e o deslocamento da luz, com um acento lima controlado sobre a base mineral.
- Usar movimento contínuo e lento. Com movimento reduzido, interromper a animação e manter a composição estática.
- Preservar `data-slot`, `className`, demais propriedades e a API pública do componente.

## Arquivos previstos

- `components/ui/skeleton.tsx`: aplicar as classes do CSS Module preservando a API pública.
- `components/ui/skeleton.module.css`: manter isolados os tokens, o fluxo contínuo de luz e o comportamento de movimento reduzido.
- `components/catalog/catalog-view.tsx`: incluir uma prévia compacta do skeleton na tela `/admin`.
- `components/catalog/admin-skeleton-preview.module.css`: manter isolado o layout responsivo e a aparência da prévia, sempre acompanhando o tema global.
- `app/globals.css`: remover regras específicas do skeleton e da prévia; manter apenas estilos realmente globais.

## Exemplo no admin

Adicionar à página administrativa uma prévia visual visível e somente de apresentação, com uma pequena estrutura de catálogo em carregamento. A superfície de demonstração acompanha o tema global, para que o exemplo mostre o efeito nos modos claro e escuro. O bloco deve ser responsivo, identificado como exemplo e não deve alterar a gestão do catálogo.

## Restrições e revisão

- Seguir os tokens já definidos em `app/globals.css`; não introduzir cores fora da paleta do produto sem necessidade.
- Não executar `git`, `typecheck`, `build`, `lint` ou `test`, conforme as instruções do projeto. Não adicionar testes.
- Revisar a implementação e confirmar que os formatos continuam controlados por `className`, que o tema escuro tem destaque sem saturação excessiva e que não há CSS específico desses componentes no arquivo global.
