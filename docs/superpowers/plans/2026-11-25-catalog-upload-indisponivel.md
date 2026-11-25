# Plano: corrigir indisponibilidade no envio de mídia do catálogo

**Objetivo:** permitir que um arquivo novo receba uma URL de upload, mantendo a distinção entre objeto inexistente e falhas reais do Storage.

**Contexto:** a biblioteca `@supabase/storage-js` instalada retorna `data: false` junto de um erro `NoSuchKey` quando o objeto não existe. A consulta ao Storage local confirmou esse retorno com status 400. Em `features/catalog/management-server.ts`, a autorização trata qualquer `exists.error` como indisponibilidade e interrompe o primeiro envio. As migrations original e corrigida diferem apenas em dois pares de parênteses em expressões `CASE`, além da formatação; a versão corrigida é igual à do repositório, desconsiderando linhas em branco e espaços externos.

**Restrições:** não executar git, typecheck, build, lint ou comandos de teste; não criar testes. Não expor chaves, tokens, URLs assinadas nem dados do arquivo em logs.

## Etapas

- [x] Em `features/catalog/management-server.ts`, na etapa `authorize`, reconhecer apenas o resultado de objeto inexistente que `storage.exists()` retorna (`data: false` e erro `NoSuchKey`, ou erro sem código com status 404, conforme a implementação instalada) como ausência esperada. Nesse caso, seguir para `createSignedUploadUrl`; preservar os demais erros e exceções como falhas.
- [x] Manter a retomada existente: quando `exists.data` for `true`, prosseguir para a verificação do objeto já enviado, sem gerar uma nova URL.
- [x] Acrescentar diagnóstico no servidor para falhas inesperadas, registrando somente etapa, código e status, sem credenciais, caminhos ou URLs assinadas. Manter a resposta pública genérica para falhas internas.
- [x] Corrigir o escopo do indicador de progresso em `features/catalog/client.ts`, que era chamado fora da função em que estava declarado e impediria a conclusão do salvamento.
- [ ] Conferir em cada ambiente se `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e a chave privada pertencem ao mesmo projeto; na Vercel, verificar se a variável está no ambiente correto e se o deployment usado é posterior à alteração. Aplicar a migration corrigida ao banco hospedado somente se a inspeção mostrar que ela ainda não está aplicada; não reaplicar a migration inteira sobre objetos existentes.
- [ ] Após a implantação, confirmar pela aplicação o envio de uma mídia nova e o salvamento do registro; se houver falha, usar a etapa e o código registrados para identificar a próxima causa. Confirmar também a retomada de uma operação com objeto já existente sem sobrescrevê-lo.
