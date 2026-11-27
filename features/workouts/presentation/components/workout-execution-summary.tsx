"use client"

import { useState } from "react"
import type { SVGProps } from "react"
import Link from "next/link"
import { FaCarSide, FaCheck, FaClock, FaDumbbell, FaPenToSquare, FaPlane, FaRepeat, FaXmark } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import type { WorkoutExecution } from "../../application/contracts/execution"
import { WorkoutError } from "../../application/errors"
import { useWorkoutExecutionApi } from "../context/execution-api-context"
import { formatExecutionDuration } from "../execution-format"
import styles from "../styles/training.module.css"

const carLoadKg = 1700
const a320LoadKg = 73500
const blueWhaleLoadKg = 150000

function elapsedSeconds(startedAt: string, endedAt: string | null) {
  const end = endedAt ? new Date(endedAt).getTime() : Date.now()
  return Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000))
}

export function WorkoutExecutionSummary({ execution, onBack, onUpdate }: {
  execution: WorkoutExecution
  onBack?: () => void
  onUpdate: (execution: WorkoutExecution) => void
}) {
  const executionApi = useWorkoutExecutionApi()
  const [editingSetId, setEditingSetId] = useState<string | null>(null)
  const [editRepetitions, setEditRepetitions] = useState("")
  const [editLoadKg, setEditLoadKg] = useState("")
  const [editMessage, setEditMessage] = useState<string | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const completedSets = execution.sets.filter((set) => set.completedAt)
  const repetitions = completedSets.reduce((sum, set) => sum + (set.repetitions ?? 0), 0)
  const volumeKg = completedSets.reduce((sum, set) =>
    sum + (set.loadKg === null ? 0 : set.loadKg * (set.repetitions ?? 0)), 0
  )
  const restSeconds = completedSets.reduce((sum, set) => sum + set.actualRestSeconds, 0)
  const workSeconds = completedSets.reduce((sum, set) => {
    if (!set.completedAt) return sum
    return sum + Math.max(0, Math.floor((new Date(set.completedAt).getTime() - new Date(set.startedAt).getTime()) / 1000))
  }, 0)
  const sessionSeconds = elapsedSeconds(execution.startedAt, execution.endedAt)
  const equivalent = volumeKg >= blueWhaleLoadKg
    ? { kind: "whale", label: `${(volumeKg / blueWhaleLoadKg).toFixed(1)} baleias-azuis`, note: "massa aproximada de uma baleia-azul adulta" }
    : volumeKg >= a320LoadKg
      ? { kind: "plane", label: `${(volumeKg / a320LoadKg).toFixed(1)} aviões A320`, note: "peso máximo de decolagem aproximado" }
      : { kind: "car", label: `${(volumeKg / carLoadKg).toFixed(1)} carros`, note: "carro de passeio estimado em 1,7 t" }

  function beginEdit(setId: string, reps: number | null, load: number | null) {
    setEditingSetId(setId)
    setEditRepetitions(String(reps ?? 0))
    setEditLoadKg(load === null ? "" : String(load))
    setEditMessage(null)
  }

  async function saveEdit() {
    if (!editingSetId) return
    const reps = Number(editRepetitions)
    const load = editLoadKg.trim() ? Number(editLoadKg) : null
    if (!Number.isInteger(reps) || reps < 0 || reps > 1000 || (load !== null && (!Number.isFinite(load) || load < 0 || load > 10000))) {
      setEditMessage("Confira as repetições e a carga antes de salvar.")
      return
    }
    setSavingEdit(true)
    setEditMessage(null)
    try {
      const updated = await executionApi.command(execution.id, {
        type: "edit_set",
        setId: editingSetId,
        repetitions: reps,
        loadKg: load,
      })
      onUpdate(updated)
      const sync = await executionApi.sync()
      setEditMessage(sync.error && sync.pendingCount
        ? `${sync.error} A correção está guardada neste dispositivo.`
        : "Correção salva.")
      if (!sync.pendingCount) setEditingSetId(null)
    } catch (cause) {
      setEditMessage(cause instanceof WorkoutError && cause.code === "conflict"
        ? "Outra tela atualizou esta execução. A correção local foi preservada."
        : cause instanceof Error ? cause.message : "Não foi possível corrigir a série.")
    } finally {
      setSavingEdit(false)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <section className={styles.summaryHero}>
        <RevealGroup mode="sequence" staggerMs={80} maxSlots={4}>
          <RevealItem className={styles.summaryEyebrow}>TREINO FINALIZADO</RevealItem>
          <RevealItem><h1>{execution.plan.name}</h1></RevealItem>
          <RevealItem><p>Um registro real do que você fez, sem estimar cargas que não informou.</p></RevealItem>
          <RevealItem className={styles.volumeFeature}>
            <span className={styles.volumeIcon}><FaDumbbell aria-hidden="true" /></span>
            <span><small>VOLUME REGISTRADO</small><strong>{volumeKg.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg</strong></span>
          </RevealItem>
          {volumeKg > 0 && (
            <RevealItem className={styles.equivalence}>
              <span className={styles.equivalenceIcon}>
                {equivalent.kind === "whale" ? <WhaleIcon aria-hidden="true" /> : equivalent.kind === "plane" ? <FaPlane aria-hidden="true" /> : <FaCarSide aria-hidden="true" />}
              </span>
              <span><small>ISSO EQUIVALE A APROXIMADAMENTE</small><strong>{equivalent.label}</strong><em>{equivalent.note}</em></span>
            </RevealItem>
          )}
        </RevealGroup>
      </section>

      <section className={styles.summaryStats} aria-label="Resumo da sessão">
        <RevealGroup mode="viewport" staggerMs={60} maxSlots={4}>
          <RevealItem className={styles.summaryStat}><span>SESSÃO</span><strong>{formatExecutionDuration(sessionSeconds)}</strong><small><FaClock aria-hidden="true" /> tempo total</small></RevealItem>
          <RevealItem className={styles.summaryStat}><span>EXECUÇÃO</span><strong>{formatExecutionDuration(workSeconds)}</strong><small>tempo entre séries</small></RevealItem>
          <RevealItem className={styles.summaryStat}><span>DESCANSO</span><strong>{formatExecutionDuration(restSeconds)}</strong><small>tempo cronometrado</small></RevealItem>
          <RevealItem className={styles.summaryStat}><span>SÉRIES</span><strong>{completedSets.length}</strong><small>{repetitions} repetições</small></RevealItem>
        </RevealGroup>
      </section>

      <RevealItem as="section" className={styles.summaryExerciseList} ariaLabelledBy="summary-sets-heading">
        <div className={styles.sectionHeading}>
          <div><span className={styles.sectionEyebrow}>CADERNO DE TREINO</span><h2 id="summary-sets-heading">Séries registradas</h2></div>
        </div>
        {execution.sets.length ? (
          <ul>
            <RevealGroup mode="viewport" staggerMs={35} maxSlots={5}>
            {execution.sets.map((set) => (
              <RevealItem as="li" key={set.id}>
                <div className={styles.summarySetRow}>
                  <span><strong>{set.exerciseName}</strong><small>{set.blockKind === "free" ? "Série livre" : `Série ${set.ordinal} · ${set.blockKind === "warmup" ? "aquecimento" : set.blockKind === "execution" ? "execução" : "trabalho"}`}</small></span>
                  <span><strong>{set.completedAt ? `${set.repetitions} reps` : "Não concluída"}</strong><small>{set.loadKg === null ? "Carga não informada" : `${set.loadKg} kg`}</small></span>
                  {set.completedAt && (
                    <Button variant="ghost" size="icon-sm" aria-label={`Corrigir série ${set.ordinal} de ${set.exerciseName}`} onClick={() => beginEdit(set.id, set.repetitions, set.loadKg)}>
                      <FaPenToSquare aria-hidden="true" />
                    </Button>
                  )}
                </div>
                {editingSetId === set.id && (
                  <div className={styles.summarySetEditor}>
                    <label htmlFor={`edit-reps-${set.id}`}>Repetições</label>
                    <InputGroup>
                      <InputGroupAddon aria-hidden="true"><FaRepeat /></InputGroupAddon>
                      <InputGroupInput id={`edit-reps-${set.id}`} type="number" min={0} max={1000} step={1} value={editRepetitions} onChange={(event) => setEditRepetitions(event.target.value)} />
                    </InputGroup>
                    <label htmlFor={`edit-load-${set.id}`}>Carga externa · kg</label>
                    <InputGroup>
                      <InputGroupAddon aria-hidden="true"><FaDumbbell aria-hidden="true" /></InputGroupAddon>
                      <InputGroupInput id={`edit-load-${set.id}`} type="number" min={0} max={10000} step="0.5" placeholder="Sem carga" value={editLoadKg} onChange={(event) => setEditLoadKg(event.target.value)} />
                    </InputGroup>
                    <div className={styles.summaryEditActions}>
                      <Button onClick={() => void saveEdit()} disabled={savingEdit}><FaCheck aria-hidden="true" /> {savingEdit ? "Salvando…" : "Salvar correção"}</Button>
                      <Button variant="ghost" onClick={() => setEditingSetId(null)} disabled={savingEdit}><FaXmark aria-hidden="true" /> Cancelar</Button>
                    </div>
                    {editMessage && <p className={styles.inlineMessage} role="status">{editMessage}</p>}
                  </div>
                )}
              </RevealItem>
            ))}
            </RevealGroup>
          </ul>
        ) : (
          <p className={styles.historyEmpty}>Nenhuma série foi registrada nesta sessão.</p>
        )}
      </RevealItem>

      <RevealItem className={styles.summaryActions}>
        {onBack ? <Button onClick={onBack}>Voltar para treinar</Button> : <Button render={<Link href="/training" />}>Voltar para treinar</Button>}
        <Button variant="outline" render={<Link href="/workouts" />}>Ver planos</Button>
      </RevealItem>
    </main>
  )
}

function WhaleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M9 33c0-12.1 10.3-21 24.6-21 9.8 0 17 4.4 20.4 12.2 3.1-.2 5.4-1.1 8-2.9-.6 5.1-3.1 8.6-8.1 10.6-.7 11-9.8 18.1-23.5 18.1-9.1 0-16-3.7-20.1-10.5L4 42l2.5-6.2-2.8-4.6 5.3 1.8Zm10.3 8.2c4.5 3.2 11.6 4.4 19.2 3.2-4.4 3.2-11.8 4.3-17.3 1.6l-1.9-4.8ZM23 14c-.6-5.2 1.4-9.2 5.9-11.6-.2 4 1.1 6.3 4.3 8-4 .4-6.3 2.2-7.2 5.6L23 14Z" />
      <circle cx="22" cy="27" r="1.8" fill="var(--background)" />
    </svg>
  )
}
