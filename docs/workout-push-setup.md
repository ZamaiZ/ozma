# Alarmes dos treinos em segundo plano

## Diagnóstico da ativação

O cartão de alarmes informa a etapa da falha:

- **Suporte do navegador:** em iPhone/iPad, adicione o Ozma à Tela de Início e abra pelo ícone instalado. Em outros aparelhos, use um navegador com Notifications, Service Worker e Push habilitados.
- **Conexão segura:** use HTTPS em produção ou `localhost` no desenvolvimento.
- **Chave pública do servidor:** confirme `WORKOUT_PUSH_VAPID_PUBLIC_KEY` no ambiente da Vercel e publique uma implantação depois de alterar variáveis. O endpoint `GET /api/workout-push/subscription` entrega somente a chave pública; a chave privada nunca vai ao navegador.
- **Service Worker:** abra o app novamente com conexão, atualize a página e tente de novo para que `/sw.js` seja instalado/atualizado.
- **Permissão de notificações:** quando bloqueada, libere a permissão nas configurações do site ou do aparelho; o navegador não pode reabrir o prompt enquanto estiver bloqueada.
- **Inscrição do dispositivo:** confira a permissão, a disponibilidade de Push no navegador e se a inscrição antiga precisa ser renovada.
- **Gravação no servidor:** entre novamente na conta e confira a migration e os logs da API/Supabase.

O botão **Testar som neste aparelho** emite um bip enquanto a página está aberta. **Testar notificação local** verifica se este aparelho mostra uma notificação; esse teste não chama o Cron nem a Edge Function. Notificações em segundo plano são exibidas pelo sistema e seguem suas configurações de som, volume, foco e bateria. A Web Notifications API não oferece um campo padrão para escolher um arquivo de som personalizado ([MDN: Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API)).

## Validação ponta a ponta após publicar o app

1. Abra o app atualizado no aparelho e ative os alarmes. A mensagem de sucesso confirma que a inscrição foi gravada na conta, não que um push real já foi entregue.
2. Use primeiro os dois testes locais do cartão para separar permissão/áudio do envio pelo servidor.
3. Inicie um treino, registre uma série com um descanso curto e deixe o app suspenso ou a tela bloqueada até o horário do alarme.
4. Se a notificação local funciona mas a real não chega, confira **Integrations → Cron → Jobs/Run History** e os logs de **Edge Functions → workout-push-dispatch** no Supabase. O Cron roda a cada 15 segundos; confira também se o app gravou a sessão no mesmo projeto Supabase que o Cron processa.
5. Se não chega som, revise volume de notificações/mídia, foco/não perturbe e economia de bateria. O app não pode substituir essas preferências do aparelho.

Esta alteração não acrescenta migration, segredo ou versão nova da Edge Function. Publique a aplicação para levar as correções do cliente e do Route Handler; só altere configurações do Supabase se os diagnósticos apontarem uma falha no Cron, na Edge Function ou nas chaves VAPID.

O guia completo e atualizado está na seção [Alarmes de treinos em segundo plano](../README.md#alarmes-de-treinos-em-segundo-plano) do README da raiz.

Ele documenta a geração e o destino das chaves, os valores para .env.local e Vercel, a migration manual nos SQL Editors local e remoto, a publicação da Edge Function pelo Dashboard, os Edge Function Secrets, o Vault e o SQL do cron.

O cron remoto só processa jobs gravados no banco remoto. Para receber alarmes com o app aberto localmente sem iniciar runtime local de função e cron, configure o app local para usar o backend remoto.
