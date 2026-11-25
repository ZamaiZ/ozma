# Plano de implementação: sidebar Ozma no padrão Tavvi

**Objetivo:** reproduzir no Ozma a geometria, a organização e os estados do sidebar desktop do Tavvi, preservando a marca, as rotas e as permissões do Ozma.

**Referência:** `C:/Users/Eduardo Zamai/Documents/tavvi-app/features/panel/shell/components/panel-app-shell.tsx` e `components/ui/sidebar.tsx` do Tavvi. O print anexado corresponde visualmente ao painel Tavvi; não há um segundo print disponível nesta conversa.

**Restrições:** não executar git, typecheck, build, lint ou testes; não criar testes; não adicionar dependências. Antes de alterar código Next.js, ler os guias relevantes em `node_modules/next/dist/docs/`.

## Diagnóstico

- Ambos usam sidebar inset recolhível, largura-base recolhida `3rem`, botões `32 × 32px` e ícones `16 × 16px`. No Tavvi, o `sidebar-inner` não recebe padding extra; `SidebarHeader`, `SidebarGroup` e `SidebarFooter` fornecem seu próprio `p-2`.
- Ozma acrescenta `padding: 12px 8px` ao `sidebar-inner`. Em colapso, o contêiner inset tem cerca de 50px internos, reduzidos a 34px pelo padding extra; o grupo adiciona 8px de cada lado e deixa cerca de 18px para um botão fixo de 32px. O `SidebarContent` usa `overflow-hidden` no colapso, o que pode cortar os botões. O mesmo padding reduz o espaço para marca e perfil. As medidas são uma análise estática, sujeita à confirmação no navegador.
- O Ozma agrupa cada item separadamente, usa `gap-px` e cria um separador exclusivo no colapso. O painel Tavvi agrupa itens por seção, usa `SidebarGroupContent`, espaçamento padrão `gap-1` no menu e oculta os títulos ao recolher, sem esse separador.
- Ozma oferece Início a todos e Exercícios aos administradores; Tavvi painel oferece Financeiro, Cardápio, Estoque, Identificadores, Chamados, Caixa, Feedbacks, Identidade, Contato, Equipe e Configurações. Não copiar rotas ou itens entre produtos.
- O ativo no Ozma usa igualdade exata de pathname e uma regra própria de borda, fundo e sombra; Tavvi usa `isActive`, `aria-current` e os estilos da primitive. Em subrotas, a igualdade exata pode não identificar Exercícios como ativo.
- A navegação do Ozma usa `pendingHref` próprio, que bloqueia todos os links até o pathname mudar; cancelamentos, falhas, novas abas ou navegações sem mudança de pathname podem deixar a navegação bloqueada. O documento anterior menciona `useLinkStatus`, mas o código atual não o utiliza.
- Nos dois projetos o provider escreve `sidebar_state`, mas não foi encontrado consumo desse cookie para inicializar o provider. No Ozma, Início e a área administrativa montam `AuthenticatedShell` em posições distintas, então uma troca entre essas áreas pode remontar o provider e restaurar o padrão expandido. Não presumir persistência só pela existência do cookie.
- O perfil no Tavvi usa dropdown; no Ozma, popover modal com backdrop. A dock móvel e o conteúdo da conta também são diferentes. Para a paridade visual do sidebar, manter as funcionalidades Ozma e não substituir esses fluxos sem necessidade.

## Abordagem

Preferir a composição existente do Tavvi e remover as customizações Ozma que disputam largura, alinhamento e espaçamento. Corrigir primeiro no shell do Ozma, evitando alterar globalmente a primitive. Copiar o arquivo inteiro do Tavvi espalharia diferenças de API e estilo para outros usos; aumentar a largura para esconder o corte manteria a causa e produziria uma proporção diferente da referência.

## Etapas

1. **Geometria.** Em `components/layout/app-shell.css`, remover o padding horizontal extra de `.ozma-sidebar [data-slot=sidebar-inner]` e conferir se o padding vertical também deve ser removido para reproduzir o posicionamento Tavvi. Em `components/layout/app-shell.tsx`, usar os espaçamentos padrão de `SidebarHeader`, `SidebarGroup` e `SidebarFooter`. Preservar 32px para cada alvo, ícones de 16px e marca e avatar centralizados, sem modificar a largura global da primitive.
2. **Listagem e agrupamento.** Reorganizar os dados de navegação por grupo: Início e Administração/Exercícios, este último apenas para admin. Renderizar `SidebarGroupContent` e um `SidebarMenu` por grupo, com o espaçamento padrão Tavvi. Ocultar visualmente os rótulos no colapso mantendo seus nomes acessíveis; remover o separador customizado recolhido. Conferir alinhamento de grupos com um ou vários itens.
3. **Estados e semântica.** Aplicar o mesmo tratamento Tavvi aos estados normal, hover, foco e ativo, inclusive `aria-current="page"` no link ativo. Resolver `/` por igualdade e Exercícios por igualdade ou prefixo delimitado por `/`, sem confundir rotas de nomes parecidos. Ajustar borda/sombra própria apenas após comparação visual em ambos os temas. Preservar tooltip lateral no modo recolhido e indicação de foco por teclado.
4. **Navegação pendente.** Remover o bloqueio global baseado em clique/`pendingHref`. Se houver necessidade de manter o indicador, usar `useLinkStatus` no filho de cada `Link`, conforme a documentação Next instalada; não deixar a sidebar inteira indisponível e não prometer indicador em navegações pré-carregadas. Manter link nativo com abertura em nova aba e teclas modificadoras.
5. **Marca, conta e transição.** Conferir logo horizontal e brandmark Ozma, avatar, menu de conta e trigger no cabeçalho contra o alinhamento Tavvi. Preservar conteúdo/fluxo da conta Ozma, tema e atalho Ctrl/⌘+B. Evitar mudança abrupta ou corte durante a transição e respeitar movimento reduzido.
6. **Estado ao trocar de página.** Observar troca Início ↔ Exercícios, retorno do navegador e recarga. Se houver remontagem e perda do estado recolhido, inicializar o provider a partir do cookie existente no shell servidor e passar `defaultOpen` explicitamente, lendo antes a documentação local de `cookies`; definir o padrão expandido quando ausente ou inválido. Evitar flash de estado e não alterar o comportamento móvel.
7. **Revisão manual.** Comparar Tavvi e Ozma lado a lado no desktop, com a mesma escala e tema: expandido/recolhido, Início/Exercícios, admin/não admin, marca, avatar, ícones inteiros, espaçamento, tooltip, hover, foco, menu de conta, navegação e transição. Repetir em claro/escuro, janela baixa e zoom; conferir teclado, Escape, redimensionamento em torno de 768px e dock móvel. Revisar estaticamente arquivos alterados; não executar comandos proibidos.

## Critérios de aceite

- No desktop recolhido, marca, cada ícone e avatar ficam inteiros, centralizados e espaçados como no Tavvi, sem recorte ou sobreposição.
- No expandido, os rótulos e grupos do Ozma são legíveis, sem perda de rotas, permissões ou funcionalidade da conta.
- Página ativa, foco e tooltips são identificáveis; a navegação não fica bloqueada após uma transição interrompida.
- O estado recolhido não muda inesperadamente ao navegar entre as áreas do Ozma; claro, escuro, teclado e mobile continuam funcionais.
