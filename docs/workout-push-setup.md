# Alarmes dos treinos em segundo plano

O descanso é persistido como um horário absoluto no Postgres. O Service Worker recebe o push, mostra uma notificação do sistema e executa as ações **Encerrar alarme** e **Terminar série** quando o dispositivo oferece botões de notificação. O navegador ainda pode limitar som, vibração, ações na notificação e entrega em segundo plano conforme sistema, instalação do PWA, rede e permissões.

## Configuração do ambiente

1. Gere um par VAPID fora do repositório, por exemplo com `npx web-push generate-vapid-keys`.
2. Configure `WORKOUT_PUSH_VAPID_PUBLIC_KEY` no ambiente do Next.js.
3. Configure estes secrets na Supabase Edge Function:

   - `WORKOUT_PUSH_VAPID_PUBLIC_KEY`
   - `WORKOUT_PUSH_VAPID_PRIVATE_KEY`
   - `WORKOUT_PUSH_VAPID_SUBJECT` (um `mailto:` ou URL de contato)
   - `WORKOUT_PUSH_CRON_SECRET` (segredo aleatório longo)

4. Publique a função `workout-push-dispatch`. A chave pública VAPID precisa ser a mesma no Next.js e na função; a chave privada fica apenas na função.
5. Ative `pg_cron` e `pg_net` no projeto Supabase. Guarde o URL do projeto e o mesmo `WORKOUT_PUSH_CRON_SECRET` no Supabase Vault como `project_url` e `workout_push_cron_secret`.
6. Agende a chamada abaixo pelo SQL Editor. O intervalo de 15 segundos mantém o atraso do alarme curto e a chamada tem limite de 5 segundos.

```sql
select cron.schedule(
  'dispatch-workout-rest-alarms',
  '15 seconds',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/workout-push-dispatch',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'workout_push_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 5000
    );
  $$
);
```

O projeto precisa estar em Postgres 15.1.1.61 ou posterior para aceitar intervalos de cron em segundos. Os jobs de push expiram após mudança do descanso, tentam novamente em falhas transitórias e removem inscrições que o serviço push marcou como expiradas.
