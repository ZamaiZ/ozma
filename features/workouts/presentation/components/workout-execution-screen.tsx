"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { FaArrowLeft, FaBell, FaCheck, FaChevronDown, FaClock, FaDumbbell, FaFireFlameCurved, FaPersonRunning, FaPlay, FaRepeat, FaStopwatch } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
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
import { dismissLockScreenSetAction, dismissSessionNotifications, showLockScreenSetAction } from "../../infrastructure/http/push-client"
import { createStableWorkoutOperationId } from "../../infrastructure/http/execution-client"
import { readLocalCache, removeLocalCache, writeLocalCache } from "../../infrastructure/offline/local-store"
import { useWorkoutExecutionApi } from "../context/execution-api-context"
import { useWorkoutOwner } from "../context/workout-owner-context"
import { WorkoutExecutionSummary } from "./workout-execution-summary"
import styles from "../styles/training.module.css"

type SelectedBlock = "next" | "free" | number
type ActiveSetDraft = {
  setId: string
  repetitions: string
  loadKg: string
  restMinutes: string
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

function inputNumber(value: string) {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function playAlarm() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator)
    navigator.vibrate([220, 100, 220, 100, 420])
  try {
    const context = new AudioContext()
    const playBeep = (when: number, duration: number) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = "sine"
      oscillator.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, when)
      gain.gain.exponentialRampToValueAtTime(0.14, when + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(when)
      oscillator.stop(when + duration + 0.03)
    }
    playBeep(context.currentTime, 0.2)
    playBeep(context.currentTime + 0.34, 0.34)
    window.setTimeout(() => void context.close(), 1000)
  } catch {
    // Device notifications remain the alarm path when audio is unavailable.
  }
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
  const [restMinutes, setRestMinutes] = useState("2")
  const [setDraftReady, setSetDraftReady] = useState(false)
  const [lockScreenMessage, setLockScreenMessage] = useState<string | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [finishPending, setFinishPending] = useState(false)
  const [holdProgress, setHoldProgress] = useState(0)
  const holdStartedAt = useRef<number | null>(null)
  const holdTimer = useRef<number | null>(null)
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
      const detail = (event as CustomEvent<{ sessionId?: string; ok?: boolean; message?: string }>).detail
      if (detail?.sessionId !== sessionId) return
      setLockScreenMessage(detail.message ?? (detail.ok ? "A ação da tela bloqueada foi salva." : "A ação está aguardando sincronização."))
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
    if (holdTimer.current !== null) window.clearInterval(holdTimer.current)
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
  const selectedKind = selectedPrescription?.kind ?? "free"
  const restEndsAt = execution?.restEndsAt ? new Date(execution.restEndsAt).getTime() : null
  const remainingRest = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0

  useEffect(() => {
    setRestMinutes(String(restDefault(selectedKind) / 60))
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
      restMinutes: String(restDefault(activeSet.blockKind) / 60),
    }
    let active = true
    void readLocalCache<ActiveSetDraft>(ownerId, "set-drafts", sessionId)
      .catch(() => null)
      .then((savedDraft) => {
        if (!active || hydratingSetId.current !== activeSet.id) return
        const draft = savedDraft?.setId === activeSet.id ? savedDraft : defaultDraft
        setRepetitions(draft.repetitions)
        setLoadKg(draft.loadKg)
        setRestMinutes(draft.restMinutes)
        setLockScreenMessage(null)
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
      restMinutes,
    } satisfies ActiveSetDraft).catch(() => undefined)
  }, [activeSet?.id, loadKg, ownerId, repetitions, restMinutes, sessionId])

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
    await applyCommand({
      type: "start_set",
      blockPosition: selectedBlockPosition,
    })
  }

  async function completeSet() {
    if (!activeSet) return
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
    const restValue = inputNumber(restMinutes)
    if (restValue === null || restValue < 0 || restValue > 60) {
      setError("Informe o descanso entre 0 e 60 minutos.")
      return
    }
    const saved = await applyCommand({
      type: "complete_set",
      setId: activeSet.id,
      repetitions: repsValue,
      loadKg: loadValue,
      restSeconds: Math.round(restValue * 60),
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

  async function prepareLockScreenAction() {
    if (!execution || !activeSet) return
    const repsValue = inputNumber(repetitions)
    const loadValue = inputNumber(loadKg)
    const restValue = inputNumber(restMinutes)
    if (repsValue === null || !Number.isInteger(repsValue) || restValue === null || repsValue < 0 || restValue < 0) {
      setLockScreenMessage("Preencha repetições e descanso antes de preparar o botão.")
      return
    }
    try {
      await showLockScreenSetAction({
        ownerId,
        sessionId,
        expectedRevision: execution.revision,
        operationId: await createStableWorkoutOperationId(
          `${ownerId}:${sessionId}:${execution.revision}:${JSON.stringify({
            type: "complete_set",
            setId: activeSet.id,
            repetitions: repsValue,
            loadKg: loadValue,
            restSeconds: Math.round(restValue * 60),
          })}`
        ),
        setId: activeSet.id,
        repetitions: repsValue,
        loadKg: loadValue,
        restSeconds: Math.round(restValue * 60),
        setLabel: `${activeSet.exerciseName} · série ${activeSet.ordinal}`,
      })
      setLockScreenMessage("Botão preparado. Na tela bloqueada, toque em “Terminar série” para registrar esses valores.")
    } catch (cause) {
      setLockScreenMessage(cause instanceof Error ? cause.message : "Não foi possível preparar a ação.")
    }
  }

  function startHold() {
    holdStartedAt.current = Date.now()
    if (holdTimer.current !== null) window.clearInterval(holdTimer.current)
    holdTimer.current = window.setInterval(() => {
      const started = holdStartedAt.current
      if (started === null) return
      const progress = Math.min(1, (Date.now() - started) / 900)
      setHoldProgress(progress)
      if (progress >= 1) {
        clearHold()
        setFinishOpen(true)
      }
    }, 24)
  }

  function clearHold() {
    holdStartedAt.current = null
    if (holdTimer.current !== null) window.clearInterval(holdTimer.current)
    holdTimer.current = null
    setHoldProgress(0)
  }

  function endHold() {
    const started = holdStartedAt.current
    clearHold()
    if (started !== null && Date.now() - started >= 900) setFinishOpen(true)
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
      <header className={styles.executionHeader}>
        {onBack ? (
          <button type="button" className={styles.backLink} onClick={onBack}><FaArrowLeft aria-hidden="true" /> Treinos</button>
        ) : (
          <Link href="/training" className={styles.backLink}><FaArrowLeft aria-hidden="true" /> Treinos</Link>
        )}
        <div className={styles.executionTopline}>
          <div><span className={styles.sectionEyebrow}>EM EXECUÇÃO</span><h1>{execution.plan.name}</h1></div>
          <div className={styles.elapsedPill}><FaClock aria-hidden="true" /><span>{formatClock(elapsed)}</span></div>
        </div>
        <div className={styles.sessionMetrics}>
          <span><strong>{completedSets.length}</strong> séries</span>
          <span><strong>{totalRepetitions}</strong> reps</span>
          <span><strong>{volumeKg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</strong> kg·rep</span>
        </div>
      </header>

      {syncMessage && <div className={styles.syncBanner} role="status">{syncMessage}</div>}
      {error && <div className={styles.errorBanner} role="alert">{error}</div>}

      <section className={styles.exerciseChooser} aria-labelledby="exercise-now-heading">
        <div className={styles.exerciseChooserHeading}>
          <span className={styles.sectionEyebrow}>AGORA</span>
          <span>{currentExercise ? `${currentExercise.position} de ${execution.plan.exercises.length}` : ""}</span>
        </div>
        <label id="exercise-now-heading" className={styles.visuallyHidden} htmlFor="active-exercise">Exercício atual</label>
        <div className={styles.exerciseSelectWrap}>
          <FaDumbbell aria-hidden="true" />
          <select
            id="active-exercise"
            value={execution.currentExerciseId}
            onChange={(event) => void applyCommand({ type: "select_exercise", exerciseId: event.target.value })}
            disabled={Boolean(activeSet)}
          >
            {execution.plan.exercises.map((exercise, index) => (
              <option key={exercise.exerciseId} value={exercise.exerciseId}>{String(index + 1).padStart(2, "0")} · {exercise.exercise.name}</option>
            ))}
          </select>
          <FaChevronDown aria-hidden="true" />
        </div>
        {currentExercise && <p>{currentExercise.exercise.muscleGroupName} · {currentExercise.blocks.length ? `${currentExercise.blocks.length} bloco${currentExercise.blocks.length === 1 ? "" : "s"}` : "séries livres"}</p>}
      </section>

      {currentExercise?.blocks.length ? (
        <section className={styles.prescriptionPanel} aria-labelledby="prescription-heading">
          <div className={styles.sectionHeadingCompact}>
            <div><span className={styles.sectionEyebrow}>PRESCRIÇÃO</span><h2 id="prescription-heading">Próxima série</h2></div>
            <span>{nextBlockPosition >= 0 ? "Sequência sugerida" : "Séries prescritas completas"}</span>
          </div>
          <label className={styles.blockSelectLabel} htmlFor="active-block">Bloco para registrar</label>
          <select
            id="active-block"
            className={styles.blockSelect}
            value={selectedBlock === "next" ? "next" : selectedBlock === "free" ? "free" : String(selectedBlock)}
            onChange={(event) => setSelectedBlock(event.target.value === "next" ? "next" : event.target.value === "free" ? "free" : Number(event.target.value))}
            disabled={Boolean(activeSet)}
          >
            <option value="next">{nextBlockPosition >= 0 ? `Próximo: ${kindLabel[currentExercise.blocks[nextBlockPosition].kind]}` : "Séries prescritas completas · livre sugerida"}</option>
            {currentExercise.blocks.map((block, index) => {
              const count = execution.sets.filter((set) => set.exerciseId === currentExercise.exerciseId && set.blockPosition === index + 1 && set.completedAt).length
              return <option key={`${block.kind}-${index}`} value={String(index + 1)}>{kindLabel[block.kind]} · {count}/{block.setCount} séries · {block.repsMin}–{block.repsMax} reps</option>
            })}
            <option value="free">Série livre</option>
          </select>
          {selectedPrescription && (
            <div className={styles.prescriptionChip}>
              <span className={selectedPrescription.kind === "warmup" ? styles.kindWarmup : selectedPrescription.kind === "execution" ? styles.kindExecution : styles.kindWorking}>
                {selectedPrescription.kind === "warmup" ? <FaFireFlameCurved aria-hidden="true" /> : selectedPrescription.kind === "execution" ? <FaPersonRunning aria-hidden="true" /> : <FaDumbbell aria-hidden="true" />}
                {kindLabel[selectedPrescription.kind]}
              </span>
              <span>{selectedPrescription.setCount} séries previstas</span>
              <span>{selectedPrescription.repsMin}–{selectedPrescription.repsMax} reps</span>
              {selectedPrescription.rirTarget !== null && selectedPrescription.rirTarget !== undefined && <span>RIR {selectedPrescription.rirTarget}</span>}
            </div>
          )}
        </section>
      ) : currentExercise && (
        <section className={styles.freeSetNotice}>
          <span><FaDumbbell aria-hidden="true" /></span>
          <div><strong>Séries livres</strong><small>Defina repetições, carga e descanso ao registrar cada série.</small></div>
        </section>
      )}

      <section className={styles.setPanel} aria-labelledby="set-heading">
        <div className={styles.sectionHeadingCompact}>
          <div><span className={styles.sectionEyebrow}>{activeSet ? "SÉRIE EM ANDAMENTO" : "REGISTRO RÁPIDO"}</span><h2 id="set-heading">{activeSet ? `Série ${activeSet.ordinal}` : "Registrar série"}</h2></div>
          {activeSet && <span className={styles.activeDot}>ATIVA</span>}
        </div>

        {remainingRest > 0 && !activeSet ? (
          <div className={styles.restTimer}>
            <div className={styles.restTimerRing} aria-hidden="true"><FaStopwatch /></div>
            <span className={styles.timerCaption}>DESCANSO</span>
            <strong aria-live="polite">{formatClock(remainingRest)}</strong>
            <p>O alarme usa o horário salvo e pode tocar com a tela bloqueada.</p>
            <Button variant="outline" onClick={() => void applyCommand({ type: "acknowledge_rest" })}>Encerrar descanso</Button>
          </div>
        ) : activeSet ? (
          <>
            <div className={styles.setFields}>
              <label className={styles.fieldLabel} htmlFor="actual-reps">Repetições</label>
              <InputGroup>
                <InputGroupAddon aria-hidden="true"><FaRepeat /></InputGroupAddon>
              <InputGroupInput id="actual-reps" type="number" min={0} max={1000} step={1} inputMode="numeric" value={repetitions} onChange={(event) => setRepetitions(event.target.value)} disabled={!setDraftReady} />
              </InputGroup>
              <label className={styles.fieldLabel} htmlFor="actual-load">Carga externa · kg</label>
              <InputGroup>
                <InputGroupAddon aria-hidden="true"><FaDumbbell /></InputGroupAddon>
                <InputGroupInput id="actual-load" type="number" min={0} max={10000} step="0.5" inputMode="decimal" placeholder="Sem carga" value={loadKg} onChange={(event) => setLoadKg(event.target.value)} disabled={!setDraftReady} />
              </InputGroup>
              <label className={styles.fieldLabel} htmlFor="rest-duration">Descanso · minutos</label>
              <InputGroup>
                <InputGroupAddon aria-hidden="true"><FaStopwatch /></InputGroupAddon>
                <InputGroupInput id="rest-duration" type="number" min={0} max={60} step="0.5" inputMode="decimal" value={restMinutes} onChange={(event) => setRestMinutes(event.target.value)} disabled={!setDraftReady} />
              </InputGroup>
            </div>
            <div className={styles.activeSetActions}>
              <Button onClick={() => void completeSet()} disabled={!setDraftReady}><FaCheck aria-hidden="true" /> Concluir série</Button>
              <Button variant="outline" onClick={() => void prepareLockScreenAction()} disabled={!setDraftReady}><FaBell aria-hidden="true" /> Preparar botão de bloqueio</Button>
            </div>
            {lockScreenMessage && <p className={styles.inlineMessage} role="status">{lockScreenMessage}</p>}
            <p className={styles.smallNote}>A ação da tela bloqueada usa os valores preparados acima. A carga não informada não entra no volume.</p>
          </>
        ) : (
          <>
            <div className={styles.startSetIntro}>
              <div className={styles.startSetNumber}><FaPlay aria-hidden="true" /></div>
              <div><strong>{selectedPrescription ? `${kindLabel[selectedPrescription.kind]} · ${selectedPrescription.repsMin}–${selectedPrescription.repsMax} repetições` : "Série livre"}</strong><span>{selectedPrescription ? `${selectedPrescription.setCount} série(s) previstas neste bloco` : "Sem prescrição fixa; registre o que fizer"}</span></div>
            </div>
            <Button className={styles.beginSetButton} onClick={() => void beginSet()} disabled={!currentExercise || Boolean(activeSet) || remainingRest > 0}>
              <FaPlay aria-hidden="true" /> Iniciar série
            </Button>
            {remainingRest > 0 && <span className={styles.restShort}>Disponível em {formatClock(remainingRest)}</span>}
          </>
        )}
      </section>

      <section className={styles.setHistory} aria-labelledby="set-history-heading">
        <div className={styles.sectionHeadingCompact}>
          <div><span className={styles.sectionEyebrow}>ESTA SESSÃO</span><h2 id="set-history-heading">Séries concluídas</h2></div>
          <strong>{completedSets.length}</strong>
        </div>
        {execution.sets.length ? (
          <RevealGroup mode="viewport" staggerMs={35} animatePresence>
            {execution.sets.slice(-8).reverse().map((set) => <SetHistoryRow key={set.id} set={set} />)}
          </RevealGroup>
        ) : <p className={styles.historyEmpty}>As séries registradas vão aparecer aqui.</p>}
      </section>

      <div className={styles.finishWrap}>
        <Button
          variant="outline"
          className={styles.finishButton}
          onPointerDown={startHold}
          onPointerUp={endHold}
          onPointerCancel={clearHold}
          onPointerLeave={clearHold}
          onClick={(event) => { if (event.detail === 0) setFinishOpen(true) }}
          aria-label="Segure para iniciar o encerramento do treino"
        >
          <span className={styles.holdProgress} style={{ transform: `scaleX(${holdProgress})` }} />
          <span>Segure para finalizar o treino</span>
        </Button>
        <small>0,9 s · você poderá revisar antes de encerrar</small>
      </div>

      <AlertDialog open={finishOpen} onOpenChange={(open) => !finishPending && setFinishOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finalizar este treino?</AlertDialogTitle>
            <AlertDialogDescription>O tempo da sessão para aqui. Séries já registradas entram no resumo, e as demais ficam como não concluídas.</AlertDialogDescription>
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

