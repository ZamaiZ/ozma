# Sidebar premium Ozma Implementation Plan

> **For agentic workers:** execução inline nesta sessão. Etapas usam caixas de seleção.

**Goal:** Refinar a sidebar Ozma para transições premium, estado recolhido claro, menu de conta com overlay modal e feedback de navegação.

**Architecture:** Reproduzir os componentes de sidebar Tavvi usando primitives locais existentes: marca condicional por `useSidebar`, trigger junto ao cabeçalho da página e botão de perfil com classes específicas para colapso. Manter Popover modal com backdrop e conteúdo da conta compartilhado entre desktop e drawer móvel.

**Tech Stack:** Next.js 16.4 App Router, React 19, Base UI, Tailwind CSS 4, CSS local.

**Spec:** `docs/superpowers/specs/2026-11-25-premium-sidebar-design.md`

## Global Constraints

- Não executar git, typecheck, build, lint ou testes.
- Não adicionar dependências.
- Preservar mobile drawer/dock, rotas, tema e atalho Ctrl/Meta+B existentes.
- Suportar movimento reduzido e estado claro/escuro.

## Review Focus

- Mudança de estado durante resize e alternância de tema: logo e conteúdo permanecem alinhados.
- Popover aberto: backdrop modal desfoca fundo, mantém popup legível e permite Escape/clique externo.
- Mobile: a conta permanece no Sheet/drawer e não ganha backdrop desktop duplicado.
- Link pré-carregado: ausência do spinner é aceitável; Link pendente impede ativações duplicadas.
- Perfil recolhido: Avatar e tooltip substituem por completo o nome cortado.

---

### Task 1: Compor cabeçalho, perfil e navegação

**Files:**
- Modify: `components/layout/app-shell.tsx`
- Modify: `components/layout/app-shell.css`
- Modify: `components/ui/popover.tsx`

**Interfaces:**
- `SidebarCollapseButton` encapsula o SidebarTrigger com tooltip e atalho.
- `ManagementHeader` e o cabeçalho da página inicial renderizam o controle ao lado do conteúdo do título.
- `SidebarBrand` renderiza uma variante de `OzmaLogo` por estado, sem SVGs sobrepostos.
- O trigger do perfil mantém `aria-label` e `title`, e aplica `size-8`, `justify-center` e `p-0` no estado recolhido, como no Tavvi.

- [x] **Step 1:** Usar renderização condicional do logo e estrutura simples de SidebarHeader seguindo AdminBrand do Tavvi.
- [x] **Step 2:** Colocar SidebarTrigger junto aos cabeçalhos de página via componente compartilhado com tooltip e atalho.
- [x] **Step 3:** Aplicar ao perfil o padrão de tamanho/alinhamento/ocultação do Tavvi, preservando Avatar e Popover modal do Ozma.
- [x] **Step 4:** Preservar navegação pendente, backdrop e estilos de grupo/popup; remover os estilos customizados de sobreposição/posicionamento do logo.
- [x] **Step 5:** Revisão estática dos arquivos alterados, sem executar comandos proibidos.
