# Experiência de treino e motion transversal — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir a largura mobile da experiência de treino e completar uma linguagem de entrada/reveal consistente em todas as views, sem comprometer acessibilidade nem a leitura das telas operacionais.

**Architecture:** Manter `RevealGroup` / `RevealItem` como única base de entrada sequencial e scroll reveal. Corrigir o layout na feature `workouts` e aplicar agrupamentos explícitos por etapa nas views que ainda não os têm; as telas administrativas recebem motion curto e seletivo.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, TypeScript, CSS Modules, Motion 14.14.0 já instalado, tokens de tema e motion existentes.

**Spec:** [2026-11-26-training-experience-design.md](../specs/2026-11-26-training-experience-design.md)

## Global Constraints

- Não executar `git`, `typecheck`, `build`, `lint` ou `test`, conforme `AGENTS.md`.
- Não criar testes.
- Reutilizar `RevealGroup` / `RevealItem` e `components/motion/tokens.ts`; não adicionar biblioteca de animação.
- Preservar foco imediato, preferência de movimento reduzido, temas claro/escuro, safe areas e navegação global.
- Usar reveals em blocos semânticos e listas relevantes; não animar cada controle ou atualização de filtro.
- Consultar a documentação local do Next.js antes de alterar APIs do framework.

## Review Focus

- Larguras mobile estreitas: o brilho não aumenta `scrollWidth` e os cards não transbordam; revisar manualmente a tela `/training` em viewport estreita.
- Hero: halter sem colisão com texto e sem legendas de cronômetro/retomada; revisar desktop e mobile.
- Movimento reduzido: conteúdo aparece sem deslocamento nem atraso de sequência; conferir os caminhos existentes no primitivo compartilhado.
- Teclado/foco: focar um botão dentro de uma view ainda não revelada torna o bloco visível imediatamente.
- Dados dinâmicos: listas preservam chaves estáveis e animação não reinicia em cada filtro, carregamento ou refetch.

---

### Task 1: Largura mobile e hero de execução

**Files:**
- Modify: `features/workouts/presentation/styles/training.module.css`
- Modify: `features/workouts/presentation/components/training-workspace.tsx`
- Reuse: `features/workouts/presentation/components/workout-orb-artwork.tsx`

**Interfaces:**
- Consumes: artwork `WorkoutOrbArtwork` compartilhado com a biblioteca.
- Produces: hero mobile sem mensagens de cronômetro/retomada e página de execução sem overflow horizontal decorativo.

- [x] Limitar o overflow horizontal do container da página, mantendo o glow decorativo dentro da largura rolável.
- [x] Remover os dois textos inferiores do hero e retirar o `RevealItem` que só os agrupava.
- [x] Reposicionar e dimensionar o artwork compartilhado para manter o halter legível, com a órbita leve e sem colisão com o texto.
- [ ] Revisar manualmente 320 px, 390 px, 576 px e desktop; observar a largura da página e a posição do artwork.

### Task 2: Stages da biblioteca, execução e resumo

**Files:**
- Modify: `features/workouts/presentation/components/training-workspace.tsx`
- Modify: `features/workouts/presentation/components/workout-execution-screen.tsx`
- Modify: `features/workouts/presentation/components/workout-execution-summary.tsx`
- Modify only if needed: `features/workouts/presentation/components/workout-library.tsx`
- Modify only if needed: `features/workouts/presentation/components/workout-editor.tsx`
- Modify: `features/workouts/presentation/styles/training.module.css`

**Interfaces:**
- Consumes: os componentes e tokens de motion compartilhados.
- Produces: etapas de entrada/reveal por bloco semântico, com listas reveladas uma vez por viewport e chaves atuais preservadas.

- [x] Agrupar o card de retomada e os dois cards inferiores da biblioteca de treino em etapas curtas, sem atraso nos estados de erro/sincronização.
- [x] Na execução ativa, revelar cabeçalho, seletor/prescrição, registro e histórico como blocos; não envolver campos individualmente.
- [x] No resumo, aplicar viewport reveal à lista de séries com `<li>` e chaves de série estáveis, mantendo o editor inline utilizável.
- [x] Revisar o editor e a biblioteca; alterar somente os estados sem uma etapa clara ou com animação redundante.
- [ ] Revisar entrada inicial, scroll, foco de teclado e movimento reduzido manualmente.

### Task 3: Cobertura das demais views

**Files:**
- Inspect and modify only where a semantic stage is missing: `features/home/presentation/components/home-screen.tsx`
- Inspect and modify only where a semantic stage is missing: `features/auth/presentation/components/auth-shell.tsx`
- Inspect and modify only where a semantic stage is missing: `features/auth/presentation/components/login-form.tsx`
- Inspect and modify only where a semantic stage is missing: `features/auth/presentation/components/register-form.tsx`
- Inspect and modify only where a semantic stage is missing: `features/auth/presentation/components/recovery-forms.tsx`
- Inspect and modify only where a semantic stage is missing: `features/auth/presentation/components/passkey-manager.tsx`
- Inspect and modify only where a semantic stage is missing: `features/catalog/presentation/components/catalog-workspace.tsx`
- Inspect and modify only where a semantic stage is missing: `features/catalog/presentation/components/catalog-grid.tsx`
- Inspect and modify only where a semantic stage is missing: `features/catalog/presentation/components/catalog-history.tsx`
- Inspect and modify only where a semantic stage is missing: `features/catalog/presentation/components/catalog-linked-exercises.tsx`
- Inspect and modify only where a semantic stage is missing: `features/catalog/presentation/components/management/management-header.tsx`
- Inspect and modify only where a semantic stage is missing: `features/catalog/presentation/components/management/management-toolbar.tsx`

**Interfaces:**
- Consumes: `RevealGroup` / `RevealItem` and existing local layout classes.
- Produces: page-specific reveal stages for home, auth and catalog; administrative controls retain direct, fast interaction feedback.

- [x] Inspect each listed route/view and record the existing sequence, viewport group, or interaction animation before editing it.
- [x] Add shared reveals only to missing page-level headings, major panels or long-form lists; leave existing bespoke interaction transitions intact.
- [x] Keep catalog search, sort, pagination and status changes free of replaying page-enter animations.
- [ ] Manually inspect one view from home, auth and catalog, plus each affected loading/empty/list state.

### Task 4: Architecture note for motion behavior

**Files:**
- Modify: `docs/architecture.md`

**Interfaces:**
- Consumes: current motion tokens and the final route-level stage convention.
- Produces: durable rule describing explicit page stages, reduced motion and the distinction between product and operational pages.

- [x] Update the motion paragraph only if the implemented convention adds a durable rule not already present.
- [x] Re-read the changed paragraph alongside `.cursor/rules/interface-guidelines.mdc` to avoid contradicting existing guidance.

## Manual Review

Status: não executada no navegador/dispositivo; os comandos de validação estão proibidos pelo `AGENTS.md`. As alterações de layout e os estados foram revisados estaticamente, e os passos de validação manual estão preservados abaixo.

- Open `/training`, `/training/[sessionId]` and a completed session at mobile and desktop widths; inspect horizontal movement, hero placement and scroll reveals.
- Open one home, auth and catalog view; confirm motion is staged without delaying controls or replaying on data refresh.
- Repeat with the operating system's reduced-motion preference enabled and with keyboard focus entering a below-fold card.
- Automated tests, build, lint, typecheck and Git commands are excluded.
