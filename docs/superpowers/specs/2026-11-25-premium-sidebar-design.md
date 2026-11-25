# Sidebar premium do Ozma

## Intenção

Refinar o shell de navegação para que a sidebar do Ozma pareça deliberada, legível e consistente nos estados expandido, recolhido, claro, escuro e móvel. O usuário pediu explicitamente execução nesta sessão depois de solicitar inicialmente apenas uma avaliação.

## Objetivos

- Mostrar o lockup horizontal SVG sensível ao tema expandido e o brandmark SVG sensível ao tema recolhido, com transição coordenada com a largura.
- Manter ícones, rótulos e títulos de grupo quando expandido; no recolhido, mostrar ícones com tooltips e separadores discretos.
- Reproduzir a estrutura Tavvi: manter apenas a marca no cabeçalho da sidebar e colocar o controle de recolher/expandir junto ao cabeçalho do conteúdo, com tooltip que indica Ctrl+B ou ⌘B.
- No desktop, abrir a conta em um popover modal com backdrop que escurece e desfoca o restante da tela; no móvel, preservar o drawer atual.
- Substituir o ícone de usuário por Avatar com iniciais e usar a cor de texto da navegação.
- Ao navegar, apresentar feedback pendente à direita do rótulo quando disponível e impedir ativação repetida enquanto a transição está pendente.
- Respeitar movimento reduzido, navegação por teclado, foco, tema e estados ativos existentes.

## Fora de escopo

- Alterar rotas, permissões, identidade visual base, atalhos existentes, a dock móvel ou conteúdo das páginas.
- Adicionar dependências ou infraestrutura de navegação global.
- Criar ou executar testes, typecheck, lint, build ou comandos Git; proibidos pelas instruções do projeto.

## Abordagens consideradas

1. **Compor o shell existente (escolhida):** usar os SVGs, sidebar, Avatar, Popover, Tooltip, Spinner e Sheet existentes, fazendo ajustes locais no AppShell e pequenos estilos. Menor risco e preserva os padrões Ozma.
2. **Substituir o sistema de sidebar ou adotar outra biblioteca:** amplia escopo e ameaça compatibilidade com o Sheet/dock e APIs atuais.
3. **Criar um overlay de conta independente:** duplicaria primitive e tratamento de foco/backdrop que Base UI já fornece.

## Design

O cabeçalho da sidebar seguirá `AdminBrand` do Tavvi: um único link de marca com renderização condicional entre lockup horizontal e brandmark a partir do estado `useSidebar`. A própria sidebar controla sua largura; o componente não sobrepõe SVGs nem usa posicionamento absoluto. O trigger ficará ao lado do título do conteúdo, como nos cabeçalhos Tavvi, e não dividirá a largura reduzida com o logo. Os rótulos recolhidos usarão `sr-only`/`hidden` conforme os exemplos Tavvi, sem manter texto invisível ocupando o layout. O separador de grupo recolhido será curto, centralizado e de baixo contraste.

O perfil seguirá a geometria de `AdminAccountMenu`/`PanelAccountMenu`: trigger único em botão de largura total expandido e botão 32×32 centralizado no colapso, com o texto efetivamente oculto. O Ozma manterá o Avatar com iniciais e seu Popover modal com backdrop; o conteúdo de aparência e logout será compartilhado com o drawer de conta móvel.

Cada Link de navegação usará `useLinkStatus` de `next/link`, conforme a documentação Next instalada. Quando pendente, o item terá `aria-disabled`, bloqueio de interação e spinner em espaço estável à direita. Navegações instantâneas pré-carregadas podem não exibir spinner, comportamento esperado da API. O indicador permanece limitado ao estado real de navegação.

## Restrições e chamadas do implementador

- Usar apenas primitives e dependências já instaladas.
- Manter o atalho da sidebar definido como `b` com Ctrl/Meta no provider.
- Exibir `Ctrl+B` no Windows/Linux e `⌘B` no macOS.
- Respeitar `prefers-reduced-motion` em transições próprias.
- Sem verificações automatizadas: instrução explícita do repositório proíbe testes, typecheck, lint e build.
