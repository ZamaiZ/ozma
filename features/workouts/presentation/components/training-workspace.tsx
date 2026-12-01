"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { FaArrowRight, FaCheck, FaCircleInfo, FaClock, FaDumbbell, FaPlay } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { WorkoutExecution, WorkoutExecutionSet } from "../../application/contracts/execution"
import type { WorkoutLibraryItem } from "../../application/contracts/workout"
import { WorkoutError } from "../../application/errors"
import { formatExecutionDuration } from "../execution-format"
import { useWorkoutExecutionApi } from "../context/execution-api-context"
import { useWorkoutApi } from "../context/workout-api-context"
import { unlockWorkoutAlarmAudio } from "../workout-alarm-audio"
import { WorkoutOrbArtwork } from "./workout-orb-artwork"
import { WorkoutExecutionScreen } from "./workout-execution-screen"
import { WorkoutExecutionSummary } from "./workout-execution-summary"
import styles from "../styles/training.module.css"

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value))
}

function elapsedSeconds(startedAt: string, endedAt: string | null) {
  const end = endedAt ? new Date(endedAt).getTime() : Date.now()
  return Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000))
}

function summarizeExercises(sets: WorkoutExecutionSet[]) {
  const byExercise = new Map<string, {
    id: string
    name: string
    position: number
    sets: WorkoutExecutionSet[]
  }>()

  for (const set of sets) {
    const group = byExercise.get(set.exerciseId)
    if (group) {
      group.sets.push(set)
    } else {
      byExercise.set(set.exerciseId, {
        id: set.exerciseId,
        name: set.exerciseName,
        position: set.exercisePosition,
        sets: [set],
      })
    }
  }

  return [...byExercise.values()].sort((a, b) => a.position - b.position)
}

function setCountLabel(sets: WorkoutExecutionSet[]) {
  const completed = sets.filter((set) => set.completedAt).length
  return completed === sets.length
    ? `${sets.length} ${sets.length === 1 ? "série" : "séries"}`
    : `${completed}/${sets.length} séries`
}

export function TrainingWorkspace() {
  const workoutApi = useWorkoutApi()
  const executionApi = useWorkoutExecutionApi()
  const [plans, setPlans] = useState<WorkoutLibraryItem[]>([])
  const [sessions, setSessions] = useState<WorkoutExecution[]>([])
  const [loading, setLoading] = useState(true)
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [selectedHistorySessionId, setSelectedHistorySessionId] = useState<string | null>(null)
  const startPending = useRef(false)

  const refresh = useCallback(async () => {
    await executionApi.sync()
    const [planItems, executionItems] = await Promise.all([
      workoutApi.list(),
      executionApi.list(),
    ])
    setPlans(planItems)
    setSessions(executionItems)
  }, [executionApi, workoutApi])

  useEffect(() => {
    try {
      if (sessionStorage.getItem("ozma:workout-discard-notice") === "pending") {
        sessionStorage.removeItem("ozma:workout-discard-notice")
        setNotice("A remoção ficou pendente neste dispositivo e será sincronizada assim que possível.")
      }
    } catch {
      // A sessão continua removida localmente mesmo se o aviso não puder ser restaurado.
    }
  }, [])

  useEffect(() => {
    let active = true
    void refresh().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar seus treinos.")
    }).finally(() => {
      if (active) setLoading(false)
    })
    const onChanged = () => {
      void refresh().catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Não foi possível atualizar seus treinos.")
      })
    }
    const onOnline = () => { onChanged() }
    window.addEventListener("ozma:workout-changed", onChanged)
    window.addEventListener("online", onOnline)
    return () => {
      active = false
      window.removeEventListener("ozma:workout-changed", onChanged)
      window.removeEventListener("online", onOnline)
    }
  }, [executionApi, refresh])

  const activeSession = sessions.find((session) => session.status === "active") ?? null
  const history = useMemo(() => sessions
    .filter((session) => session.status === "completed")
    .sort((a, b) => new Date(b.endedAt ?? b.startedAt).getTime() - new Date(a.endedAt ?? a.startedAt).getTime()), [sessions])
  const selectedHistorySession = history.find((session) => session.id === selectedHistorySessionId) ?? null

  async function start(plan: WorkoutLibraryItem) {
    setNotice(null)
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

  function updateHistorySession(updated: WorkoutExecution) {
    setSessions((current) => current.map((session) => session.id === updated.id ? updated : session))
  }

  function returnToWorkspace() {
    setSelectedSessionId(null)
    void executionApi.list().then((items) => {
      setSessions(items)
      setError(null)
    }).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "NÃ£o foi possÃ­vel atualizar seus treinos.")
    })
  }

  function returnAfterDiscard(pendingSync: boolean) {
    const discardedSessionId = selectedSessionId
    setSelectedSessionId(null)
    setSelectedHistorySessionId(null)
    setSessions((current) => current.filter((session) => session.id !== discardedSessionId))
    setError(null)
    setNotice(pendingSync
      ? "A remoção ficou pendente neste dispositivo e será sincronizada assim que possível."
      : null)
    void executionApi.list().then(setSessions).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar seus treinos.")
    })
  }

  if (selectedSessionId)
    return <WorkoutExecutionScreen sessionId={selectedSessionId} onBack={returnToWorkspace} onDiscard={returnAfterDiscard} />

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <header className={styles.hero}>
        <RevealGroup mode="sequence" staggerMs={60} maxSlots={2}>
          <RevealItem className={styles.heroOrb} ariaHidden>
            <WorkoutOrbArtwork variant="training" />
          </RevealItem>
          <RevealItem className={styles.heroCopy}>
            <span className={styles.kicker}><FaDumbbell aria-hidden="true" /> TREINAR</span>
            <h1>Treinar</h1>
            <p>Escolha um plano ou retome sua execução.</p>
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

      {error && <RevealItem delayMs={0} revealImmediately className={styles.errorBanner} role="alert">{error}</RevealItem>}
      {notice && <RevealItem delayMs={0} revealImmediately className={styles.noticeBanner} role="status"><FaCircleInfo aria-hidden="true" />{notice}</RevealItem>}

      <Tabs defaultValue="library" className={styles.workspaceTabs}>
        <TabsList aria-label="Área de treinos" className={styles.workspaceTabsList}>
          <TabsTrigger value="library"><FaDumbbell aria-hidden="true" /> Biblioteca <span className={styles.tabCount}>{plans.length}</span></TabsTrigger>
          <TabsTrigger value="history"><FaClock aria-hidden="true" /> Histórico <span className={styles.tabCount}>{history.length}</span></TabsTrigger>
        </TabsList>

        <TabsContent value="library" className={styles.workspaceTabContent}>
          <section className={styles.section} aria-labelledby="plans-heading">
            <RevealGroup mode="viewport" staggerMs={55} maxSlots={3} animatePresence>
              <RevealItem key="plan-heading" className={styles.sectionHeading}>
                <div>
                  <span className={styles.sectionEyebrow}>SUA BIBLIOTECA</span>
                  <h2 id="plans-heading">Planos disponíveis</h2>
                </div>
                <Button nativeButton={false} variant="outline" render={<Link href="/workouts" />}>Editar planos</Button>
              </RevealItem>

              {loading ? (
                <RevealItem key="plans-loading" className={styles.planGrid} ariaLabel="Carregando planos">
                  {[0, 1, 2].map((item) => <div className={styles.skeleton} key={item} />)}
                </RevealItem>
              ) : plans.length ? (
                <RevealItem key="plans-list" className={styles.planGrid}>
                  <RevealGroup mode="viewport" staggerMs={45} maxSlots={3}>
                    {plans.map((plan, index) => (
                      <RevealItem as="article" className={styles.planCard} key={plan.id}>
                        <div className={styles.planAccent} aria-hidden="true" />
                        <span className={styles.planNumber}>{String(index + 1).padStart(2, "0")}</span>
                        <div className={styles.planIcon}><FaDumbbell aria-hidden="true" /></div>
                        <h3>{plan.name}</h3>
                        <p>{plan.exerciseCount} exercício{plan.exerciseCount === 1 ? "" : "s"} · {plan.setCount} série{plan.setCount === 1 ? "" : "s"}</p>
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
                  <Button nativeButton={false} render={<Link href="/workouts/new" />}>Montar primeiro plano</Button>
                </RevealItem>
              )}
            </RevealGroup>
          </section>
        </TabsContent>

        <TabsContent value="history" className={styles.workspaceTabContent}>
          <section className={`${styles.historyCard} ${styles.workspaceHistory}`} aria-labelledby="history-heading">
            <div className={styles.sectionHeadingCompact}>
              <div>
                <span className={styles.sectionEyebrow}>REGISTRO</span>
                <h2 id="history-heading">Treinos concluídos</h2>
              </div>
              <FaClock aria-hidden="true" />
            </div>
            {loading ? (
              <div className={styles.historyLoading} role="status">Carregando histórico…</div>
            ) : history.length ? (
              <Accordion multiple defaultValue={[]} className={styles.historyAccordion}>
                {history.map((session) => {
                  const completedSets = session.sets.filter((set) => set.completedAt)
                  const exerciseGroups = summarizeExercises(session.sets)
                  const sessionDate = session.endedAt ?? session.startedAt
                  return (
                    <AccordionItem key={session.id} value={session.id} className={styles.historyItem}>
                      <AccordionTrigger headingLevel="h3" indicator="rotate" className={styles.historyTrigger}>
                        <span className={styles.historyEntryIcon}><FaDumbbell aria-hidden="true" /></span>
                        <span className={styles.historyEntryMain}>
                          <strong>{session.plan.name}</strong>
                          <small>{formatDate(sessionDate)} · {formatExecutionDuration(elapsedSeconds(session.startedAt, session.endedAt))}</small>
                        </span>
                        <span className={styles.historyStats}>
                          <span><FaCheck aria-hidden="true" /> {completedSets.length} séries</span>
                          <span>{exerciseGroups.length} exercícios</span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className={styles.historyAccordionContent}>
                        <ul className={styles.historyExerciseList}>
                          {exerciseGroups.map((group) => (
                            <li key={group.id}>
                              <span>{group.name}</span>
                              <strong>{setCountLabel(group.sets)}</strong>
                            </li>
                          ))}
                        </ul>
                        <Button variant="link" className={styles.historyDetailsLink} onClick={() => setSelectedHistorySessionId(session.id)}>
                          Ver detalhes <FaArrowRight aria-hidden="true" />
                        </Button>
                      </AccordionContent>
                    </AccordionItem>
                  )
                })}
              </Accordion>
            ) : (
              <p className={styles.historyEmpty}>Os treinos concluídos aparecerão aqui.</p>
            )}
          </section>
        </TabsContent>
      </Tabs>

      <Sheet
        open={selectedHistorySession !== null}
        onOpenChange={(open) => { if (!open) setSelectedHistorySessionId(null) }}
      >
        <SheetContent side="right" mobileSide="bottom" className={styles.historySheet}>
          {selectedHistorySession && (
            <>
              <SheetHeader className={styles.historySheetHeader}>
                <SheetTitle>{selectedHistorySession.plan.name}</SheetTitle>
                <SheetDescription>
                  {formatDate(selectedHistorySession.endedAt ?? selectedHistorySession.startedAt)} · {formatExecutionDuration(elapsedSeconds(selectedHistorySession.startedAt, selectedHistorySession.endedAt))}
                </SheetDescription>
              </SheetHeader>
              <WorkoutExecutionSummary
                execution={selectedHistorySession}
                onUpdate={updateHistorySession}
                presentation="sheet"
              />
            </>
          )}
        </SheetContent>
      </Sheet>
    </main>
  )
}
