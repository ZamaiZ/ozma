# Chaves de acesso

O login com chave de acesso usa WebAuthn do Supabase Auth. A chave privada permanece no autenticador do usuário; o servidor guarda apenas os dados públicos necessários para validar uma entrada. O sistema operacional pode pedir Face ID, impressão digital, PIN ou outro autenticador disponível.

Depois do primeiro login, se a conta ainda não tiver chaves, o app apresenta uma opção para ativar esse acesso. A pessoa precisa tocar em **Ativar acesso rápido** para abrir a confirmação do dispositivo; o app não captura nem armazena dados biométricos. **Agora não** oculta a oferta naquele navegador. A lista de chaves, nomes e datas é gerida pelo Supabase Auth, sem tabela ou migration própria.

O frontend usa a API WebAuthn nativa do navegador. O projeto já inclui `@supabase/supabase-js` 2.119.2 e habilita a API experimental no cliente SSR; não é necessário instalar uma biblioteca adicional para este fluxo.

## Desenvolvimento local

O `supabase/config.toml` habilita chaves de acesso para `http://localhost:3000`, com `localhost` como RP ID. Para cadastrar e usar chaves localmente, abra o app por esse host; `127.0.0.1` não está configurado como origem WebAuthn.

## Produção

Antes de liberar a função, configure o domínio canônico em `SITE_URL` na Vercel. Esse valor tem precedência sobre `VERCEL_PROJECT_PRODUCTION_URL`; o app usa a mesma origem para decidir se o navegador pode iniciar WebAuthn. Deploy previews não são origens permitidas.

No Dashboard do Supabase, abra **Authentication → Passkeys**, habilite o recurso e configure:

- RP Display Name: `Ozma`
- RP ID: `ozma-app-mocha.vercel.app`
- RP Origins: `https://ozma-app-mocha.vercel.app`

O RP ID está ligado criptograficamente às chaves cadastradas e deve ficar estável depois do primeiro cadastro; alterá-lo invalida as passkeys existentes. O Supabase permite até cinco origens, e o app usa uma origem canônica por ambiente. A URL acima é o domínio canônico atual; deploy previews não estão incluídos. A Vercel também deve apontar `SUPABASE_URL` e a chave publicável para o projeto remoto correto.

O Supabase ainda classifica a API como experimental. As chaves ficam associadas à conta Auth e sobrevivem ao logout; remover uma delas exige uma sessão autenticada. Se o navegador não oferecer WebAuthn em contexto seguro, a entrada por senha continua disponível.

Se a interface informar que a origem não está autorizada, compare o host aberto no navegador com `SITE_URL` e com **RP Origins** no Dashboard. Se informar que o serviço está indisponível, confirme que Passkeys está habilitado no projeto Supabase usado pela Vercel; `supabase/config.toml` só controla o ambiente local.
