"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { FaArrowLeft, FaCheck, FaChevronDown, FaClock, FaDumbbell, FaFireFlameCurved, FaPersonRunning, FaPlay, FaRepeat, FaStopwatch } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import type { WorkoutExecution, WorkoutExecutionSet } from "../../application/contracts/execution"
import { WorkoutError } from "../../application/errors"
import { dismissLockScreenSetAction, dismissSessionNotifications } from "../../infrastructure/http/push-client"
import { readLocalCache, removeLocalCache, writeLocalCache } from "../../infrastructure/offline/local-store"
import { useWorkoutExecutionApi } from "../context/execution-api-context"
import { useWorkoutOwner } from "../context/workout-owner-context"
import { closeWorkoutAlarmAudio, playWorkoutAlarmAudio, unlockWorkoutAlarmAudio } from "../workout-alarm-audio"
import { WorkoutMediaDialog } from "./workout-media-dialog"
import { WorkoutExecutionSummary } from "./workout-execution-summary"
import styles from "../styles/training.module.css"

type SelectedBlock = "next" | "free" | number
type ActiveSetDraft = {
  setId: string
  repetitions: string
  loadKg: string
  restDuration: string
  restMinutes?: string
}

const kindLabel = {
  warmup: "Aquecimento",
  execution: "Execução",
  working: "Trabalho",
  free: "Série livre",
} as const

function restDefault(kind: string) {
  if (kind === "warmup") return 90
  if (kind === "execution") return 120
  if (kind === "working") return 150
  return 120
}

function formatClock(seconds: number) {
  const safeSeconds = Math.max(0, seconds)
  const minutes = Math.floor(safeSeconds / 60)
  const remaining = safeSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`
}

function formatRestSeconds(seconds: number) {
  return formatClock(Math.max(0, Math.floor(seconds)))
}

function formatRestInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(-4).padStart(4, "0")
  return `${digits.slice(0, 2)}:${digits.slice(2)}`
}

function parseRestInput(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const minutes = Number(match[1])
  const seconds = Number(match[2])
  if (minutes > 60 || seconds > 59 || (minutes === 60 && seconds > 0)) return null
  return minutes * 60 + seconds
}

function inputNumber(value: string) {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function playAlarm() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator)
    navigator.vibrate([220, 100, 220, 100, 420])
  playWorkoutAlarmAudio()
}

export function WorkoutExecutionScreen({ sessionId, onBack }: { sessionId: string; onBack?: () => void }) {
  const api = useWorkoutExecutionApi()
  const ownerId = useWorkoutOwner()
  const [execution, setExecution] = useState<WorkoutExecution | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const [elapsed, setElapsed] = useState(0)
  const [selectedBlock, setSelectedBlock] = useState<SelectedBlock>("next")
  const [repetitions, setRepetitions] = useState("")
  const [loadKg, setLoadKg] = useState("")
  const [restDuration, setRestDuration] = useState("02:00")
  const [setDraftReady, setSetDraftReady] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const [finishPending, setFinishPending] = useState(false)
  const alarmedDeadline = useRef<string | null>(null)
  const commandPending = useRef(false)

  const refresh = useCallback(async () => {
    const latest = await api.get(sessionId)
    setExecution(latest)
    setError(null)
    return latest
  }, [api, sessionId])

  useEffect(() => {
    let active = true
    void api.sync().then((state) => {
      if (!active) return
      if (state.error && state.pendingCount)
        setSyncMessage(`${state.error} ${state.pendingCount} ação(ões) local(is) continuam guardadas.`)
    })
    void refresh().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Não foi possível abrir a execução.")
    }).finally(() => {
      if (active) setLoading(false)
    })
    const onChanged = () => { void refresh().catch(() => undefined) }
    const onOnline = async () => {
      const state = await api.sync()
      if (state.error) setSyncMessage(`${state.error} Os dados deste dispositivo foram preservados.`)
      else setSyncMessage(state.pendingCount ? `${state.pendingCount} ação(ões) aguardam sincronização.` : null)
      void refresh().catch(() => undefined)
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        setNow(Date.now())
        void onOnline()
      }
    }
    const onWorkerResult = (event: Event) => {
      const detail = (event as CustomEvent<{ sessionId?: string }>).detail
      if (detail?.sessionId !== sessionId) return
      void refresh().catch(() => undefined)
    }
    window.addEventListener("ozma:workout-changed", onChanged)
    window.addEventListener("online", onOnline)
    window.addEventListener("ozma:workout-action-result", onWorkerResult)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      active = false
      window.removeEventListener("ozma:workout-changed", onChanged)
      window.removeEventListener("online", onOnline)
      window.removeEventListener("ozma:workout-action-result", onWorkerResult)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [api, refresh, sessionId])

  useEffect(() => {
    if (!execution || execution.status !== "active") return
    const update = () => {
      const currentTime = Date.now()
      setNow(currentTime)
      setElapsed(Math.max(0, Math.floor((currentTime - new Date(execution.startedAt).getTime()) / 1000)))
      if (execution.restEndsAt) {
        const remaining = Math.ceil((new Date(execution.restEndsAt).getTime() - currentTime) / 1000)
        if (remaining <= 0 && alarmedDeadline.current !== execution.restEndsAt) {
          alarmedDeadline.current = execution.restEndsAt
          playAlarm()
        }
      }
    }
    update()
    const timer = window.setInterval(update, 500)
    return () => window.clearInterval(timer)
  }, [execution?.startedAt, execution?.restEndsAt, execution?.status, execution])

  useEffect(() => () => {
    closeWorkoutAlarmAudio()
  }, [])

  const currentExercise = useMemo(() => {
    if (!execution) return null
    return execution.plan.exercises.find(
      (exercise) => exercise.exerciseId === execution.currentExerciseId
    ) ?? execution.plan.exercises[0] ?? null
  }, [execution])
  const activeSet = execution?.activeSetId
    ? execution.sets.find((set) => set.id === execution.activeSetId) ?? null
    : null
  const completedSets = execution?.sets.filter((set) => set.completedAt) ?? []
  const totalRepetitions = completedSets.reduce((sum, set) => sum + (set.repetitions ?? 0), 0)
  const volumeKg = completedSets.reduce((sum, set) => sum + (set.loadKg === null ? 0 : set.loadKg * (set.repetitions ?? 0)), 0)

  const nextBlockPosition = currentExercise?.blocks.findIndex((block, index) => {
    const done = execution?.sets.filter((set) => set.exerciseId === currentExercise.exerciseId && set.blockPosition === index + 1 && set.completedAt).length ?? 0
    return done < block.setCount
  }) ?? -1
  const selectedBlockPosition = selectedBlock === "next"
    ? nextBlockPosition >= 0 ? nextBlockPosition + 1 : null
    : selectedBlock === "free" ? null : selectedBlock
  const selectedPrescription = selectedBlockPosition === null
    ? null
    : currentExercise?.blocks[selectedBlockPosition - 1] ?? null
  const isFreeSelected = selectedBlock === "free"
    || !currentExercise?.blocks.length
    || (selectedBlock === "next" && nextBlockPosition < 0)
  const selectedKind = selectedPrescription?.kind ?? "free"
  const restEndsAt = execution?.restEndsAt ? new Date(execution.restEndsAt).getTime() : null
  const remainingRest = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0

  useEffect(() => {
    setRestDuration(formatRestSeconds(restDefault(selectedKind)))
  }, [selectedKind, currentExercise?.exerciseId])

  const hydratedSetId = useRef<string | null>(null)
  const hydratingSetId = useRef<string | null>(null)
  useEffect(() => {
    if (!activeSet || !execution
      || hydratedSetId.current === activeSet.id
      || hydratingSetId.current === activeSet.id) return
    hydratingSetId.current = activeSet.id
    hydratedSetId.current = null
    setSetDraftReady(false)
    const previous = [...execution.sets].reverse().find((set) =>
      set.id !== activeSet.id && set.exerciseId === activeSet.exerciseId && set.completedAt
    )
    const defaultDraft: ActiveSetDraft = {
      setId: activeSet.id,
      repetitions: String(activeSet.prescribedRepsMin ?? previous?.repetitions ?? 0),
      loadKg: previous?.loadKg === null || previous?.loadKg === undefined ? "" : String(previous.loadKg),
      restDuration: formatRestSeconds(restDefault(activeSet.blockKind)),
    }
    let active = true
    void readLocalCache<ActiveSetDraft>(ownerId, "set-drafts", sessionId)
      .catch(() => null)
      .then((savedDraft) => {
        if (!active || hydratingSetId.current !== activeSet.id) return
        const draft = savedDraft?.setId === activeSet.id ? savedDraft : defaultDraft
        const legacyRestSeconds = Number(draft.restMinutes) * 60
        const restoredRestDuration = typeof draft.restDuration === "string"
          ? draft.restDuration
          : typeof draft.restMinutes === "string" && Number.isFinite(legacyRestSeconds)
            ? formatRestSeconds(legacyRestSeconds)
            : defaultDraft.restDuration
        setRepetitions(draft.repetitions)
        setLoadKg(draft.loadKg)
        setRestDuration(restoredRestDuration)
        hydratedSetId.current = activeSet.id
        hydratingSetId.current = null
        setSetDraftReady(true)
      })
    return () => {
      active = false
      if (hydratingSetId.current === activeSet.id) hydratingSetId.current = null
    }
  }, [activeSet?.id, ownerId, sessionId])

  useEffect(() => {
    if (!activeSet || hydratedSetId.current !== activeSet.id) return
    void writeLocalCache(ownerId, "set-drafts", sessionId, {
      setId: activeSet.id,
      repetitions,
      loadKg,
      restDuration,
    } satisfies ActiveSetDraft).catch(() => undefined)
  }, [activeSet?.id, loadKg, ownerId, repetitions, restDuration, sessionId])

  async function applyCommand(command: Parameters<typeof api.command>[1]) {
    if (!execution || commandPending.current) return false
    commandPending.current = true
    setError(null)
    try {
      const updated = await api.command(sessionId, command)
      setExecution(updated)
      const sync = await api.sync()
      if (sync.error) setSyncMessage(`${sync.error} A ação ficou salva neste dispositivo.`)
      else if (!sync.pendingCount) setSyncMessage(null)
      return true
    } catch (cause) {
      setError(cause instanceof WorkoutError && cause.code === "conflict"
        ? "Outra tela alterou esta execução. Seus dados locais foram preservados; atualize para continuar."
        : cause instanceof Error ? cause.message : "Não foi possível registrar a ação.")
      return false
    } finally {
      commandPending.current = false
    }
  }

  async function beginSet() {
    if (!execution || !currentExercise || activeSet || remainingRest > 0) return
    unlockWorkoutAlarmAudio()
    await applyCommand({
      type: "start_set",
      blockPosition: selectedBlockPosition,
    })
  }

  async function completeSet() {
    if (!activeSet) return
    unlockWorkoutAlarmAudio()
    const repsValue = inputNumber(repetitions)
    if (repsValue === null || !Number.isInteger(repsValue) || repsValue < 0 || repsValue > 1000) {
      setError("Informe um número inteiro de repetições entre 0 e 1.000.")
      return
    }
    const loadValue = inputNumber(loadKg)
    if (loadKg.trim() && (loadValue === null || loadValue < 0 || loadValue > 10000)) {
      setError("Informe a carga entre 0 e 10.000 kg ou deixe o campo vazio.")
      return
    }
    const restSeconds = parseRestInput(restDuration)
    if (restSeconds === null) {
      setError("Informe o descanso em MM:SS, com segundos entre 00 e 59 e máximo de 60:00.")
      return
    }
    const saved = await applyCommand({
      type: "complete_set",
      setId: activeSet.id,
      repetitions: repsValue,
      loadKg: loadValue,
      restSeconds,
    })
    if (saved) {
      dismissLockScreenSetAction(activeSet.id)
      await removeLocalCache(ownerId, "set-drafts", sessionId).catch(() => undefined)
    }
  }

  async function finishWorkout() {
    if (!execution) return
    setFinishPending(true)
    try {
      const saved = await applyCommand({ type: "finish" })
      if (!saved) return
      dismissSessionNotifications(sessionId)
      setFinishOpen(false)
    } finally {
      setFinishPending(false)
    }
  }

  if (loading) return <main className={styles.page}><div className={styles.loadingCard} role="status">Abrindo seu treino…</div></main>
  if (!execution) return (
    <main className={styles.page}>
      <div className={styles.stateCard} role="alert">
        <FaDumbbell aria-hidden="true" />
        <h1>Não foi possível abrir o treino</h1>
        <p>{error ?? "Esta execução não está disponível neste dispositivo."}</p>
        <Button render={<Link href="/training" />}>Voltar aos treinos</Button>
      </div>
    </main>
  )
  if (execution.status === "completed")
    return <WorkoutExecutionSummary execution={execution} onBack={onBack} onUpdate={setExecution} />

  return (
    <main className={`${styles.page} ${styles.executionPage}`}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <RevealGroup mode="viewport" staggerMs={55} maxSlots={3}>
        <RevealItem key="execution-header" as="header" className={styles.executionHeader}>
          {onBack ? (
            <button type="button" className={styles.backLink} onClick={onBack}><FaArrowLeft aria-hidden="true" /> Treinos</button>
          ) : (
            <Link href="/training" className={styles.backLink}><FaArrowLeft aria-hidden="true" /> Treinos</Link>
          )}
          <div className={styles.executionTopline}>
            <div><span className={styles.sectionEyebrow}>EM ANDAMENTO</span><h1>{execution.plan.name}</h1></div>
            <div className={styles.elapsedPill}><FaClock aria-hidden="true" /><span>{formatClock(elapsed)}</span></div>
          </div>
          <div className={styles.sessionMetrics}>
            <span><strong>{completedSets.length}</strong> séries</span>
            <span><strong>{totalRepetitions}</strong> reps</span>
            <span><strong>{volumeKg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</strong> kg·rep</span>
          </div>
        </RevealItem>

        {syncMessage && <RevealItem key="execution-sync" delayMs={0} revealImmediately className={styles.syncBanner} role="status">{syncMessage}</RevealItem>}
        {error && <RevealItem key="execution-error" delayMs={0} revealImmediately className={styles.errorBanner} role="alert">{error}</RevealItem>}

        <RevealItem key="execution-tabs" className={styles.executionTabsWrap}>
          <Tabs defaultValue="current" className={styles.executionTabs}>
            <TabsList aria-label="Etapas do treino" className={styles.executionTabsList}>
              <TabsTrigger value="current"><FaDumbbell aria-hidden="true" /><span>Em andamento</span>{activeSet && <span className={styles.tabCount}>1</span>}</TabsTrigger>
              <TabsTrigger value="completed"><FaCheck aria-hidden="true" /><span>Concluídas</span><span className={styles.tabCount}>{completedSets.length}</span></TabsTrigger>
            </TabsList>

            <TabsContent value="current" className={styles.executionTabContent}>
              {currentExercise && (
                <RevealItem key="exercise-current" as="section" className={styles.exerciseCurrent} ariaLabelledBy="exercise-now-heading">
                  <WorkoutMediaDialog
                    media={currentExercise.exercise.media}
                    title={currentExercise.exercise.name}
                    className={styles.executionMedia}
                  />
                  <div className={styles.exerciseCurrentCopy}>
                    <div className={styles.exerciseChooserHeading}>
                      <span className={styles.sectionEyebrow}>EXERCÍCIO ATUAL</span>
                      <span>{currentExercise.position} de {execution.plan.exercises.length}</span>
                    </div>
                    <h2 id="exercise-now-heading">{currentExercise.exercise.name}</h2>
                    <p>{currentExercise.exercise.muscleGroupName}</p>
                    <label className={styles.blockSelectLabel} htmlFor="active-exercise">Alterar exercício</label>
                    <div className={styles.exerciseSelectWrap}>
                      <FaDumbbell aria-hidden="true" />
                      <select
                        id="active-exercise"
                        value={execution.currentExerciseId}
                        onChange={(event) => {
                          setSelectedBlock("next")
                          void applyCommand({ type: "select_exercise", exerciseId: event.target.value })
                        }}
                        disabled={Boolean(activeSet)}
                      >
                        {execution.plan.exercises.map((exercise, index) => (
                          <option key={exercise.exerciseId} value={exercise.exerciseId}>{String(index + 1).padStart(2, "0")} · {exercise.exercise.name}</option>
                        ))}
                      </select>
                      <FaChevronDown aria-hidden="true" />
                    </div>
                  </div>
                </RevealItem>
              )}

              {currentExercise?.blocks.length ? (
                <RevealItem key="prescription-panel" as="section" className={styles.prescriptionPanel} ariaLabelledBy="prescription-heading">
                  <div className={styles.sectionHeadingCompact}>
                    <div><span className={styles.sectionEyebrow}>DETALHES</span><h2 id="prescription-heading">Prescrição</h2></div>
                    <span>{currentExercise.blocks.length} {currentExercise.blocks.length === 1 ? "bloco" : "blocos"}</span>
                  </div>
                  <div className={styles.prescriptionList}>
                    {currentExercise.blocks.map((block, index) => {
                      const completedInBlock = execution.sets.filter((set) =>
                        set.exerciseId === currentExercise.exerciseId
                        && set.blockPosition === index + 1
                        && set.completedAt
                      ).length
                      return (
                        <div className={styles.prescriptionRow} key={`${block.kind}-${index}`}>
                          <span className={styles.prescriptionKind}>
                            {block.kind === "warmup" ? <FaFireFlameCurved aria-hidden="true" /> : block.kind === "execution" ? <FaPersonRunning aria-hidden="true" /> : <FaDumbbell aria-hidden="true" />}
                            {kindLabel[block.kind]}
                          </span>
                          <span><strong>{completedInBlock}/{block.setCount}</strong><small>séries</small></span>
                          <span><strong>{block.repsMin}–{block.repsMax}</strong><small>reps</small></span>
                          <span><strong>{block.rirTarget === null || block.rirTarget === undefined ? "—" : block.rirTarget}</strong><small>RIR</small></span>
                        </div>
                      )
                    })}
                  </div>
                </RevealItem>
              ) : currentExercise && (
                <RevealItem key="free-set-notice" as="section" className={styles.freeSetNotice}>
                  <span><FaDumbbell aria-hidden="true" /></span>
                  <div><strong>Séries livres</strong><small>Sem blocos prescritos</small></div>
                </RevealItem>
              )}

              <RevealItem key="set-panel" as="section" className={styles.setPanel} ariaLabelledBy="set-heading">
                <div className={styles.sectionHeadingCompact}>
                  <div><span className={styles.sectionEyebrow}>{activeSet ? "SÉRIE EM ANDAMENTO" : "REGISTRO"}</span><h2 id="set-heading">{activeSet ? `Série ${activeSet.ordinal}` : "Registrar série"}</h2></div>
                  {activeSet && <span className={styles.activeDot}>ATIVA</span>}
                </div>

                {!activeSet && currentExercise?.blocks.length ? (
                  <div className={styles.blockSelection}>
                    <label className={styles.blockSelectLabel} htmlFor="active-block">Bloco desta série</label>
                    <select
                      id="active-block"
                      className={styles.blockSelect}
                      value={selectedBlock === "next" ? "next" : selectedBlock === "free" ? "free" : String(selectedBlock)}
                      onChange={(event) => setSelectedBlock(event.target.value === "next" ? "next" : event.target.value === "free" ? "free" : Number(event.target.value))}
                    >
                      <option value="next">{nextBlockPosition >= 0 ? `Próximo bloco: ${kindLabel[currentExercise.blocks[nextBlockPosition].kind]}` : "Série livre"}</option>
                      {currentExercise.blocks.map((block, index) => (
                        <option key={`${block.kind}-${index}`} value={String(index + 1)}>{kindLabel[block.kind]}</option>
                      ))}
                      {nextBlockPosition >= 0 && <option value="free">Série livre</option>}
                    </select>
                  </div>
                ) : null}

                {remainingRest > 0 && !activeSet ? (
                  <div className={styles.restTimer}>
                    <div className={styles.restTimerRing} aria-hidden="true"><FaStopwatch /></div>
                    <span className={styles.timerCaption}>DESCANSO</span>
                    <strong aria-live="polite">{formatClock(remainingRest)}</strong>
                    <Button variant="outline" onClick={() => void applyCommand({ type: "acknowledge_rest" })}>Encerrar descanso</Button>
                  </div>
                ) : activeSet ? (
                  <>
                    <div className={styles.setFields}>
                      <div className={styles.setField}>
                        <label className={styles.fieldLabel} htmlFor="actual-reps">Repetições</label>
                        <InputGroup>
                          <InputGroupAddon aria-hidden="true"><FaRepeat /></InputGroupAddon>
                          <InputGroupInput id="actual-reps" type="number" min={0} max={1000} step={1} inputMode="numeric" value={repetitions} onChange={(event) => setRepetitions(event.target.value)} disabled={!setDraftReady} />
                        </InputGroup>
                      </div>
                      <div className={styles.setField}>
                        <label className={styles.fieldLabel} htmlFor="actual-load">Carga externa · kg</label>
                        <InputGroup>
                          <InputGroupAddon aria-hidden="true"><FaDumbbell /></InputGroupAddon>
                          <InputGroupInput id="actual-load" type="number" min={0} max={10000} step="0.5" inputMode="decimal" placeholder="Sem carga" value={loadKg} onChange={(event) => setLoadKg(event.target.value)} disabled={!setDraftReady} />
                        </InputGroup>
                      </div>
                      <div className={styles.setField}>
                        <label className={styles.fieldLabel} htmlFor="rest-duration">Descanso · MM:SS</label>
                        <InputGroup>
                          <InputGroupAddon aria-hidden="true"><FaStopwatch /></InputGroupAddon>
                          <InputGroupInput
                            id="rest-duration"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="MM:SS"
                            value={restDuration}
                            onFocus={(event) => event.currentTarget.select()}
                            onChange={(event) => {
                              const input = event.currentTarget
                              const nextValue = formatRestInput(input.value)
                              setRestDuration(nextValue)
                              requestAnimationFrame(() => input.setSelectionRange(nextValue.length, nextValue.length))
                            }}
                            disabled={!setDraftReady}
                          />
                        </InputGroup>
                      </div>
                    </div>
                    <div className={styles.activeSetActions}>
                      <Button onClick={() => void completeSet()} disabled={!setDraftReady}><FaCheck aria-hidden="true" /> Concluir série</Button>
                    </div>
                  </>
                ) : (
                  <>
                    {selectedPrescription && (
                      <div className={styles.selectedBlockLabel}>
                        <span>{kindLabel[selectedPrescription.kind]}</span>
                        <strong>{selectedPrescription.repsMin}–{selectedPrescription.repsMax} reps</strong>
                        {selectedPrescription.rirTarget !== null && selectedPrescription.rirTarget !== undefined && <strong>RIR {selectedPrescription.rirTarget}</strong>}
                      </div>
                    )}
                    <Button className={styles.beginSetButton} onClick={() => void beginSet()} disabled={!currentExercise || remainingRest > 0}>
                      <FaPlay aria-hidden="true" /> {isFreeSelected ? "Iniciar série livre" : "Iniciar série"}
                    </Button>
                  </>
                )}
              </RevealItem>
            </TabsContent>

            <TabsContent value="completed" className={styles.executionTabContent}>
              <section className={styles.setHistory} aria-labelledby="set-history-heading">
                <div className={styles.sectionHeadingCompact}>
                  <div><span className={styles.sectionEyebrow}>ESTA SESSÃO</span><h2 id="set-history-heading">Séries concluídas</h2></div>
                  <strong>{completedSets.length}</strong>
                </div>
                {completedSets.length ? (
                  <RevealGroup mode="viewport" staggerMs={35} animatePresence>
                    {[...completedSets].reverse().map((set) => <SetHistoryRow key={set.id} set={set} />)}
                  </RevealGroup>
                ) : <p className={styles.historyEmpty}>Nenhuma série concluída.</p>}
              </section>
            </TabsContent>
          </Tabs>
        </RevealItem>

        <RevealItem key="finish-action" revealImmediately className={styles.finishDock}>
          <Button
            variant="outline"
            className={styles.finishButton}
            onClick={() => setFinishOpen(true)}
            aria-label="Encerrar treino"
          >
            Encerrar treino
          </Button>
        </RevealItem>
      </RevealGroup>

      <AlertDialog open={finishOpen} onOpenChange={(open) => !finishPending && setFinishOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finalizar este treino?</AlertDialogTitle>
            <AlertDialogDescription>As séries não concluídas ficam fora do resumo.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={finishPending}>Continuar treino</AlertDialogCancel>
            <Button onClick={() => void finishWorkout()} disabled={finishPending}>{finishPending ? "Finalizando…" : "Finalizar e ver resumo"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}

function SetHistoryRow({ set }: { set: WorkoutExecutionSet }) {
  return (
    <RevealItem className={styles.setHistoryRow}>
      <span className={styles.setOrdinal}>{String(set.ordinal).padStart(2, "0")}</span>
      <span className={styles.setHistoryName}><strong>{set.exerciseName}</strong><small>{kindLabel[set.blockKind]} · {set.blockPosition === null ? "livre" : `bloco ${set.blockPosition}`}</small></span>
      <span className={styles.setHistoryValue}>{set.completedAt ? `${set.repetitions} × ${set.loadKg === null ? "—" : `${set.loadKg} kg`}` : "Em andamento"}</span>
    </RevealItem>
  )
}

