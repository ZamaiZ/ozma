# Publicação (Supabase remoto + Vercel)

As contas e os projetos no Supabase e na Vercel são criados por você. Siga na ordem.

Este é um app novo: use um **projeto Supabase novo**. As tabelas do Ozma antigo não são reaproveitadas, e os dados de lá não são migrados.

## 0. Antes de enviar o código para o GitHub

Este repositório é o mesmo do Ozma antigo. Se o projeto antigo da Vercel continuar ligado a ele, o `git push` publica o app novo por cima do antigo, que você ainda usa para os treinos até o v2 ter treinos.

No projeto antigo da Vercel, abra **Settings → Git → Disconnect**. A publicação que está no ar continua funcionando.

## 1. Projeto Supabase

1. Crie um projeto em https://supabase.com/dashboard (a região São Paulo reduz a latência) e guarde a senha do banco.
2. No terminal, dentro do repositório:

   ```powershell
   pnpm exec supabase login
   ```

   ```powershell
   pnpm exec supabase link --project-ref SEU_PROJECT_REF
   ```

   ```powershell
   pnpm exec supabase db push
   ```

3. Em **Authentication → Sign In / Providers → Email**: provedor ligado, **Confirm email** ligado, **Allow new users to sign up** ligado e senha mínima **8**. O cadastro fica ligado no painel: quem barra é o banco.
4. Em **Authentication → URL Configuration**: *Site URL* com o endereço final e, em *Redirect URLs*, exatamente `https://SEU-DOMINIO/` e `https://SEU-DOMINIO/nova-senha`.
5. Em **Authentication → Passkeys**: ligue, com o nome `Ozma`, o **RP ID** igual ao domínio final (sem `https://`) e a origem `https://SEU-DOMINIO`. Uma chave cadastrada num domínio não vale em outro.
6. O e-mail padrão do Supabase tem limite baixo por hora e só entrega para membros da organização. Se a confirmação não chegar, configure um SMTP próprio em **Authentication → SMTP Settings**.

## 2. Vercel

1. Crie um **projeto novo** e importe o repositório: o `vercel.json` já define Vite, o comando de build e a pasta `dist`. Não reaproveite o projeto do Ozma antigo.
2. Antes do primeiro deploy, crie as variáveis (**Environment Variables**, Production). Sem as duas `VITE_*` o build falha de propósito:

   | Variável | Valor | Tipo |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | Project URL | Config |
   | `VITE_SUPABASE_ANON_KEY` | chave anon ou publishable (vai para o navegador) | Config |
   | `SUPABASE_URL` | Project URL | Config |
   | `SUPABASE_ANON_KEY` | a mesma chave anon | Config |
   | `CRON_SECRET` | texto aleatório longo | **Secret** |

   Nunca use o prefixo `VITE_` numa chave secreta: tudo com esse prefixo vai para o navegador. O app não usa a chave `service_role`.
3. Em **Settings → General → Node.js Version**, escolha 24.x (ou 22.x).
4. Faça o deploy.

## 3. Sua conta, logo depois do primeiro deploy

A primeira conta confirmada vira a administradora. Faça isto assim que publicar.

1. Abra `https://SEU-DOMINIO/registro`, crie a conta e confirme pelo e-mail.
2. No Supabase, em **Authentication → Users**, confira que não há conta que você não reconhece.

Se a tela de cadastro já mostrar "Só e-mails liberados conseguem criar a conta." antes de você se cadastrar, alguém chegou antes: apague a conta desconhecida em **Authentication → Users** e cadastre-se de novo.

## 4. Liberar outra pessoa

No **SQL Editor**, com o e-mail em minúsculas (não coloque o e-mail em arquivo do repositório):

```sql
insert into public.allowed_emails (email) values ('pessoa@exemplo.com');
```

Depois ela cria a conta em `/registro`. Para tirar o acesso, apague a linha.

## 5. Conferir no celular

1. Criar a conta administradora.
2. Outro e-mail em `/registro` é recusado.
3. O gesto de voltar fecha cada painel: menu, trocar senha, renomear chave e confirmar apagar.
4. Instalar como app e alternar entre claro e escuro.
5. Cadastrar a digital, sair e entrar com ela.
6. O perfil salvo aparece em outro aparelho.

## Publicar água e sono

O app novo lê tabelas que só existem depois da migration `0003_agua_sono.sql`. Aplique a migration **antes** de publicar:

1. No terminal, dentro do repositório já ligado ao projeto:

   ```powershell
   pnpm exec supabase db push
   ```

2. Só depois envie o código (ou faça o deploy na Vercel).
3. No celular, conferir: somar uma garrafa, "Fui dormir" e "Acordei".

## Publicar refeições

Esta publicação leva duas migrations: `0004_remove_reduzir.sql` e `0005_refeicoes.sql`.

**Atenção:** a `0004` apaga de vez os itens de "A reduzir" e os usos registrados. Não dá para desfazer. Se quiser guardar esses dados, abra **Conta → Exportar** no app que está no ar, antes do passo 1.

O app antigo mostra erro no Hoje depois que a migration é aplicada. Faça os dois passos em seguida.

1. No terminal, dentro do repositório já ligado ao projeto:

   ```powershell
   pnpm exec supabase db push
   ```

2. Logo depois, envie o código (ou faça o deploy na Vercel).
3. No celular, conferir: marcar a próxima refeição no Hoje, trocar uma opção em **Refeições** e somar uma garrafa.

Depois da `0004`, voltar para a versão anterior na Vercel não funciona: o app antigo procura o que foi apagado. Se algo der errado, a correção é publicar uma versão nova.

## Publicar o catálogo

Esta publicação leva duas migrations: `0006_catalogo.sql` (tabelas, regras de acesso e o bucket privado das mídias) e `0007_biblioteca.sql` (os exercícios prontos).

1. No terminal, dentro do repositório já ligado ao projeto:

   ```powershell
   pnpm exec supabase db push
   ```

2. Só depois envie o código (ou faça o deploy na Vercel).
3. No computador, com a sua conta: abrir **Catálogo**, conferir a lista e anexar uma imagem a um exercício.
4. No celular: abrir **Treino**, tocar num grupo e num músculo.

O plano gratuito do Supabase tem pouco espaço de arquivos; prefira imagens e vídeos curtos.

## Manutenção

- O cron diário `/api/keepalive` evita que o Supabase gratuito pause o projeto. Confira em **Vercel → Cron Jobs**.
- Para reverter uma publicação: **Vercel → Deployments → Promote to Production** na versão anterior. Migrations não se desfazem sozinhas.
