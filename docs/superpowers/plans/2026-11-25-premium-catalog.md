# Premium Catalog Implementation Plan

> Código da implementação criado nesta sessão. Os itens marcados indicam artefatos escritos e inspecionados por leitura; não significam execução integrada. Revisão independente e limitações operacionais estão registradas abaixo. Restrições do usuário prevalecem: sem git, typecheck, build, lint ou test, sem testes.

**Goal:** Entregar navegação e gestão reutilizável de grupos/exercícios com mídia, lote, status, auditoria e identidade Ozma.
**Architecture:** UI composta sobre primitivas locais; consultas paginadas e comandos autenticados; RPC para atomicidade dos registros e histórico; Storage com preparação/confirmação e limpeza recuperável.
**Tech Stack:** Next 16, React 19, TypeScript, Tailwind 4, Base UI/shadcn, Motion, TanStack Table 9, Supabase.
**Spec:** `docs/superpowers/specs/2026-11-25-premium-catalog-design.md`.

## Global Constraints

- Não executar git, typecheck, build, lint ou test. Não criar testes.
- Ler documentação local Next antes de código; preservar autenticação, tokens e componentes existentes.
- Mudanças aditivas de banco; sem credenciais no cliente, sem falsificar estado ativo/mídia em dados reais.
- Nenhuma declaração de sucesso sem evidência; registrar limitações de ambiente.

## Contrato entre frentes

`features/catalog/contracts.ts` é a fonte dos tipos de registros, consultas, resultados, comandos, mídia e histórico. `features/catalog/client.ts` fornece funções para GET/POST autenticados e upload; backend em `app/api/catalog/route.ts`. Todos os dados wire usam camelCase. IDs UUID e clientId estável no formulário. Frontend não importa server-only.

Registros de grupo: id/name/isActive/revision/exerciseCount/canDelete. Exercício: id/name/muscleGroupId/muscleGroupName/isActive/groupIsActive/revision/media/canDelete. Media: id/url/thumbnailUrl/kind/name/size/mimeType. Histórico: id/actorName/createdAt/changes com field/before/after.

API cliente: listCatalog(query), listGroups(query), getCatalogDetail(entity,id), getCatalogHistory(entity,id,cursor?), saveCatalog(input,files?), setCatalogStatus(entity,id,isActive,revision), deleteCatalogRecord(entity,id,revision), createInlineGroup(name). Query: entity, search, status active|inactive, page, pageSize, sortBy, sortDirection, groupId opcional. Resultado rows/total/page/pageSize/hasMore. Save: entity, operationId, items com clientId/id?/revision?/name/muscleGroupId?/mediaIntent keep|remove|replace. Arquivos mapeados por clientId. Erros tipados por entrada/campo.

## Tarefa 1 — Contratos e banco

- [x] Criar `features/catalog/contracts.ts`, ampliar schemas e adicionar migração `supabase/migrations/20261125180000_catalog_management.sql`.
- [x] Implementar status/revision, mídias, operações idempotentes, auditoria e snapshots com RLS; preservar IDs e defaults.
- [x] RPC valida autorização, payload, duplicatas, referências, status de grupo e revision; modifica dados e auditoria na mesma transação.
- [x] Garantir que histórico/snapshots não autorizem escrita direta; excluir exige ausência real de uso; retenção de arquivo considera snapshots.
- [x] Inspeção manual de grants, caminhos de erro, concorrência e compatibilidade com migração anterior.

## Tarefa 2 — Consultas, comandos e arquivos

- [x] Criar `features/catalog/management-server.ts`, `features/catalog/client.ts`, `app/api/catalog/route.ts` e rotas auxiliares necessárias.
- [x] Implementar consulta global com contagem consistente e paginação server-side; grid pagina por grupo de 25; ordenação com desempate por ID.
- [x] Implementar preparar/upload/confirmar com operationId, até 2 transferências simultâneas, TUS retomável acima de 6 MiB e progresso por arquivo, thumbnails após Salvar, limpeza recuperável e conflitos de edição.
- [x] Implementar detalhes, histórico, inline create retornando grupo selecionável, status e delete protegido.
- [x] Revisar manualmente autenticação em toda entrada, MIME/tamanho, URL de mídia e escopo de leitura; documentar aplicação de migrações e limpeza.

## Tarefa 3 — Shell e apresentação

- [x] Criar `components/layout/app-shell.tsx`, adaptar home e admin e criar `app/admin/exercises/page.tsx`.
- [x] Sidebar desktop/dock mobile, tema/logout, admin-only, safe-area, navegação sem redirect circular.
- [x] Criar `components/management/` com header, toolbar, empty, status, paginação e DataTable reutilizáveis.
- [x] Criar `components/catalog/catalog-workspace.tsx`: busca submetida, filtro imediato, desktop table/grid, mobile grid, Tabs line para exercícios/grupos.
- [x] Grid com categoria Collapsible, 25 por grupo, observer mais botão acessível; cache por consulta sem global loading nos acréscimos.
- [x] Tabela TanStack 9 com zebra, sort server-side e paginação 20/50/100/200 adaptativa; estados vazios/erro/skeleton distintos.
- [x] Ações únicas para menus/contexto, linha/card para detalhes; long press sem disparar clique subsequente.

## Tarefa 4 — Painéis, lote e mídia

- [x] Criar `components/catalog/catalog-panels.tsx` e componentes focados em formulário, combobox e histórico; `components/management/file-upload.tsx` e `media-viewer.tsx`.
- [x] Exportar `CatalogPanels({request,onClose,onChanged})` e tipo `CatalogPanelRequest` discriminando create/detail/edit, entity, id e groupId opcionais.
- [x] Formulário único com holders recolhíveis, adicionar/remover, erros por item, footer fixo, confirmação de descarte e validação.
- [x] Combobox ativo com criação inline, capitalização inicial, empty personalizado, resposta selecionada e reconciliação realtime.
- [x] Upload local, drag/drop, lista com preview/nome/tamanho, remoção animada; salvar somente via cliente comum.
- [x] Detalhes/editar no mesmo Sheet, histórico antes/depois, status, AlertDialog de exclusão e viewer acessível.
- [x] Preservar draft em erro e realtime, refletir resultado apenas após sucesso, tratar conflito de revision sem sobrescrita silenciosa.

## Tarefa 5 — Integração e inspeção

- [x] Integrar broadcast com invalidação de consultas em lugar de reset de página, preservando estado de painéis e paginação.
- [x] Conferir por inspeção exports/imports, props das primitivas e APIs instaladas; corrigir integração.
- [ ] Inspecionar no navegador disponível: larguras 390/768/1440, temas, teclado, overlays, vazio e loading; registrar o que não pode ser observado sem banco configurado.
- [x] Revisão independente da cobertura e segurança; corrigir achados importantes.
- [x] Atualizar ledger com arquivos, decisões, inspeção realizada e pendências operacionais reais.

## Pendências operacionais

- Aplicar a migração em um projeto Supabase configurado antes de usar `/admin/exercises`; nenhum banco foi conectado/aplicado nesta sessão.
- Configurar `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`) apenas no servidor para Storage e `CRON_SECRET` para a rota de limpeza. `.env.example` contém somente marcadores, sem valores reais.
- Agendar chamada autenticada `POST /api/catalog/cleanup` com o segredo. A rota existe, mas não foi presumida uma hospedagem para configurar o agendador.
- Inspeção visual indisponível. Testes, lint, build, typecheck e Git não foram executados conforme instrução local do usuário.
- Revisão independente concluída em modo somente leitura; um problema importante de GIF sem poster foi corrigido. A correção não passou por teste porque o `AGENTS.md` proíbe testes.
- Uploads acima de 6 MiB usam TUS com assinatura, blocos de 6 MiB, tentativas e retomada; arquivos menores seguem por PUT assinado. A UI mostra progresso por arquivo. `tus-js-client` foi registrado no `package.json` e lockfile. Referência: [Supabase Resumable Uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads).
- Um ajuste menor de nome acessível no filtro de status foi adiado; o switch já expõe `aria-checked` e o texto visível do modo atual.

## Review Focus

1. Lote parcialmente enviado e repetido: nenhum registro duplicado ou arquivo corrente apagado.
2. Status do grupo alterado enquanto formulário aberto: servidor valida novamente e preserva draft.
3. Mesmo registro editado em duas sessões: revision detecta conflito e auditoria não perde mudanças.
4. Menus dentro de card/linha e viewer sobre Sheet: foco e cliques não acionam dois fluxos.
5. Snapshot histórico com mídia substituída: limpeza nunca apaga conteúdo referenciado.
