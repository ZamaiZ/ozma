"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  FaArrowDown,
  FaArrowLeft,
  FaArrowUp,
  FaCheck,
  FaDumbbell,
  FaFireFlameCurved,
  FaGaugeHigh,
  FaLayerGroup,
  FaMinus,
  FaPenToSquare,
  FaPersonRunning,
  FaPlus,
  FaTrashCan,
} from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutExerciseSummary,
  WorkoutPrescriptionBlock,
} from "../../application/contracts/workout"
import { WorkoutError } from "../../application/errors"
import { useWorkoutApi } from "../context/workout-api-context"
import { ExercisePicker } from "./exercise-picker"
import { WorkoutMediaDialog } from "./workout-media-dialog"
import { WorkoutOrbArtwork } from "./workout-orb-artwork"
import styles from "../styles/workouts.module.css"

type EditableBlock = Omit<
  WorkoutPrescriptionBlock,
  "setCount" | "repsMin" | "repsMax"
> & {
  uiId: string
  setCount: number | ""
  repsMin: number | ""
  repsMax: number | ""
}

type EditableExercise = {
  exercise: WorkoutExerciseSummary
  blocks: EditableBlock[]
}

const kindLabels = {
  warmup: "Aquecimento",
  execution: "Execução",
  working: "Trabalho",
} as const

const kindOptions = [
  { value: "warmup", label: kindLabels.warmup, icon: FaFireFlameCurved },
  { value: "execution", label: kindLabels.execution, icon: FaPersonRunning },
  { value: "working", label: kindLabels.working, icon: FaDumbbell },
] satisfies Array<{
  value: EditableBlock["kind"]
  label: string
  icon: typeof FaDumbbell
}>

const rirOptions = [
  { value: null, label: "Sem indicação", icon: FaMinus },
  { value: 0, label: "0 · Falha", icon: FaFireFlameCurved },
  { value: 1, label: "1 · Reserva", icon: FaGaugeHigh },
  { value: 2, label: "2 · Reserva", icon: FaGaugeHigh },
] satisfies Array<{
  value: 0 | 1 | 2 | null
  label: string
  icon: typeof FaDumbbell
}>

function toEditable(detail: WorkoutDetail): EditableExercise[] {
  return detail.exercises.map(({ exercise, blocks }) => ({
    exercise,
    blocks: blocks.map((block) => ({ ...block, uiId: crypto.randomUUID() })),
  }))
}

function newBlock(): EditableBlock {
  return {
    uiId: crypto.randomUUID(),
    kind: "working",
    setCount: "",
    repsMin: "",
    repsMax: "",
    rirTarget: null,
  }
}

function validBlock(block: EditableBlock) {
  return (
    typeof block.setCount === "number" &&
    Number.isInteger(block.setCount) &&
    block.setCount > 0 &&
    block.setCount <= 100 &&
    typeof block.repsMin === "number" &&
    Number.isInteger(block.repsMin) &&
    block.repsMin > 0 &&
    block.repsMin <= 1000 &&
    typeof block.repsMax === "number" &&
    Number.isInteger(block.repsMax) &&
    block.repsMax <= 1000 &&
    block.repsMax >= block.repsMin
  )
}

function numericValue(value: string) {
  if (value === "") return "" as const
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : ("" as const)
}

function editorFingerprint(name: string, exercises: EditableExercise[]) {
  return JSON.stringify({
    name: name.trim(),
    exercises: exercises.map(({ exercise, blocks }) => ({
      exerciseId: exercise.id,
      blocks: blocks.map(({ kind, setCount, repsMin, repsMax, rirTarget }) => ({
        kind, setCount, repsMin, repsMax, rirTarget,
      })),
    })),
  })
}

export function WorkoutEditor({ workoutId }: { workoutId?: string }) {
  const router = useRouter()
  const workoutApi = useWorkoutApi()
  const [catalog, setCatalog] = useState<WorkoutCatalog | null>(null)
  const [name, setName] = useState("")
  const [revision, setRevision] = useState<number | null>(null)
  const [exercises, setExercises] = useState<EditableExercise[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const savedFingerprint = useRef("")

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [exerciseCatalog, detail] = await Promise.all([
          workoutApi.catalog(),
          workoutId ? workoutApi.get(workoutId) : Promise.resolve(null),
        ])
        if (!active) return
        setCatalog(exerciseCatalog)
        if (detail) {
          const editable = toEditable(detail)
          setName(detail.name)
          setRevision(detail.revision)
          setExercises(editable)
          savedFingerprint.current = editorFingerprint(detail.name, editable)
        }
      } catch (cause) {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar os dados do treino."
          )
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [workoutApi, workoutId])

  const currentFingerprint = useMemo(
    () => editorFingerprint(name, exercises),
    [exercises, name]
  )
  const hasUnsavedChanges = Boolean(workoutId && savedFingerprint.current && currentFingerprint !== savedFingerprint.current)

  useEffect(() => {
    if (!workoutId) return
    const currentWorkoutId = workoutId
    let active = true
    async function onChanged(event: Event) {
      const entity = (event as CustomEvent<{ entity?: string | null }>).detail?.entity
      if (entity && entity !== "workouts") return
      if (hasUnsavedChanges) {
        setError("Este plano mudou em outra tela. Seu rascunho está preservado; revise antes de salvar.")
        return
      }
      try {
        const current = await workoutApi.get(currentWorkoutId)
        if (!active) return
        const editable = toEditable(current)
        setName(current.name)
        setRevision(current.revision)
        setExercises(editable)
        savedFingerprint.current = editorFingerprint(current.name, editable)
      } catch {
        if (active) setError("Não foi possível atualizar o plano nesta tela.")
      }
    }
    window.addEventListener("ozma:workout-changed", onChanged)
    return () => {
      active = false
      window.removeEventListener("ozma:workout-changed", onChanged)
    }
  }, [hasUnsavedChanges, workoutApi, workoutId])

  const totals = useMemo(() => {
    const setCount = exercises.reduce(
      (sum, exercise) =>
        sum +
        exercise.blocks.reduce((subtotal, block) => {
          return (
            subtotal + (typeof block.setCount === "number" ? block.setCount : 0)
          )
        }, 0),
      0
    )
    const blockCount = exercises.reduce(
      (sum, exercise) => sum + exercise.blocks.length,
      0
    )
    return { setCount, blockCount }
  }, [exercises])

  const staleCount = exercises.filter((item) => !item.exercise.isActive).length
  const hasIncompleteBlocks = exercises.some(
    (item) => item.blocks.some((block) => !validBlock(block))
  )
  const canSave = Boolean(
    !loading &&
    !saving &&
    catalog &&
    name.trim().length > 0 &&
    exercises.length > 0 &&
    staleCount === 0 &&
    !hasIncompleteBlocks
  )

  function applyExerciseSelection(ids: string[]) {
    if (!catalog) return
    const selected = new Set(ids)
    const catalogById = new Map(
      catalog.exercises.map((exercise) => [exercise.id, exercise])
    )
    const currentById = new Map(
      exercises.map((item) => [item.exercise.id, item])
    )
    const retained = exercises
      .filter(
        (item) =>
          (!item.exercise.isActive && !catalogById.has(item.exercise.id)) ||
          selected.has(item.exercise.id)
      )
      .map((item) => {
        const catalogExercise = catalogById.get(item.exercise.id)
        return !item.exercise.isActive &&
          selected.has(item.exercise.id) &&
          catalogExercise
          ? { ...item, exercise: { ...catalogExercise, isActive: true } }
          : item
      })
    const retainedIds = new Set(retained.map((item) => item.exercise.id))
    const additions = ids.flatMap((id) => {
      if (retainedIds.has(id)) return []
      const exercise = catalogById.get(id)
      return exercise
        ? [
            {
              exercise: { ...exercise, isActive: true },
              blocks: currentById.get(id)?.blocks ?? [],
            },
          ]
        : []
    })
    setExercises([...retained, ...additions])
  }

  function updateExercise(
    index: number,
    update: (exercise: EditableExercise) => EditableExercise
  ) {
    setExercises((current) =>
      current.map((item, position) =>
        position === index ? update(item) : item
      )
    )
  }

  function moveExercise(index: number, direction: -1 | 1) {
    setExercises((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const reordered = [...current]
      ;[reordered[index], reordered[target]] = [
        reordered[target],
        reordered[index],
      ]
      return reordered
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const saved = await workoutApi.save({
        ...(workoutId ? { id: workoutId } : {}),
        ...(workoutId && revision !== null ? { revision } : {}),
        name: name.trim(),
        exercises: exercises.map((item) => ({
          exerciseId: item.exercise.id,
          blocks: item.blocks.map((block) => ({
            kind: block.kind,
            setCount: Number(block.setCount),
            repsMin: Number(block.repsMin),
            repsMax: Number(block.repsMax),
            rirTarget: block.rirTarget ?? null,
          })),
        })),
      })
      setRevision((current) => workoutId ? (current ?? 0) + 1 : 1)
      savedFingerprint.current = editorFingerprint(name, exercises)
      setNotice("Treino salvo.")
      router.replace(`/workouts/${saved.id}`)
      router.refresh()
    } catch (cause) {
      if (
        cause instanceof WorkoutError &&
        cause.code === "conflict" &&
        workoutId
      ) {
        setError(
          "Este plano foi alterado em outra tela. Recarregue para revisar a versão mais recente antes de salvar."
        )
      } else if (
        cause instanceof WorkoutError &&
        cause.code === "inactive" &&
        workoutId
      ) {
        try {
          const current = await workoutApi.get(workoutId)
          setName(current.name)
          setRevision(current.revision)
          setExercises(toEditable(current))
        } catch {
          setError(
            `${cause.message} Atualize a tela para revisar os exercícios indisponíveis.`
          )
          return
        }
      }
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível salvar o treino."
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loadingCard} aria-live="polite">
          <RevealGroup mode="sequence" staggerMs={65} maxSlots={2}>
            <RevealItem className={styles.loadingOrb} ariaHidden>
              <FaDumbbell />
            </RevealItem>
            <RevealItem>
              <p>Carregando editor…</p>
            </RevealItem>
          </RevealGroup>
        </div>
      </main>
    )
  }

  if (!catalog || error) {
    return (
      <main className={styles.page}>
        <RevealItem className={styles.stateCard} role="alert" delayMs={0}>
          <FaDumbbell aria-hidden="true" />
          <h1>Não foi possível abrir o editor</h1>
          <p>{error ?? "A biblioteca de exercícios está indisponível."}</p>
          <Button render={<Link href="/workouts" />}>Voltar aos planos</Button>
        </RevealItem>
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <header className={styles.editorHeader}>
        <RevealGroup mode="sequence" staggerMs={65} maxSlots={2}>
          <RevealItem>
            <Link href="/workouts" className={styles.backLink}>
              <FaArrowLeft aria-hidden="true" />
              Meus planos
            </Link>
          </RevealItem>
          <RevealItem className={styles.editorTitleRow}>
            <div>
              <h1>{workoutId ? "Editar plano" : "Novo plano"}</h1>
              <p>Selecione exercícios e defina séries, repetições e RIR.</p>
            </div>
            <div className={styles.workoutMark} aria-hidden="true">
              <WorkoutOrbArtwork />
            </div>
          </RevealItem>
        </RevealGroup>
      </header>

      <form className={styles.editorForm} onSubmit={submit}>
        <RevealGroup mode="viewport" staggerMs={65} maxSlots={4}>
          <RevealItem
            as="section"
            className={styles.namePanel}
            ariaLabelledBy="workout-name-heading"
          >
            <div className={styles.sectionKicker}>
              <span className={styles.stepIndex}>01</span>
              <h2 id="workout-name-heading">Informações do treino</h2>
            </div>
            <label className={styles.fieldLabel} htmlFor="workout-name">
              Nome do treino
            </label>
            <InputGroup className={styles.nameInput}>
              <InputGroupAddon aria-hidden="true">
                <FaPenToSquare />
              </InputGroupAddon>
              <InputGroupInput
                id="workout-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex.: Superior A, Pernas, Full body…"
                maxLength={80}
                autoComplete="off"
              />
              <InputGroupAddon align="inline-end" className={styles.charCount}>
                {name.length}/80
              </InputGroupAddon>
            </InputGroup>
          </RevealItem>

          <RevealItem
            as="section"
            className={styles.planSection}
            ariaLabelledBy="exercise-list-heading"
          >
            <RevealGroup mode="sequence" staggerMs={55} maxSlots={2}>
              <RevealItem className={styles.planHeading}>
                <div className={styles.sectionKicker}>
                  <span className={styles.stepIndex}>02</span>
                  <h2 id="exercise-list-heading">Exercícios do treino</h2>
                </div>
                <div className={styles.planSummary}>
                  <span>
                    <strong>{exercises.length}</strong> exercício
                    {exercises.length === 1 ? "" : "s"}
                  </span>
                  <span className={styles.summaryDivider} />
                  <span>
                    <strong>{totals.setCount}</strong> série
                    {totals.setCount === 1 ? "" : "s"}
                  </span>
                </div>
              </RevealItem>

              <RevealItem className={styles.editorColumns}>
                <div className={styles.editorComposition}>
                  <RevealGroup
                    mode="sequence"
                    staggerMs={55}
                    maxSlots={1}
                    animatePresence
                  >
                    {exercises.length > 0 ? (
                      <RevealItem
                        key="exercise-stack"
                        className={styles.exerciseStack}
                        animateExit
                        layout="position"
                      >
                        <RevealGroup
                          mode="viewport"
                          staggerMs={65}
                          animatePresence
                        >
                          {exercises.map((item, index) => (
                            <RevealItem
                              key={item.exercise.id}
                              className={styles.revealItem}
                              animateExit
                              layout="position"
                            >
                              <ExerciseCard
                                item={item}
                                index={index}
                                total={exercises.length}
                                onMove={moveExercise}
                                onRemove={() =>
                                  setExercises((current) =>
                                    current.filter(
                                      (_, position) => position !== index
                                    )
                                  )
                                }
                                onAddBlock={() =>
                                  updateExercise(index, (current) => ({
                                    ...current,
                                    blocks: [...current.blocks, newBlock()],
                                  }))
                                }
                                onUpdateBlock={(blockIndex, patch) =>
                                  updateExercise(index, (current) => ({
                                    ...current,
                                    blocks: current.blocks.map(
                                      (block, position) =>
                                        position === blockIndex
                                          ? { ...block, ...patch }
                                          : block
                                    ),
                                  }))
                                }
                                onRemoveBlock={(blockIndex) =>
                                  updateExercise(index, (current) => ({
                                    ...current,
                                    blocks: current.blocks.filter(
                                      (_, position) => position !== blockIndex
                                    ),
                                  }))
                                }
                              />
                            </RevealItem>
                          ))}
                        </RevealGroup>
                      </RevealItem>
                    ) : (
                      <RevealItem
                        key="empty-exercise-stage"
                        className={styles.emptyExerciseStage}
                        animateExit
                      >
                        <div
                          className={styles.emptyIllustration}
                          aria-hidden="true"
                        >
                          <span>
                            <FaDumbbell />
                          </span>
                          <i />
                          <i />
                        </div>
                        <h3>Nenhum exercício selecionado</h3>
                        <p>
                          Selecione exercícios na biblioteca para adicioná-los
                          ao treino.
                        </p>
                      </RevealItem>
                    )}
                  </RevealGroup>
                </div>
                <ExercisePicker
                  catalog={catalog}
                  selectedIds={exercises
                    .filter((item) => item.exercise.isActive)
                    .map((item) => item.exercise.id)}
                  onApply={applyExerciseSelection}
                />
              </RevealItem>
            </RevealGroup>
          </RevealItem>

          <RevealGroup mode="sequence" maxSlots={1} animatePresence>
            {staleCount > 0 && (
              <RevealItem
                key={`stale-${staleCount}`}
                className={styles.errorBanner}
                role="alert"
                delayMs={0}
                animateExit
              >
                <strong>
                  {staleCount} exercício{staleCount === 1 ? "" : "s"} fora do
                  catálogo
                </strong>
                <span>Remova ou substitua antes de salvar as alterações.</span>
              </RevealItem>
            )}
          </RevealGroup>
          <RevealGroup mode="sequence" maxSlots={2} animatePresence>
            {error && (
              <RevealItem
                key="workout-error"
                className={styles.errorBanner}
                role="alert"
                delayMs={0}
                animateExit
              >
                {error}
              </RevealItem>
            )}
            {notice && (
              <RevealItem
                key="workout-saved"
                className={styles.successBanner}
                role="status"
                animateExit
              >
                {notice}
              </RevealItem>
            )}
          </RevealGroup>

          <RevealItem className={styles.saveBar}>
            <div className={styles.saveHint} aria-live="polite">
              {staleCount > 0
                ? "Há exercícios que precisam ser revistos."
                : exercises.length === 0
                  ? "Adicione ao menos um exercício para continuar."
                : hasIncompleteBlocks
                  ? "Corrija os blocos incompletos ou remova-os para usar séries livres."
                    : !name.trim()
                      ? "Dê um nome para o treino."
                    : "Pronto para salvar. Exercícios sem blocos usam séries livres."}
            </div>
            <Button
              type="submit"
              disabled={!canSave}
              className={styles.saveButton}
            >
              {saving ? (
                <span className={styles.buttonSpinner} aria-hidden="true" />
              ) : (
                <FaCheck aria-hidden="true" />
              )}
              {saving ? "Salvando…" : "Salvar treino"}
            </Button>
          </RevealItem>
        </RevealGroup>
      </form>
    </main>
  )
}

function ExerciseCard({
  item,
  index,
  total,
  onMove,
  onRemove,
  onAddBlock,
  onUpdateBlock,
  onRemoveBlock,
}: {
  item: EditableExercise
  index: number
  total: number
  onMove: (index: number, direction: -1 | 1) => void
  onRemove: () => void
  onAddBlock: () => void
  onUpdateBlock: (index: number, patch: Partial<EditableBlock>) => void
  onRemoveBlock: (index: number) => void
}) {
  const { exercise, blocks } = item
  const setTotal = blocks.reduce(
    (sum, block) =>
      sum + (typeof block.setCount === "number" ? block.setCount : 0),
    0
  )
  const canAddBlock = blocks.length < 20

  return (
    <article
      className={`${styles.exerciseCard} ${!exercise.isActive ? styles.exerciseCardInactive : ""}`}
    >
      <Accordion
        className={styles.exerciseAccordion}
        defaultValue={["exercise"]}
        multiple
      >
        <AccordionItem
          value="exercise"
          className={styles.exerciseAccordionItem}
        >
          <div className={styles.exerciseCardTop}>
            <span className={styles.exerciseNumber}>
              {String(index + 1).padStart(2, "0")}
            </span>
            <WorkoutMediaDialog
              media={exercise.media}
              title={exercise.name}
              className={styles.exerciseThumb}
            />
            <AccordionTrigger
              type="button"
              indicator="hidden"
            >
              <span className={styles.exerciseIdentity}>
                <span className={styles.exerciseGroup}>
                  {exercise.muscleGroupName}
                </span>
                <span className={styles.exerciseTitle}>{exercise.name}</span>
                {!exercise.isActive && (
                  <span className={styles.inactiveLabel}>
                    Indisponível no catálogo
                  </span>
                )}
                <span className={styles.exerciseMeta}>
                  {blocks.length} bloco{blocks.length === 1 ? "" : "s"}
                  {blocks.length
                    ? ` · ${setTotal} série${setTotal === 1 ? "" : "s"}`
                    : " · sem blocos"}
                </span>
              </span>
            </AccordionTrigger>
            <div className={styles.exerciseActions}>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={index === 0}
                aria-label={`Mover ${exercise.name} para cima`}
                onClick={() => onMove(index, -1)}
              >
                <FaArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={index === total - 1}
                aria-label={`Mover ${exercise.name} para baixo`}
                onClick={() => onMove(index, 1)}
              >
                <FaArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remover ${exercise.name}`}
                onClick={onRemove}
              >
                <FaTrashCan />
              </Button>
            </div>
          </div>
          <AccordionContent
            className={styles.exerciseContent}
            keepMounted
          >
            <div className={styles.blocksArea}>
              <div className={styles.blocksHeading}>
                <div>
                  <span className={styles.eyebrow}>Blocos do exercício</span>
                  <span className={styles.blocksCaption}>
                    Configure etapa, séries, repetições e RIR.
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={styles.addBlockButton}
                  onClick={onAddBlock}
                  disabled={!canAddBlock}
                  aria-label={`Adicionar bloco a ${exercise.name}`}
                >
                  <FaPlus aria-hidden="true" /> Adicionar bloco
                </Button>
              </div>
              <RevealGroup mode="sequence" animatePresence>
                {blocks.length ? (
                  <RevealItem
                    key="prescription-block-list"
                    className={styles.blockList}
                    animateExit
                    layout="position"
                  >
                    <RevealGroup mode="sequence" staggerMs={55} animatePresence>
                      {blocks.map((block, blockIndex) => (
                        <RevealItem
                          key={block.uiId}
                          className={styles.revealItem}
                          animateExit
                          layout="position"
                        >
                          <PrescriptionBlockEditor
                            block={block}
                            index={blockIndex}
                            onChange={(patch) =>
                              onUpdateBlock(blockIndex, patch)
                            }
                            onRemove={() => onRemoveBlock(blockIndex)}
                          />
                        </RevealItem>
                      ))}
                    </RevealGroup>
                  </RevealItem>
                ) : (
                  <RevealItem
                    key="prescription-no-blocks"
                    className={styles.noBlocks}
                    animateExit
                  >
                    <span>
                      <FaLayerGroup aria-hidden="true" />
                    </span>
                    <p>Séries livres</p>
                    <small>
                      Registre séries, repetições e carga durante a execução.
                    </small>
                  </RevealItem>
                )}
              </RevealGroup>
              <div className={styles.addBlockFooter}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={styles.addBlockButton}
                  onClick={onAddBlock}
                  disabled={!canAddBlock}
                  aria-label={`Adicionar bloco após a lista de ${exercise.name}`}
                >
                  <FaPlus aria-hidden="true" /> Adicionar bloco
                </Button>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </article>
  )
}

function PrescriptionBlockEditor({
  block,
  index,
  onChange,
  onRemove,
}: {
  block: EditableBlock
  index: number
  onChange: (patch: Partial<EditableBlock>) => void
  onRemove: () => void
}) {
  const setSummary =
    typeof block.setCount !== "number"
      ? "Séries —"
      : block.setCount === 1
        ? "1 série"
        : `${block.setCount} séries`
  const repsSummary =
    typeof block.repsMin !== "number" || typeof block.repsMax !== "number"
      ? "Reps —"
      : block.repsMin === block.repsMax
        ? `${block.repsMin} reps`
        : `${block.repsMin}–${block.repsMax} reps`
  const rirSummary =
    block.rirTarget === null ? "RIR sem indicação" : `RIR ${block.rirTarget}`

  return (
    <Accordion
      className={styles.blockAccordion}
      defaultValue={["fields"]}
      multiple
    >
      <AccordionItem value="fields" className={styles.blockRow}>
        <div className={styles.blockTopline}>
          <button
            type="button"
            className={styles.removeBlock}
            onClick={onRemove}
            aria-label={`Remover bloco ${index + 1}`}
          >
            <FaTrashCan aria-hidden="true" />
          </button>
          <AccordionTrigger
            headingLevel="h4"
            type="button"
            indicator="rotate"
          >
            <span className={styles.blockSummary}>
              <span className={styles.blockIndex}>Bloco {index + 1}</span>
              <span className={styles.blockSummaryDetails}>
                {kindLabels[block.kind]} · {setSummary} · {repsSummary} ·{" "}
                {rirSummary}
              </span>
            </span>
          </AccordionTrigger>
        </div>
        <AccordionContent className={styles.blockContent} keepMounted>
          <div className={styles.blockEditorContent}>
            <div className={styles.blockFields}>
              <label className={`${styles.field} ${styles.kindField}`}>
                <span>Etapa</span>
                <Combobox<(typeof kindOptions)[number]>
                  items={kindOptions}
                  value={
                    kindOptions.find((option) => option.value === block.kind) ??
                    kindOptions[0]
                  }
                  itemToStringLabel={(option) => option.label}
                  onValueChange={(option) => {
                    if (option) onChange({ kind: option.value })
                  }}
                >
                  <ComboboxInput
                    placeholder="Selecionar etapa"
                    triggerAriaLabel="Mostrar etapas"
                    className={`${styles.comboboxControl} min-h-11`}
                  >
                    <InputGroupAddon align="inline-start">
                      <FaLayerGroup aria-hidden="true" />
                    </InputGroupAddon>
                  </ComboboxInput>
                  <ComboboxContent>
                    <ComboboxList>
                      {(option: (typeof kindOptions)[number]) => {
                        const Icon = option.icon
                        return (
                          <ComboboxItem
                            key={option.value}
                            value={option}
                            className="min-h-11"
                          >
                            <Icon aria-hidden="true" />
                            <span>{option.label}</span>
                          </ComboboxItem>
                        )
                      }}
                    </ComboboxList>
                  </ComboboxContent>
                </Combobox>
              </label>
              <NumberField
                label="Séries"
                value={block.setCount}
                min={1}
                max={100}
                onChange={(value) => onChange({ setCount: numericValue(value) })}
              />
              <NumberField
                label="Reps mín."
                value={block.repsMin}
                min={1}
                max={1000}
                onChange={(value) => onChange({ repsMin: numericValue(value) })}
              />
              <NumberField
                label="Reps máx."
                value={block.repsMax}
                min={1}
                max={1000}
                onChange={(value) => onChange({ repsMax: numericValue(value) })}
              />
              <label className={`${styles.field} ${styles.rirField}`}>
                <span>RIR</span>
                <Combobox<(typeof rirOptions)[number]>
                  items={rirOptions}
                  value={
                    rirOptions.find((option) => option.value === block.rirTarget) ??
                    rirOptions[0]
                  }
                  itemToStringLabel={(option) => option.label}
                  onValueChange={(option) => {
                    if (option) onChange({ rirTarget: option.value })
                  }}
                >
                  <ComboboxInput
                    placeholder="Selecionar RIR"
                    triggerAriaLabel="Mostrar opções de RIR"
                    className={`${styles.comboboxControl} min-h-11`}
                  >
                    <InputGroupAddon align="inline-start">
                      <FaGaugeHigh aria-hidden="true" />
                    </InputGroupAddon>
                  </ComboboxInput>
                  <ComboboxContent>
                    <ComboboxList>
                      {(option: (typeof rirOptions)[number]) => {
                        const Icon = option.icon
                        return (
                          <ComboboxItem
                            key={option.label}
                            value={option}
                            className="min-h-11"
                          >
                            <Icon aria-hidden="true" />
                            <span>{option.label}</span>
                          </ComboboxItem>
                        )
                      }}
                    </ComboboxList>
                  </ComboboxContent>
                </Combobox>
              </label>
            </div>
            {block.repsMin !== "" &&
              block.repsMax !== "" &&
              block.repsMax < block.repsMin && (
                <small className={styles.fieldError}>
                  O máximo precisa ser igual ou maior que o mínimo.
                </small>
              )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number | ""
  min: number
  max: number
  onChange: (value: string) => void
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <InputGroup className={styles.numberInput}>
        <InputGroupAddon aria-hidden="true">
          <FaLayerGroup />
        </InputGroupAddon>
        <InputGroupInput
          type="number"
          min={min}
          max={max}
          step={1}
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="—"
          aria-label={label}
        />
      </InputGroup>
    </label>
  )
}
