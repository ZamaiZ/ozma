# Chaves de acesso

O login com chave de acesso usa WebAuthn do Supabase Auth. A chave privada permanece no autenticador do usuário; o servidor guarda apenas os dados públicos necessários para validar uma entrada. O sistema operacional pode pedir Face ID, impressão digital, PIN ou outro autenticador disponível.

## Desenvolvimento local

O `supabase/config.toml` habilita chaves de acesso para `http://localhost:3000`, com `localhost` como RP ID. Para cadastrar e usar chaves localmente, abra o app por esse host; `127.0.0.1` não está configurado como origem WebAuthn.

## Produção

Antes de liberar a função, no Dashboard do Supabase abra **Authentication → Passkeys**, habilite o recurso e configure:

- RP Display Name: `Ozma`
- RP ID: `ozma-app-mocha.vercel.app`
- RP Origins: `https://ozma-app-mocha.vercel.app`

O RP ID está ligado criptograficamente às chaves cadastradas. Alterá-lo depois invalida as chaves existentes; a URL acima foi escolhida como domínio canônico do produto. Deploy previews da Vercel não estão incluídos como origens.

O Supabase ainda classifica a API como experimental. As chaves ficam associadas à conta Auth e sobrevivem ao logout; remover uma delas exige uma sessão autenticada. Se o navegador não oferecer WebAuthn em contexto seguro, a entrada por senha continua disponível.
