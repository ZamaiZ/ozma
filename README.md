# Ozma

Aplicação web de treinos construída com Next.js, Supabase e uma interface mobile-first.

## Documentação do projeto

- [Arquitetura](docs/architecture.md): limites das features, camadas e integrações.
- [Autenticação por passkeys](docs/auth-passkeys.md): configuração dos domínios e origens WebAuthn.
- [Alarmes de treinos em segundo plano](docs/workout-push-setup.md): atalho para esta seção de configuração.
- [Identidade visual](docs/brand/README.md): uso e manutenção da marca.

## Supabase local

A instância local do Ozma usa estas portas:

| Serviço | Endereço |
| --- | --- |
| Studio local | <http://127.0.0.1:45423> |
| API local | <http://127.0.0.1:45421> |
| Postgres local | 127.0.0.1:45422 |
| Caixa de e-mail local | <http://127.0.0.1:45424> |

Essas portas estão definidas em **supabase/config.toml**. O Studio local tem seu próprio SQL Editor; ele altera somente o Postgres local. O Dashboard hospedado do Supabase tem outro SQL Editor, que altera somente o projeto remoto.

Na máquina de desenvolvimento, o Docker Desktop está configurado para iniciar com o Windows e os containers do projeto voltam quando o Docker inicia, desde que não tenham sido parados manualmente. Se o Studio não abrir, confira primeiro o estado do Docker Desktop e dos containers locais.

O arquivo **.env.example** usa o Supabase local. Copie seus valores para **.env.local** e complete as chaves locais. Para desenvolver a interface local e receber alarmes pelo cron e pela Edge Function remotos, use a configuração recomendada em [Aplicação local usando o backend remoto](#aplicação-local-usando-o-backend-remoto).

O arquivo **.env.local** é ignorado pelo Git neste repositório; mantenha nele somente valores locais e nunca copie chaves reais para **.env.example**.

## Alarmes de treinos em segundo plano

### Como o fluxo funciona

O executor grava o horário do alarme e um job na fila Postgres. O cron remoto chama a Edge Function a cada 15 segundos; ela busca jobs vencidos, envia Web Push com VAPID e registra o resultado. O Service Worker do navegador mostra a notificação e trata as ações disponíveis, como encerrar o alarme ou terminar a série.

~~~text
Executor no navegador
  → API do Ozma
  → fila de alarmes no Postgres
  → pg_cron + pg_net
  → Edge Function workout-push-dispatch
  → serviço Push do navegador
  → Service Worker e notificação do dispositivo
~~~

O navegador precisa permitir notificações e Push. A entrega, o som, a vibração e os botões disponíveis ainda dependem do sistema operacional, do navegador, da instalação do PWA, da rede e das configurações de foco e bateria do dispositivo.

### 1. Gere as chaves

Gere um par VAPID uma única vez e guarde os valores fora do repositório:

~~~powershell
npx --yes web-push generate-vapid-keys --json
~~~

O resultado contém **publicKey** e **privateKey**.

- A chave pública vai no ambiente do Next.js e nas Edge Function Secrets. Ela pode ser entregue ao navegador pelo endpoint do Ozma.
- A chave privada vai somente nas Edge Function Secrets do Supabase. Nunca a coloque em variáveis **NEXT_PUBLIC_***, no código, no README ou na Vercel.
- A chave pública e a privada precisam ser o mesmo par. Não gere um par novo em cada deploy. Trocar o par exige recriar as inscrições Push dos navegadores.

Gere também um segredo independente para autenticar as chamadas do cron:

~~~powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

Guarde o valor gerado em um gerenciador de segredos. Esse valor será usado como **WORKOUT_PUSH_CRON_SECRET** na Edge Function e como **workout_push_cron_secret** no Vault remoto. Não reutilize o **CRON_SECRET** do catálogo: são segredos de fluxos diferentes.

O assunto VAPID (**WORKOUT_PUSH_VAPID_SUBJECT**) deve ser um contato válido. O código atual usa **mailto:suporte@ozma.app** como padrão.

### 2. Escolha qual banco o app local usa

A origem do app e o banco são configurações independentes. O cron só enxerga os jobs do banco do projeto Supabase no qual ele foi criado.

#### Aplicação local usando o backend remoto

Este é o fluxo recomendado para validar alarmes com o app em localhost sem iniciar runtime local de Edge Function e cron. O app local grava no banco remoto já migrado; o cron e a função remotos processam esses jobs.

O login por passkey depende do RP ID e das origens configuradas no Supabase Auth. A configuração de produção usa o domínio canônico de produção; por isso, não presuma que a passkey cadastrada em produção será aceita em localhost. Para testar localmente, use um método de login permitido pelo projeto ou uma configuração de Auth compatível com a origem local. Consulte também [Autenticação por passkeys](docs/auth-passkeys.md); não altere o RP ID de produção apenas para habilitar o localhost.

Se o fluxo de login usar callback para localhost, inclua `http://localhost:3000/**` na lista de Redirect URLs do projeto remoto em **Authentication → URL Configuration**. A lista de Redirect URLs e a configuração de RP ID/Origins para passkeys são configurações distintas.

No **.env.local**, configure os valores do projeto remoto:

~~~env
SUPABASE_URL=https://ekyotpmujqihchuwvppl.supabase.co
SUPABASE_PUBLISHABLE_KEY=<chave publicável do projeto remoto>
SUPABASE_SECRET_KEY=<chave secreta do projeto remoto, necessária por outras funções do app>
SITE_URL=http://localhost:3000
WORKOUT_PUSH_VAPID_PUBLIC_KEY=<publicKey VAPID>
~~~

Use **http://localhost:3000** para SITE_URL local, mesmo apontando para o Supabase remoto. Essa variável representa a origem do app, não a URL do banco. Reinicie o servidor Next.js depois de alterar o arquivo.

A SUPABASE_URL é a URL base do projeto. Para este projeto, é **https://ekyotpmujqihchuwvppl.supabase.co**. Não acrescente **/rest/v1/** nem uma barra final. Encontre a URL no botão **Connect** ou em **Integrations → Data API**; o project ref também aparece no endereço do Dashboard, depois de **/project/**. A SUPABASE_PUBLISHABLE_KEY precisa pertencer ao mesmo projeto da URL. Obtenha a chave publicável em **Project Settings → API Keys**.

SUPABASE_SECRET_KEY é usada por outros adapters do app para operações de servidor, como Storage. Ela é confidencial e não deve chegar ao navegador. Se já existe no **.env.local**, mantenha-a e confirme que pertence ao mesmo projeto da SUPABASE_URL.

Mantenha também o CRON_SECRET existente no **.env.local** se estiver usando a limpeza do catálogo. Ele pertence a outro fluxo e não substitui WORKOUT_PUSH_CRON_SECRET.

#### Aplicação local usando o Supabase local

Para trabalhar com banco isolado, configure:

~~~env
SUPABASE_URL=http://127.0.0.1:45421
SUPABASE_PUBLISHABLE_KEY=<chave publicável da instância local>
SITE_URL=http://localhost:3000
WORKOUT_PUSH_VAPID_PUBLIC_KEY=<publicKey VAPID>
~~~

A chave publicável deve vir da instância local, não do projeto remoto. Acesse o Studio local em <http://127.0.0.1:45423>. O app passa a gravar somente no Postgres local.

Nesse modo, o cron e a Edge Function remotos não veem os jobs locais. Rodar a migration no Studio local não publica nem inicia uma Edge Function local, e não cria um cron local. O SQL Editor sozinho não executa esses serviços. A configuração documentada aqui mantém o processamento remoto; para alarmes com banco totalmente local seria necessário iniciar também um runtime local da função e um cron local.

| App aberto | SUPABASE_URL | Onde ficam os jobs | Quem os processa |
| --- | --- | --- | --- |
| localhost, usando backend remoto | URL https://...supabase.co | Postgres remoto | Cron e função remotos |
| localhost, usando Supabase local | http://127.0.0.1:45421 | Postgres local | Não processados pelo cron remoto |
| Site de produção | URL do projeto Supabase remoto | Postgres remoto | Cron e função remotos |

### 3. Configure o ambiente do Next.js e da Vercel

O endpoint **app/api/workout-push/subscription/route.ts** lê WORKOUT_PUSH_VAPID_PUBLIC_KEY no servidor e entrega a chave pública ao navegador. Não é necessário prefixar essa variável com NEXT_PUBLIC_.

| Variável | Conteúdo | Tipo recomendado na Vercel |
| --- | --- | --- |
| SUPABASE_URL | URL base do projeto Supabase, sem /rest/v1/ | Config |
| SUPABASE_PUBLISHABLE_KEY | Chave publicável do mesmo projeto | Config |
| SITE_URL | Origem canônica do app; em produção, https://ozma-app-mocha.vercel.app | Config |
| WORKOUT_PUSH_VAPID_PUBLIC_KEY | Chave pública do par VAPID | Config |
| SUPABASE_SECRET_KEY | Chave secreta usada por adapters de servidor do app | Secret |
| CRON_SECRET | Segredo do fluxo de limpeza do catálogo | Secret |

Na Vercel, abra o projeto Ozma em **Settings → Environment Variables**, adicione cada variável e selecione o ambiente em que ela deve valer. Configure os valores de produção em **Production**. Configure **Preview** apenas se os previews tiverem um backend de staging e as respectivas funções e secrets; apontar previews para produção fará com que operações feitas neles atinjam o banco real.

WORKOUT_PUSH_VAPID_PRIVATE_KEY e WORKOUT_PUSH_CRON_SECRET não pertencem à Vercel. Elas ficam nas Edge Function Secrets do projeto Supabase remoto. Alterações nas variáveis da Vercel só chegam a novos deployments; depois de salvá-las, faça um novo deployment da aplicação.

### 4. Aplique a migration pelo SQL Editor

O schema do executor, a fila de alarmes, as RPCs e as políticas estão no arquivo:

**supabase/migrations/20261128000000_workout_execution.sql**

Aplique o conteúdo completo uma vez em cada banco que será usado:

1. **Remoto:** no Dashboard do projeto **ekyotpmujqihchuwvppl**, abra **SQL Editor → New query**, cole o conteúdo do arquivo e execute.
2. **Local:** se for usar banco local, abra <http://127.0.0.1:45423>, escolha **SQL Editor → New query**, cole o mesmo conteúdo e execute. Isso afeta somente o Postgres local.

Se o app local usar o backend remoto, aplique a migration somente no remoto. Não execute o arquivo novamente em um banco que já recebeu a migration: a execução manual aplica o SQL, mas não registra automaticamente o arquivo no histórico interno de migrations. Como há alterações que não são idempotentes, mantenha anotado em quais bancos ela foi aplicada.

A migration não publica a Edge Function e não agenda o cron.

### 5. Publique a Edge Function remota pelo Dashboard

No Dashboard do projeto remoto:

1. Abra **Edge Functions → Deploy a new function → Via Editor**.
2. Crie a função com o nome exato **workout-push-dispatch**.
3. Abra **supabase/functions/workout-push-dispatch/index.ts** no repositório, copie o arquivo inteiro para o editor do Dashboard e publique.
4. Na configuração da função, desative **Verify JWT**. O cron não envia um JWT Supabase: o próprio código valida o header **x-cron-secret** usando WORKOUT_PUSH_CRON_SECRET. O arquivo local **supabase/config.toml** também declara verify_jwt = false, mas essa configuração local não é aplicada automaticamente quando a função é publicada pelo editor do Dashboard.

A URL publicada seguirá este formato:

~~~text
https://ekyotpmujqihchuwvppl.supabase.co/functions/v1/workout-push-dispatch
~~~

A cópia no Dashboard é o código que roda remotamente. Alterar o arquivo local depois não atualiza essa publicação; publique a versão atualizada no editor do Dashboard quando o código mudar.

### 6. Cadastre as Edge Function Secrets remotas

No projeto Supabase remoto, abra **Edge Functions → Secrets** e cadastre:

| Nome | Valor |
| --- | --- |
| WORKOUT_PUSH_VAPID_PUBLIC_KEY | O publicKey gerado no passo 1; deve ser igual ao Next.js |
| WORKOUT_PUSH_VAPID_PRIVATE_KEY | O privateKey correspondente; mantenha confidencial |
| WORKOUT_PUSH_VAPID_SUBJECT | mailto:suporte@ozma.app ou outro contato válido |
| WORKOUT_PUSH_CRON_SECRET | O segredo aleatório gerado no passo 1 |

O runtime Supabase fornece SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY à Edge Function. Não crie manualmente secrets com prefixo SUPABASE_; esse prefixo é reservado pelo Supabase. A chave de serviço tem acesso privilegiado e nunca deve ser colocada no navegador ou no **.env.local** do app.

### 7. Ative extensões e grave os valores no Vault remoto

Faça isso no banco remoto, não no Studio local:

1. Em **Integrations → Cron**, habilite o módulo pg_cron.
2. Em **Database → Extensions**, procure e habilite pg_net.
3. Abra **Database → Vault**. Se o Vault ainda não estiver disponível, habilite sua extensão na área de Extensions.
4. Crie ou atualize estes dois secrets:

| Nome exato no Vault | Valor |
| --- | --- |
| project_url | https://ekyotpmujqihchuwvppl.supabase.co |
| workout_push_cron_secret | O mesmo valor de WORKOUT_PUSH_CRON_SECRET |

project_url é a URL base do projeto Supabase, sem /rest/v1 e sem barra final. A URL **https://ekyotpmujqihchuwvppl.supabase.co/rest/v1/** não é o valor correto: /rest/v1 é o caminho da API REST, não a origem do projeto.

Não use o nome WORKOUT_PUSH_CRON_SECRET no Vault: o nome esperado pela consulta é exatamente workout_push_cron_secret. Os nomes são diferentes porque um é lido pela Edge Function e o outro pelo SQL do cron.

### 8. Agende o cron no SQL Editor remoto

No SQL Editor do projeto remoto, execute uma vez:

~~~sql
select cron.schedule(
  'dispatch-workout-rest-alarms',
  '15 seconds',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
        || '/functions/v1/workout-push-dispatch',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'workout_push_cron_secret'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 5000
    );
  $$
);
~~~

O intervalo de 15 segundos mantém curto o atraso entre o horário salvo e a notificação. Intervalos em segundos exigem Postgres 15.1.1.61 ou posterior. Se o projeto remoto não aceitar 15 seconds, confira a versão do Postgres antes de alterar a frequência.

A URL é montada pelo SQL a partir de project_url; o segredo é enviado no header x-cron-secret. Não coloque a chave privada VAPID nem a chave secreta Supabase no SQL do cron. O pg_cron identifica o job pelo nome; antes de executar novamente, revise a configuração existente, pois o mesmo nome atualiza/substitui a definição em vez de criar outro job independente.

### 9. Confira a configuração

Na página **Treinar**, a ativação agora identifica suporte, conexão segura, chave pública, Service Worker, permissão, inscrição e gravação no servidor. O teste de notificação é local e não confirma o Cron; para separar as etapas e validar a entrega real com a tela bloqueada, siga [Diagnóstico da ativação](docs/workout-push-setup.md#diagnóstico-da-ativação).

- No Dashboard Supabase, veja **Integrations → Cron → Jobs/Run History** e confirme que dispatch-workout-rest-alarms está ativo e executando.
- Veja os logs de workout-push-dispatch em **Edge Functions → workout-push-dispatch → Logs**. Erros 401 normalmente indicam que o segredo do Vault e WORKOUT_PUSH_CRON_SECRET não são idênticos, ou que Verify JWT ainda está habilitado.
- No app, permita notificações e habilite Push para a conta. Em localhost, o navegador aceita o contexto seguro; em produção, use HTTPS.
- Confirme que o app e o banco usados são o mesmo ambiente. Um alarme salvo no banco local não aparecerá no cron remoto.

### Diferença entre os segredos

- WORKOUT_PUSH_VAPID_PUBLIC_KEY: pública; Next.js e Edge Function usam a mesma chave.
- WORKOUT_PUSH_VAPID_PRIVATE_KEY: privada; somente Edge Function Secret.
- WORKOUT_PUSH_CRON_SECRET: segredo interno de chamada; Edge Function Secret e Vault remoto.
- SUPABASE_PUBLISHABLE_KEY: chave pública de API do projeto, distinta da chave VAPID.
- SUPABASE_SECRET_KEY e CRON_SECRET: usados por outros fluxos do app; não substituem os secrets de Push acima.

Para detalhes oficiais sobre os painéis e serviços usados neste fluxo, consulte [VAPID e web-push](https://www.npmjs.com/package/web-push), [chaves e URL de API Supabase](https://supabase.com/docs/guides/getting-started/api-keys), [publicação de Edge Functions pelo Dashboard](https://supabase.com/docs/guides/functions/quickstart-dashboard), [secrets de Edge Functions](https://supabase.com/docs/guides/functions/secrets), [Vault](https://supabase.com/docs/guides/database/vault), [pg_net](https://supabase.com/docs/guides/database/extensions/pg_net), [agendamento de Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions), [intervalos e histórico do Cron](https://supabase.com/docs/guides/cron/quickstart), [chave pública da Push API](https://developer.mozilla.org/en-US/docs/Web/API/PushSubscriptionOptions/applicationServerKey) e [variáveis de ambiente da Vercel](https://vercel.com/docs/environment-variables).
