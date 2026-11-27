"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { FaArrowRight, FaBell, FaClock, FaDumbbell, FaPlay, FaVolumeHigh } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import type { WorkoutExecution } from "../../application/contracts/execution"
import type { WorkoutLibraryItem } from "../../application/contracts/workout"
import { WorkoutError } from "../../application/errors"
import { useWorkoutExecutionApi } from "../context/execution-api-context"
import { useWorkoutApi } from "../context/workout-api-context"
import {
  enableWorkoutPush,
  prepareWorkoutPush,
  removeStaleWorkoutPush,
  showLocalWorkoutNotificationTest,
  WorkoutPushSetupError,
  type PreparedWorkoutPush,
  type WorkoutPushSetupStage,
} from "../../infrastructure/http/push-client"
import { testWorkoutAlarmAudio, unlockWorkoutAlarmAudio } from "../workout-alarm-audio"
import { WorkoutOrbArtwork } from "./workout-orb-artwork"
import { WorkoutExecutionScreen } from "./workout-execution-screen"
import styles from "../styles/training.module.css"

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value))
}

const pushStageLabel: Record<WorkoutPushSetupStage, string> = {
  support: "Suporte do navegador",
  "secure-context": "Conexão segura",
  permission: "Permissão de notificações",
  "public-key": "Chave pública do servidor",
  "service-worker": "Service Worker",
  subscription: "Inscrição do dispositivo",
  server: "Gravação no servidor",
  "local-test": "Teste local",
}

function pushFailureMessage(cause: unknown) {
  return cause instanceof WorkoutPushSetupError
    ? `${pushStageLabel[cause.stage]}: ${cause.message}`
    : cause instanceof Error
      ? cause.message
      : "Não foi possível preparar os alarmes neste dispositivo."
}

export function TrainingWorkspace() {
  const workoutApi = useWorkoutApi()
  const executionApi = useWorkoutExecutionApi()
  const [plans, setPlans] = useState<WorkoutLibraryItem[]>([])
  const [sessions, setSessions] = useState<WorkoutExecution[]>([])
  const [loading, setLoading] = useState(true)
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pushMessage, setPushMessage] = useState<string | null>(null)
  const [pushError, setPushError] = useState<string | null>(null)
  const [pushPreparation, setPushPreparation] = useState<PreparedWorkoutPush | null>(null)
  const [pushPreparing, setPushPreparing] = useState(true)
  const [pushRegistered, setPushRegistered] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [pushTestBusy, setPushTestBusy] = useState(false)
  const [pushSoundBusy, setPushSoundBusy] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const startPending = useRef(false)

  useEffect(() => {
    let active = true
    void prepareWorkoutPush().then((prepared) => {
      if (active) {
        setPushPreparation(prepared)
        setPushError(prepared.permission === "denied"
          ? pushFailureMessage(new WorkoutPushSetupError(
              "permission",
              "As notificações estão bloqueadas. Libere-as nas configurações do navegador ou do aparelho e recarregue o app."
            ))
          : null)
      }
    }).catch((cause: unknown) => {
      if (active) setPushError(pushFailureMessage(cause))
    }).finally(() => {
      if (active) setPushPreparing(false)
    })
    return () => { active = false }
  }, [])

  const refresh = useCallback(async () => {
    const syncState = await executionApi.sync()
    const [planItems, executionItems] = await Promise.all([
      workoutApi.list(),
      executionApi.list(),
    ])
    setPlans(planItems)
    setSessions(executionItems)
    setError(syncState.error && syncState.pendingCount
      ? `${syncState.error} ${syncState.pendingCount} ação(ões) local(is) continuam guardadas.`
      : null)
  }, [executionApi, workoutApi])

  useEffect(() => {
    let active = true
    void refresh().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar seus treinos.")
    }).finally(() => {
      if (active) setLoading(false)
    })
    const onChanged = () => { void refresh().catch(() => undefined) }
    const onOnline = async () => {
      setSyncing(true)
      const state = await executionApi.sync()
      setSyncing(false)
      if (state.error) setError(`${state.error} Seus dados locais continuam guardados.`)
      void refresh().catch(() => undefined)
    }
    window.addEventListener("ozma:workout-changed", onChanged)
    window.addEventListener("online", onOnline)
    return () => {
      active = false
      window.removeEventListener("ozma:workout-changed", onChanged)
      window.removeEventListener("online", onOnline)
    }
  }, [executionApi, refresh])

  const activeSession = sessions.find((session) => session.status === "active") ?? null
  const history = sessions.filter((session) => session.status === "completed").slice(0, 5)

  async function start(plan: WorkoutLibraryItem) {
    unlockWorkoutAlarmAudio()
    if (activeSession) {
      setSelectedSessionId(activeSession.id)
      return
    }
    if (startPending.current) return
    startPending.current = true
    setBusyPlanId(plan.id)
    setError(null)
    try {
      const detail = await workoutApi.get(plan.id)
      const session = await executionApi.start(detail)
      setSessions((current) => [session, ...current.filter((item) => item.id !== session.id)])
      setSelectedSessionId(session.id)
    } catch (cause) {
      setError(cause instanceof WorkoutError && cause.code === "in_use"
        ? "Já há uma execução aberta nesta conta. Atualize a lista para retomá-la."
        : cause instanceof Error ? cause.message : "Não foi possível iniciar o treino.")
      void refresh().catch(() => undefined)
    } finally {
      startPending.current = false
      setBusyPlanId(null)
    }
  }

  if (selectedSessionId)
    return <WorkoutExecutionScreen sessionId={selectedSessionId} onBack={() => setSelectedSessionId(null)} />

  async function enableAlarms() {
    setPushBusy(true)
    setPushMessage(null)
    setPushError(null)
    try {
      if (!pushPreparation) {
        setPushPreparing(true)
        const prepared = await prepareWorkoutPush()
        setPushPreparation(prepared)
        if (prepared.permission === "denied") {
          setPushError(pushFailureMessage(new WorkoutPushSetupError(
            "permission",
            "As notificações estão bloqueadas. Libere-as nas configurações do navegador ou do aparelho e recarregue o app."
          )))
        } else {
          setPushMessage("Configuração pronta. Toque novamente para ativar as notificações.")
        }
        return
      }
      if (pushPreparation.needsRenewal) {
        await removeStaleWorkoutPush(pushPreparation)
        const prepared = await prepareWorkoutPush()
        setPushPreparation(prepared)
        setPushRegistered(false)
        setPushMessage("A inscrição antiga foi removida. Toque novamente para criar uma inscrição atualizada.")
        return
      }
      if (pushPreparation.permission === "denied" || Notification.permission === "denied")
        throw new WorkoutPushSetupError(
          "permission",
          "As notificações estão bloqueadas. Libere-as nas permissões do navegador ou do aparelho e tente novamente."
        )

      const enablingPush = enableWorkoutPush(pushPreparation)
      unlockWorkoutAlarmAudio()
      await enablingPush
      setPushRegistered(true)
      setPushMessage("Inscrição salva na sua conta. O teste abaixo verifica a notificação local neste dispositivo.")
    } catch (cause) {
      if (cause instanceof WorkoutPushSetupError
        && cause.stage === "permission"
        && typeof Notification !== "undefined"
        && Notification.permission === "denied"
        && pushPreparation)
        setPushPreparation({ ...pushPreparation, permission: "denied" })
      setPushError(pushFailureMessage(cause))
    } finally {
      setPushBusy(false)
      setPushPreparing(false)
    }
  }

  async function testLocalAlarm() {
    if (!pushPreparation) return
    setPushTestBusy(true)
    setPushMessage(null)
    setPushError(null)
    try {
      await showLocalWorkoutNotificationTest(pushPreparation)
      setPushMessage("Notificação local exibida. O som depende das configurações deste aparelho.")
    } catch (cause) {
      setPushError(pushFailureMessage(cause))
    } finally {
      setPushTestBusy(false)
    }
  }

  async function testAlarmSound() {
    setPushSoundBusy(true)
    setPushMessage(null)
    setPushError(null)
    try {
      const played = await testWorkoutAlarmAudio()
      setPushMessage(played
        ? "Som de teste tocado neste dispositivo. Com a tela suspensa, o som segue as configurações do sistema."
        : "O navegador bloqueou o áudio. Toque novamente com o aparelho desbloqueado e confira o volume de mídia.")
    } finally {
      setPushSoundBusy(false)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <header className={styles.hero}>
        <RevealGroup mode="sequence" staggerMs={75} maxSlots={3}>
          <RevealItem className={styles.heroCopy}>
            <span className={styles.kicker}><FaDumbbell aria-hidden="true" /> EXECUÇÃO</span>
            <h1>Treinar, no seu ritmo.</h1>
            <p>O plano orienta a sequência. Você registra o que realmente fez, série por série.</p>
          </RevealItem>
          <RevealItem className={styles.heroOrb} ariaHidden>
            <WorkoutOrbArtwork variant="training" />
          </RevealItem>
        </RevealGroup>
      </header>

      {activeSession && (
        <RevealItem className={styles.resumeCard}>
          <div className={styles.resumeIcon}><FaPlay aria-hidden="true" /></div>
          <div className={styles.resumeCopy}>
            <span>EXECUÇÃO EM ANDAMENTO</span>
            <h2>{activeSession.plan.name}</h2>
            <p>Iniciada {formatDate(activeSession.startedAt)} · {activeSession.sets.filter((set) => set.completedAt).length} séries concluídas</p>
          </div>
          <Button onClick={() => {
            unlockWorkoutAlarmAudio()
            setSelectedSessionId(activeSession.id)
          }}>
            Retomar <FaArrowRight aria-hidden="true" />
          </Button>
        </RevealItem>
      )}

      <section className={styles.section} aria-labelledby="plans-heading">
        <RevealGroup mode="viewport" staggerMs={65} maxSlots={3} animatePresence>
          <RevealItem key="plan-heading" className={styles.sectionHeading}>
            <div>
              <span className={styles.sectionEyebrow}>SUA BIBLIOTECA</span>
              <h2 id="plans-heading">Planos disponíveis</h2>
            </div>
            <Button variant="outline" render={<Link href="/workouts" />}>Editar planos</Button>
          </RevealItem>

          {error && <RevealItem key="plan-error" delayMs={0} revealImmediately className={styles.errorBanner} role="alert">{error}</RevealItem>}
          {syncing && <RevealItem key="plan-sync" delayMs={0} revealImmediately className={styles.syncBanner} role="status">Sincronizando ações guardadas neste dispositivo…</RevealItem>}

          {loading ? (
            <RevealItem key="plans-loading" className={styles.planGrid} ariaLabel="Carregando planos">
              {[0, 1, 2].map((item) => <div className={styles.skeleton} key={item} />)}
            </RevealItem>
          ) : plans.length ? (
            <RevealItem key="plans-list" className={styles.planGrid}>
              <RevealGroup mode="viewport" staggerMs={55} maxSlots={3}>
              {plans.map((plan, index) => (
                <RevealItem as="article" className={styles.planCard} key={plan.id}>
                  <div className={styles.planAccent} aria-hidden="true" />
                  <span className={styles.planNumber}>{String(index + 1).padStart(2, "0")}</span>
                  <div className={styles.planIcon}><FaDumbbell aria-hidden="true" /></div>
                  <h3>{plan.name}</h3>
                  <p>{plan.exerciseCount} exercício{plan.exerciseCount === 1 ? "" : "s"} · {plan.blockCount} bloco{plan.blockCount === 1 ? "" : "s"}</p>
                  <Button className={styles.startButton} onClick={() => void start(plan)} disabled={Boolean(busyPlanId) || Boolean(activeSession)}>
                    {busyPlanId === plan.id ? "Abrindo…" : activeSession ? "Execução aberta" : "Iniciar treino"}
                    <FaArrowRight aria-hidden="true" />
                  </Button>
                </RevealItem>
              ))}
              </RevealGroup>
            </RevealItem>
          ) : (
            <RevealItem key="plans-empty" className={styles.emptyCard}>
              <div className={styles.emptyIcon}><FaDumbbell aria-hidden="true" /></div>
              <h3>Crie um plano para começar</h3>
              <p>As execuções sempre partem de um plano salvo. Exercícios sem blocos podem ser registrados como séries livres.</p>
              <Button render={<Link href="/workouts/new" />}>Montar primeiro plano</Button>
            </RevealItem>
          )}
        </RevealGroup>
      </section>

      <section className={styles.bottomGrid}>
        <RevealGroup mode="viewport" staggerMs={60} maxSlots={2}>
        <RevealItem className={styles.alarmCard}>
          <div className={styles.alarmIcon}><FaBell aria-hidden="true" /></div>
          <div className={styles.alarmCopy}>
            <span className={styles.sectionEyebrow}>TELA BLOQUEADA</span>
            <h2>Receba o alarme do descanso</h2>
            <p>Com a tela suspensa, o servidor agenda o aviso pelo horário salvo. Volume, foco e som da notificação seguem as configurações do aparelho.</p>
            {pushMessage && <p className={styles.inlineMessage} role="status">{pushMessage}</p>}
            {pushError && <p className={styles.pushError} role="alert">{pushError}</p>}
          </div>
          <div className={styles.alarmActions}>
            <Button
              variant="outline"
              onClick={() => void enableAlarms()}
              disabled={pushBusy || pushPreparing || pushPreparation?.permission === "denied"}
            >
              {pushBusy ? "Ativando…" : pushPreparing ? "Preparando…" : pushPreparation?.permission === "denied" ? "Permissão bloqueada" : pushError && !pushPreparation ? "Tentar novamente" : pushPreparation?.needsRenewal ? "Renovar inscrição" : pushRegistered ? "Alarmes ativados" : pushPreparation?.localSubscription ? "Sincronizar inscrição" : "Ativar alarmes"}
            </Button>
            <Button variant="ghost" onClick={() => void testAlarmSound()} disabled={pushSoundBusy}>
              <FaVolumeHigh aria-hidden="true" />
              {pushSoundBusy ? "Testando som…" : "Testar som neste aparelho"}
            </Button>
            {pushPreparation && pushPreparation.permission === "granted" && (
              <Button variant="ghost" onClick={() => void testLocalAlarm()} disabled={pushTestBusy || pushPreparing}>
                <FaBell aria-hidden="true" />
                {pushTestBusy ? "Enviando…" : "Testar notificação local"}
              </Button>
            )}
          </div>
        </RevealItem>

        <RevealItem className={styles.historyCard}>
          <div className={styles.sectionHeadingCompact}>
            <div>
              <span className={styles.sectionEyebrow}>REGISTRO</span>
              <h2>Últimos treinos</h2>
            </div>
            <FaClock aria-hidden="true" />
          </div>
          {history.length ? (
            <ul className={styles.historyList}>
              <RevealGroup mode="viewport" staggerMs={35} maxSlots={4}>
              {history.map((session) => (
                <RevealItem as="li" key={session.id}>
                  <button type="button" onClick={() => setSelectedSessionId(session.id)}>
                    <span><strong>{session.plan.name}</strong><small>{formatDate(session.endedAt ?? session.startedAt)}</small></span>
                    <span className={styles.historyStats}>{session.sets.filter((set) => set.completedAt).length} séries <FaArrowRight aria-hidden="true" /></span>
                  </button>
                </RevealItem>
              ))}
              </RevealGroup>
            </ul>
          ) : (
            <p className={styles.historyEmpty}>Os treinos finalizados aparecem aqui.</p>
          )}
        </RevealItem>
        </RevealGroup>
      </section>
    </main>
  )
}

