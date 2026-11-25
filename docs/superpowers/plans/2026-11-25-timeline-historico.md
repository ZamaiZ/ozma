# Plano de implementação — timeline do histórico

**Objetivo:** apresentar a auditoria existente em uma timeline com comparação antes/depois.

**Arquitetura:** manter o contrato de histórico e o cursor por ID; uma migração ordena e pagina por data e ID. O componente existente usa o painel rolável, o popover compartilhado e as animações de revelação do projeto.

**Especificação:** `docs/superpowers/specs/2026-11-25-timeline-historico-design.md`.

1. Criar migração com índice por entidade, registro, data e ID; atualizar apenas a consulta de histórico de `catalog_read`, recuperando a data do cursor por ID.
2. Refazer os eventos e o popover em `components/catalog/catalog-history.tsx`, preservando estados e paginação; estilizar a timeline responsiva com os tokens de cores existentes.
3. Aplicar a migração ao ambiente disponível antes de publicar a interface. Revisar manualmente a interface, os estados e a paginação quando houver ambiente acessível.

Restrições: não criar ou executar testes; não executar os comandos proibidos nas instruções do projeto.
