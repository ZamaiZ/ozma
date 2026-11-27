# Alarmes de treino e confiabilidade de Push — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir pontos frágeis da ativação Push, mostrar a etapa que falha e permitir que a pessoa diferencie permissão, inscrição, entrega do push e som do dispositivo.

**Architecture:** Manter Web Push, Service Worker, Supabase, fila Postgres, Edge Function e Cron existentes. Preparar chave e Service Worker antes do gesto de permissão/subscribe, reportar erros por etapa e dar feedback honesto: inscrição gravada não significa entrega de push ou som garantidos.

**Tech Stack:** Web Push API, Notifications API, Service Worker, TypeScript, Next.js 16.4.6 Route Handlers, Supabase/Postgres, Edge Function `workout-push-dispatch`, Cron existente.

**Spec:** [2026-11-26-training-experience-design.md](../specs/2026-11-26-training-experience-design.md)

## Global Constraints

- Não executar `git`, `typecheck`, `build`, `lint` ou `test`, conforme `AGENTS.md`.
- Não criar testes nem alterar/apply migrations nesta entrega.
- Não ler, imprimir, copiar ou alterar secrets da Vercel ou do Supabase.
- Preservar os nomes e fronteiras VAPID atuais; a chave privada nunca chega ao browser.
- A solicitação de permissão e `PushManager.subscribe()` continuam sendo consequência de gesto explícito.
- Som de notificações continua sob controle do sistema operacional; não prometer emissão de som.
- Consultar a documentação local do Next.js antes de alterar Route Handlers.

## Review Focus

- Permissão `denied`: informar que a mudança deve ser feita nas permissões do site/aparelho, sem repetir um prompt impossível.
- Service Worker indisponível: a interface termina o estado de carregamento e mostra uma falha legível, sem esperar `navigator.serviceWorker.ready` indefinidamente.
- Chave VAPID inválida: falha apontada como configuração/chave, sem expor a chave nem chamar subscribe com bytes inválidos.
- Inscrição local antiga: quando a chave vinculada divergir, renovar a inscrição e substituir a associação do servidor com segurança.
- Persistência/delivery: sucesso de POST significa inscrição salva; falha posterior do Cron/Edge Function e silêncio do aparelho devem ser diagnosticáveis separadamente.

---

### Task 1: Preparação e inscrição Push por etapa

**Files:**
- Modify: `features/workouts/infrastructure/http/push-client.ts`
- Modify: `features/workouts/presentation/components/workout-runtime.tsx`
- Modify only if needed: `app/api/workout-push/subscription/route.ts`

**Interfaces:**
- Consumes: `GET/POST/DELETE /api/workout-push/subscription`, registration `/sw.js` em escopo `/` e schema atual da inscrição.
- Produces: `WorkoutPushSetupError` com etapa identificável; `prepareWorkoutPush(): Promise<PreparedWorkoutPush>` (registration, chave binária validada, inscrição local e permissão); `enableWorkoutPush(prepared: PreparedWorkoutPush): Promise<PushSubscription>`; `showLocalWorkoutNotificationTest(): Promise<void>` rotulado como teste local.

- [x] Definir etapas de erro para suporte/contexto, permissão, chave pública, Service Worker, `subscribe()` e persistência.
- [x] Preparar chave pública validada e registration ativa durante o estado de preparação da tela; adicionar timeout limitado para ausência do Service Worker.
- [x] No clique explícito, pedir permissão e chamar subscribe imediatamente após a permissão concedida; persistir `subscription.toJSON()` no endpoint atual.
- [x] Detectar uma `applicationServerKey` local diferente da chave atual; remover a inscrição antiga do servidor e do browser antes de criar a nova.
- [x] Preservar mensagens seguras por etapa e não incluir endpoint, `p256dh`, `auth` ou chaves VAPID nas mensagens.
- [x] Fazer o teste local somente por `registration.showNotification()` e identificá-lo explicitamente como local, sem alegar que validou Cron/Edge Function.
- [ ] Revisar manualmente permissão concedida/negada, suporte ausente, chave malformada e falha simulada de endpoint pela inspeção do código/estados disponíveis, sem executar testes automatizados.

### Task 2: Bip em primeiro plano

**Files:**
- Create: `features/workouts/presentation/workout-alarm-audio.ts`
- Modify: `features/workouts/presentation/components/workout-execution-screen.tsx`
- Modify: `features/workouts/presentation/components/training-workspace.tsx`

**Interfaces:**
- Produces: `unlockWorkoutAlarmAudio(): boolean`, `playWorkoutAlarmAudio(): boolean` e `closeWorkoutAlarmAudio(): void`, com um `AudioContext` reutilizável.

- [x] Criar/resumir o contexto durante o clique de ativação e reutilizá-lo para o bip de descanso em primeiro plano.
- [x] Adicionar fechamento idempotente/resetável no unmount da tela de execução.
- [x] Manter Web Push como caminho para página suspensa; não depender de `AudioContext` em background.
- [x] Revisar o timer ativo e o caso de áudio indisponível sem alterar a gravação do descanso.

### Task 3: Estados claros no cartão de alarmes

**Files:**
- Modify: `features/workouts/presentation/components/training-workspace.tsx`
- Modify: `features/workouts/presentation/styles/training.module.css`

**Interfaces:**
- Consumes: `getWorkoutPushStatus`, `enableWorkoutPush`, `showLocalWorkoutNotificationTest`, `WorkoutPushSetupError` e `unlockWorkoutAlarmAudio`.
- Produces: estados visíveis de suporte, permissão, ativação, inscrição no dispositivo, teste local e erro por etapa.

- [x] Inicializar suporte/permissão/inscrição local sem mostrar sucesso de servidor antes do POST concluir.
- [x] Chamar o desbloqueio de áudio imediatamente no clique, antes de qualquer espera assíncrona.
- [x] Em permissão negada, instruir a pessoa a liberar notificações nas configurações do navegador/aparelho.
- [x] Mostrar erro na etapa correta e manter uma ação de tentar novamente quando aplicável.
- [x] Após ativar, oferecer testes locais de notificação e som e explicar que entrega remota e som dependem do backend e do sistema operacional.
- [ ] Revisar o card a 320–576 px e no tema escuro, incluindo mensagens longas.

### Task 4: Guia operacional e passos manuais

**Files:**
- Modify: `docs/workout-push-setup.md`
- Modify: `README.md` na seção de alarmes
- Modify only if needed: `docs/architecture.md`

**Interfaces:**
- Consumes: pipeline existente e mensagens/estados finais do cliente.
- Produces: instruções de diagnóstico que separam ativação local, inscrição no banco, entrega Cron/Edge Function e configuração de som do dispositivo.

- [x] Documentar o novo fluxo de erro e o que cada sucesso confirma.
- [x] Adicionar passos de validação local (notificação de teste) e ponta a ponta (inscrição, descanso curto real, tela suspensa e inspeção de logs do dispatch).
- [x] Reafirmar onde conferir Vercel Environment, deploy posterior às variáveis, Edge Function Secrets, Vault e Cron sem incluir valores secretos.
- [x] Informar limitações de som por permissões, volume, foco e bateria do aparelho.
- [x] Re-ler README e guia de setup para confirmar que passos remotos continuam distintos dos locais.

## Manual Review

Status: não executada no navegador/dispositivo e não houve tentativa real contra Vercel/Supabase. Não houve alterações de migrations, secrets, Edge Function ou Cron.

- Ativar no próprio dispositivo e confirmar que o estado de permissão e inscrição é explícito.
- Executar uma notificação local de teste; verificar exibição e som conforme configurações do sistema.
- Para ponta a ponta, ativar, iniciar uma sessão, concluir uma série com descanso curto, suspender a aplicação e conferir a notificação e os logs da Edge Function/Cron.
- Automated tests, build, lint, typecheck, migrations e Git commands estão excluídos.
