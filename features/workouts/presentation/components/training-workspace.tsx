"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { FaArrowRight, FaClock, FaDumbbell, FaPlay } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import type { WorkoutExecution } from "../../application/contracts/execution"
import type { WorkoutLibraryItem } from "../../application/contracts/workout"
import { WorkoutError } from "../../application/errors"
import { useWorkoutExecutionApi } from "../context/execution-api-context"
import { useWorkoutApi } from "../context/workout-api-context"
import { unlockWorkoutAlarmAudio } from "../workout-alarm-audio"
import { WorkoutOrbArtwork } from "./workout-orb-artwork"
import { WorkoutExecutionScreen } from "./workout-execution-screen"
import styles from "../styles/training.module.css"

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value))
}

export function TrainingWorkspace() {
  const workoutApi = useWorkoutApi()
  const executionApi = useWorkoutExecutionApi()
  const [plans, setPlans] = useState<WorkoutLibraryItem[]>([])
  const [sessions, setSessions] = useState<WorkoutExecution[]>([])
  const [loading, setLoading] = useState(true)
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const startPending = useRef(false)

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

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <header className={styles.hero}>
        <RevealGroup mode="sequence" staggerMs={75} maxSlots={3}>
          <RevealItem className={styles.heroCopy}>
            <span className={styles.kicker}><FaDumbbell aria-hidden="true" /> EXECUÇÃO</span>
            <h1>Treinar</h1>
            <p>Registre os exercícios e as séries realizados.</p>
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
              <h3>Nenhum plano disponível</h3>
              <p>Crie um plano para iniciar uma execução.</p>
              <Button render={<Link href="/workouts/new" />}>Montar primeiro plano</Button>
            </RevealItem>
          )}
        </RevealGroup>
      </section>

      <section className={styles.bottomGrid}>
        <RevealGroup mode="viewport" staggerMs={60} maxSlots={2}>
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

