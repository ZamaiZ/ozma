# SDD ledger — plan: 2026-11-26-training-visual-motion.md + 2026-11-26-workout-push-reliability.md

## Rulings

- Ruling: Não criar worktree, executar scripts SDD baseados em Git, fazer commits ou consultar o histórico — `AGENTS.md` proíbe todo comando `git`; custo se errado: alterações locais ficam sem checkpoint e a revisão final depende de leitura manual.
- Ruling: Não carregar TDD nem criar/executar testes — `AGENTS.md` proíbe testes; custo se errado: regressões de runtime podem passar despercebidas, mitigadas por inspeção estática e revisão manual da interface.
- Ruling: Usar documentação local do Next 16.4.6 e manter Route Handlers existentes — a mudança não precisa de novas APIs do framework; custo se errado: detalhes da versão podem diferir de referências externas.

## Pre-flight

- Push Task 1 → Push Task 3: o cliente produz `WorkoutPushSetupError`, `prepareWorkoutPush`, `PreparedWorkoutPush`, `enableWorkoutPush(prepared)` e `showLocalWorkoutNotificationTest`; o cartão consome esses nomes e tipos.
- Push Task 2 → Push Task 3: o helper de áudio produz `unlockWorkoutAlarmAudio` e `closeWorkoutAlarmAudio`; ativação e ciclo da view consomem os métodos.
- As demais tarefas compartilham CSS Modules e Reveal primitivo sem contrato novo.

## Tasks

- Visual Task 1: code complete; viewport/device review remains manual.
- Visual Task 2: code complete; viewport/device review remains manual.
- Visual Task 3: code complete; viewport/device review remains manual.
- Visual Task 4: complete (`docs/architecture.md` and `.cursor/rules/interface-guidelines.mdc`).
- Push Task 1: code complete; delivery remains unverified against the deployed backend.
- Push Task 2: code complete; sound remains unverified on a physical device.
- Push Task 3: code complete; responsive/device review remains manual.
- Push Task 4: complete (`README.md` and `docs/workout-push-setup.md`).

## Static Review

- Independent review found a missing audio unlock on the resume action; fixed by unlocking audio in the same click that opens the session.
- Follow-up review found that Motion's inline `transform` could override hero centering and card hover; both now use the independent CSS `translate` property, and the reviewer confirmed the fix.
- No secrets, migrations, Cron jobs, or Supabase Edge Function code were read or changed.
- `pnpm.cmd dev:status` is not a project script in this workspace; no dev server or browser preview was started.

## Verification

- Proibidos: Git, typecheck, build, lint e testes.
- Feito: inspeção estática por arquivo, `rg` dos estados/integrações e revisão independente estática.
- Pendente: revisão visual no navegador/dispositivo e verificação ponta a ponta contra Vercel/Supabase; sem comandos de teste.
