# Catálogo compartilhado e primeiro Admin confirmado

## Objetivo

Transformar a página autenticada da Ozma em um catálogo global de grupos musculares e exercícios. O primeiro usuário que confirmar o e-mail recebe também o papel de Admin; os demais continuam usuários comuns.

## Escopo

- Grupos musculares e exercícios pertencem ao catálogo global, sem `user_id`.
- Todo usuário autenticado pode consultar grupos e exercícios.
- Somente o Admin pode cadastrar grupos e exercícios.
- A tela de usuário lista os exercícios por grupo.
- A tela de Admin permite cadastrar grupos e exercícios.
- Broadcast do Postgres atualiza as telas abertas após mudanças no catálogo.
- O callback de confirmação usa `https://ozma-app-mocha.vercel.app/auth/callback`.

## Identidade e autorização

- Contas continuam sendo usuários normais do Supabase Auth.
- O papel de Admin é uma associação adicional armazenada em uma tabela singleton no schema `public`; não usar `user_metadata` nem um campo enviado pelo cliente.
- Um trigger no banco associa o primeiro usuário cujo `auth.users.email_confirmed_at` fica preenchido. A promoção acontece no momento da confirmação, não no cadastro.
- Uma migração preenche a associação com o usuário confirmado mais antigo que já exista, se houver.
- Clientes comuns não recebem permissão de inserir, editar ou apagar a associação de Admin. A vaga não reabre ao apagar a conta.
- RLS no banco autoriza as escritas do catálogo com base na identidade da sessão atual.

## Dados

- `public.muscle_groups`: UUID, nome e data de criação.
- `public.exercises`: UUID, grupo muscular, nome e data de criação.
- O nome de grupo é único sem diferenciar maiúsculas/minúsculas; o nome do exercício é único dentro do grupo.
- Grupo com exercícios não pode ser apagado por cascata.

## Realtime

- Triggers `INSERT`, `UPDATE` e `DELETE` transmitem eventos pelo Broadcast do Supabase para um tópico global do catálogo.
- O canal é privado; só usuários autenticados podem receber os eventos.
- A tela carrega um snapshot normal do banco e chama `router.refresh()` ao conectar, receber uma mudança, reconectar ou retornar à aba.
- O cookie de autenticação permanece `HttpOnly`. O cliente Realtime obtém um access token curto por uma rota do próprio app, sem persistir a sessão ou expor o refresh token.

## Fora de escopo

- Histórico de treinos, séries, cargas e hábitos pessoais.
- Edição e exclusão de grupos/exercícios na interface; esta primeira versão cobre cadastro e consulta.
- Alterações no projeto Supabase hospedado ou deploy na Vercel. O arquivo de migração fica pronto, mas não será aplicado nesta sessão.

## Configuração de confirmação

- A URL canônica é `https://ozma-app-mocha.vercel.app`.
- O app envia explicitamente o callback de confirmação e usa o domínio de produção da Vercel em ambientes Vercel.
- A URL precisa estar na lista de Redirect URLs do Supabase hospedado; o Site URL hospedado também deve apontar para o domínio canônico.
