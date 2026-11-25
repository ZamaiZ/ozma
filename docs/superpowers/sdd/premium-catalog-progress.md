# SDD ledger — plan: docs/superpowers/plans/2026-11-25-premium-catalog.md

- Especificação e plano criados; execução autorizada explicitamente nesta sessão.
- Ruling: trabalhar no checkout atual — evitar branch/worktree e Git por instrução do usuário; custo se errado: não há isolamento de mudanças.
- Ruling: frentes de arquivos disjuntos usam contratos fixos — evitar conflitos entre banco, rotas, shell e UI; custo se errado: divergência de interfaces.
- Ruling: snapshots preparados sem inventar módulo completo de treinos — o módulo não existe neste repo; custo se errado: será necessária uma entrega separada de treino.
- Ruling: a limpeza de mídia é exposta como endpoint com segredo; não presumir Vercel/Supabase Cron porque a hospedagem não foi confirmada — custo se errado: arquivos órfãos persistem até o endpoint ser agendado.
- Implementados: contrato/schema, migração SQL, rotas de consulta/comando/mídia/upload/limpeza, shell responsivo, grid/tabela, formulários em lote, combobox inline, mídia, detalhes/edição/status/exclusão e histórico.
- Inspeção manual nesta sessão: APIs locais do Next/TanStack/Base UI, contrato das rotas e fluxo de mídia/revisions/snapshots; removidos os antigos componentes/ações órfãos de escrita direta.
- Limites: migração não aplicada; servidor/banco não configurados; inspeção visual indisponível; testes, lint, build, typecheck e Git proibidos pelo `AGENTS.md`.
- Ruling: não executar testes, lint, build, typecheck ou Git apesar da rotina de verificação da skill — `AGENTS.md` proíbe explicitamente; custo se errado: defeitos de integração podem permanecer sem verificação automatizada.
- Revisão independente (somente leitura): nenhum achado crítico; corrigido GIF sem poster que podia animar sem hover e movimento reduzido. Inspeção do SDK também revelou que o `fetch` direto precisava enviar `apikey`; cabeçalho público adicionado.
- Alinhamento de resiliência: documentação atual do Supabase recomenda TUS acima de 6 MiB; PUT simples fica restrito aos menores. Incluído `tus-js-client`, retomada por operação/arquivo, limite de 2 workers, verificação de integridade já existente e progresso acessível no upload. Não executado contra storage remoto por falta de ambiente configurado.
- `Final: minor (deferred)`: rótulo acessível do switch de status pode explicitar dinamicamente os modos ativo/inativo; o nome atual mais `aria-checked` comunica a seleção, mas leitores de tela podem beneficiar-se de mais clareza.
- Estado: revisão independente concluída; código escrito e inspecionado manualmente, mas integração não verificada. Migração, credenciais, agendamento de limpeza e inspeção visual seguem pendentes.
