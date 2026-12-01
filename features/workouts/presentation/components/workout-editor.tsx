"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  FaArrowDown,
  FaArrowLeft,
  FaArrowUp,
  FaCheck,
  FaCircleInfo,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutExerciseSummary,
  WorkoutPrescriptionSet,
} from "../../application/contracts/workout"
import { WorkoutError } from "../../application/errors"
import { useWorkoutApi } from "../context/workout-api-context"
import { ExercisePicker } from "./exercise-picker"
import { WorkoutMediaDialog } from "./workout-media-dialog"
import { WorkoutOrbArtwork } from "./workout-orb-artwork"
import styles from "../styles/workouts.module.css"

type EditableSet = Omit<
  WorkoutPrescriptionSet,
  "repsMin" | "repsMax"
> & {
  uiId: string
  repsMin: number | ""
  repsMax: number | ""
}

type EditableExercise = {
  exercise: WorkoutExerciseSummary
  sets: EditableSet[]
}

const kindLabels = {
  warmup: "Aquecimento",
  recognition: "Reconhecimento",
  working: "Trabalho",
} as const

const kindOptions = [
  { value: "warmup", label: kindLabels.warmup, icon: FaFireFlameCurved },
  { value: "recognition", label: kindLabels.recognition, icon: FaPersonRunning },
  { value: "working", label: kindLabels.working, icon: FaDumbbell },
] satisfies Array<{
  value: EditableSet["kind"]
  label: string
  icon: typeof FaDumbbell
}>

const rirOptions = [
  { value: "none", label: "Sem indicação", icon: FaMinus },
  { value: "0", label: "0 · Falha", icon: FaFireFlameCurved },
  { value: "1", label: "1 · Reserva", icon: FaGaugeHigh },
  { value: "2", label: "2 · Reserva", icon: FaGaugeHigh },
] satisfies Array<{
  value: "none" | "0" | "1" | "2"
  label: string
  icon: typeof FaDumbbell
}>

function toEditable(detail: WorkoutDetail): EditableExercise[] {
  return detail.exercises.map(({ exercise, sets }) => ({
    exercise,
    sets: sets.map((set) => ({ ...set, uiId: crypto.randomUUID() })),
  }))
}

function newSet(): EditableSet {
  return {
    uiId: crypto.randomUUID(),
    kind: "working",
    repsMin: "",
    repsMax: "",
    rirTarget: null,
  }
}

function validSet(set: EditableSet) {
  return (
    typeof set.repsMin === "number" &&
    Number.isInteger(set.repsMin) &&
    set.repsMin > 0 &&
    set.repsMin <= 1000 &&
    typeof set.repsMax === "number" &&
    Number.isInteger(set.repsMax) &&
    set.repsMax <= 1000 &&
    set.repsMax >= set.repsMin
  )
}

function numericValue(value: string) {
  if (value === "") return "" as const
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : ("" as const)
}

function isSetKind(value: string): value is EditableSet["kind"] {
  return kindOptions.some((option) => option.value === value)
}

function editorFingerprint(name: string, exercises: EditableExercise[]) {
  return JSON.stringify({
    name: name.trim(),
    exercises: exercises.map(({ exercise, sets }) => ({
      exerciseId: exercise.id,
      sets: sets.map(({ kind, repsMin, repsMax, rirTarget }) => ({
        kind, repsMin, repsMax, rirTarget,
      })),
    })),
  })
}

export function WorkoutEditor({ workoutId }: { workoutId?: string }) {
  const router = useRouter()
  const workoutApi = useWorkoutApi()
  const [catalog, setCatalog] = useState<WorkoutCatalog | null>(null)
  const [name, setName] = useState("")
  const [nameTouched, setNameTouched] = useState(false)
  const [revision, setRevision] = useState<number | null>(null)
  const [exercises, setExercises] = useState<EditableExercise[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const savedFingerprint = useRef("")

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setLoadError(null)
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
          setLoadError(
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
    return { setCount: exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0) }
  }, [exercises])

  const staleCount = exercises.filter((item) => !item.exercise.isActive).length
  const nameMissing = name.trim().length === 0
  const showNameError = nameTouched && nameMissing
  const hasIncompleteSets = exercises.some(
    (item) => item.sets.some((set) => !validSet(set))
  )
  const canSave = Boolean(
    !loading &&
    !saving &&
    catalog &&
    name.trim().length > 0 &&
    exercises.length > 0 &&
    staleCount === 0 &&
    !hasIncompleteSets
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
              sets: currentById.get(id)?.sets ?? [],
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
          sets: item.sets.map((set) => ({
            kind: set.kind,
            repsMin: Number(set.repsMin),
            repsMax: Number(set.repsMax),
            rirTarget: set.rirTarget ?? null,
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
          ? `${cause.message}${cause instanceof WorkoutError && cause.diagnosticId
              ? ` Referência: ${[
                  cause.diagnosticId,
                  cause.diagnosticOperation,
                  cause.diagnosticStage,
                  cause.diagnosticCode,
                  cause.diagnosticCategory,
                  cause.diagnosticCause,
                  cause.diagnosticReference,
                ].filter(Boolean).join(" · ")}.`
              : ""}`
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

  if (!catalog || loadError) {
    return (
      <main className={styles.page}>
        <RevealItem className={styles.stateCard} role="alert" delayMs={0}>
          <FaDumbbell aria-hidden="true" />
          <h1>Não foi possível abrir o editor</h1>
          <p>{loadError ?? "A biblioteca de exercícios está indisponível."}</p>
          <Button nativeButton={false} render={<Link href="/workouts" />}>Voltar aos planos</Button>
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
            <div className={styles.nameIntro}>
              <div className={styles.nameIntroCopy}>
                <h2 id="workout-name-heading">Dê um nome ao seu treino</h2>
                <p>Ele aparecerá na sua biblioteca de treinos.</p>
              </div>
            </div>
            <label className={styles.fieldLabel} htmlFor="workout-name">
              <span>Nome do treino</span>
              <span className={styles.requiredBadge}>Obrigatório</span>
            </label>
            <InputGroup
              className={`${styles.nameInput} ${showNameError ? styles.nameInputInvalid : ""}`}
            >
              <InputGroupAddon aria-hidden="true">
                <FaPenToSquare />
              </InputGroupAddon>
              <InputGroupInput
                id="workout-name"
                required
                aria-required="true"
                aria-invalid={showNameError}
                aria-describedby="workout-name-hint"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => setNameTouched(true)}
                placeholder="Ex.: Superior A, Pernas, Full body…"
                maxLength={80}
                autoComplete="off"
              />
              <InputGroupAddon align="inline-end" className={styles.charCount}>
                {name.length}/80
              </InputGroupAddon>
            </InputGroup>
            <small
              id="workout-name-hint"
              className={showNameError ? styles.nameFieldError : styles.nameFieldHint}
              aria-live="polite"
            >
              {showNameError
                ? "Informe um nome para continuar."
                : "Escolha um nome fácil de reconhecer na biblioteca."}
            </small>
          </RevealItem>

          <RevealItem
            as="section"
            className={styles.planSection}
            ariaLabelledBy="exercise-list-heading"
          >
            <RevealGroup mode="sequence" staggerMs={55} maxSlots={2}>
              <RevealItem className={styles.planHeading}>
                <div className={styles.planTitle}>
                  <span className={styles.sectionIcon} aria-hidden="true">
                    <FaDumbbell />
                  </span>
                  <h2 id="exercise-list-heading">Exercícios</h2>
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
                                onAddSet={() =>
                                  updateExercise(index, (current) => ({
                                    ...current,
                                    sets: [...current.sets, newSet()],
                                  }))
                                }
                                onUpdateSet={(setIndex, patch) =>
                                  updateExercise(index, (current) => ({
                                    ...current,
                                    sets: current.sets.map(
                                      (set, position) =>
                                        position === setIndex
                                          ? { ...set, ...patch }
                                          : set
                                    ),
                                  }))
                                }
                                onRemoveSet={(setIndex) =>
                                  updateExercise(index, (current) => ({
                                    ...current,
                                    sets: current.sets.filter(
                                      (_, position) => position !== setIndex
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
            <div
              className={`${styles.saveHint} ${nameMissing ? styles.saveHintRequired : ""}`}
              aria-live="polite"
            >
              {nameMissing ? (
                <FaPenToSquare aria-hidden="true" />
              ) : (
                <FaCircleInfo aria-hidden="true" />
              )}
              <span>
                {nameMissing
                  ? "Falta informar o nome do treino."
                  : staleCount > 0
                    ? "Há exercícios que precisam ser revistos."
                    : exercises.length === 0
                      ? "Adicione ao menos um exercício para continuar."
                      : hasIncompleteSets
                        ? "Complete os dados das séries ou remova as séries incompletas."
                        : "Pronto para salvar. Exercícios sem prescrição permitem séries livres."}
              </span>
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
  onAddSet,
  onUpdateSet,
  onRemoveSet,
}: {
  item: EditableExercise
  index: number
  total: number
  onMove: (index: number, direction: -1 | 1) => void
  onRemove: () => void
  onAddSet: () => void
  onUpdateSet: (index: number, patch: Partial<EditableSet>) => void
  onRemoveSet: (index: number) => void
}) {
  const { exercise, sets } = item
  const canAddSet = sets.length < 2000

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
                  {sets.length} série{sets.length === 1 ? "" : "s"}
                  {sets.length ? " prescrita" + (sets.length === 1 ? "" : "s") : " · sem prescrição"}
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
                  <span className={styles.eyebrow}>Séries prescritas</span>
                  <span className={styles.blocksCaption}>
                    Tipo, repetições e esforço de cada série.
                  </span>
                </div>
              </div>
              <RevealGroup mode="sequence" animatePresence>
                {sets.length ? (
                  <RevealItem
                    key="prescription-set-list"
                    className={styles.blockList}
                    animateExit
                    layout="position"
                  >
                    <RevealGroup mode="sequence" staggerMs={55} animatePresence>
                      {sets.map((set, setIndex) => (
                        <RevealItem
                          key={set.uiId}
                          className={styles.revealItem}
                          animateExit
                          layout="position"
                        >
                          <PrescriptionSetEditor
                            set={set}
                            index={setIndex}
                            onChange={(patch) =>
                              onUpdateSet(setIndex, patch)
                            }
                            onRemove={() => onRemoveSet(setIndex)}
                          />
                        </RevealItem>
                      ))}
                    </RevealGroup>
                  </RevealItem>
                ) : (
                  <RevealItem
                    key="prescription-no-sets"
                    className={styles.noBlocks}
                    animateExit
                  >
                    <span><FaDumbbell aria-hidden="true" /></span>
                    <p>Séries livres</p>
                    <small>
                      Sem prescrição. Registre as séries durante a execução.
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
                  onClick={onAddSet}
                  disabled={!canAddSet}
                  aria-label={`Adicionar série após a lista de ${exercise.name}`}
                >
                  <FaPlus aria-hidden="true" /> Adicionar série
                </Button>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </article>
  )
}

function PrescriptionSetEditor({
  set,
  index,
  onChange,
  onRemove,
}: {
  set: EditableSet
  index: number
  onChange: (patch: Partial<EditableSet>) => void
  onRemove: () => void
}) {
  const rirValue =
    set.rirTarget === null || set.rirTarget === undefined
      ? "none"
      : String(set.rirTarget)
  const rirLabel =
    rirOptions.find((option) => option.value === rirValue)?.label ??
    "Sem indicação"
  const invalidRepRange =
    typeof set.repsMin === "number" &&
    typeof set.repsMax === "number" &&
    set.repsMax < set.repsMin
  const repsMaxErrorId = `set-reps-max-error-${set.uiId}`

  return (
    <article className={styles.blockRow} aria-labelledby={`set-heading-${set.uiId}`}>
      <div className={styles.blockTopline}>
        <h4 id={`set-heading-${set.uiId}`} className={styles.blockIndex}>
          Série {index + 1}
        </h4>
        <button
          type="button"
          className={styles.removeBlock}
          onClick={onRemove}
          aria-label={`Remover série ${index + 1}`}
        >
          <FaTrashCan aria-hidden="true" />
        </button>
      </div>
      <div className={styles.blockEditorContent}>
        <div className={styles.blockFields}>
          <label className={`${styles.field} ${styles.kindField}`}>
            <span className={styles.fieldLabelWithTooltip}>
              Tipo de série
              <TooltipProvider delay={350}>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span tabIndex={0} aria-label="Sobre os tipos de série">
                        <FaCircleInfo aria-hidden="true" />
                      </span>
                    }
                  />
                  <TooltipContent>Aquecimento prepara; reconhecimento calibra; trabalho reúne as séries principais.</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </span>
            <Select
              value={set.kind}
              onValueChange={(value) => {
                if (typeof value === "string" && isSetKind(value))
                  onChange({ kind: value })
              }}
            >
              <SelectTrigger className={`${styles.selectControl} min-h-11 w-full`}>
                <SelectValue>{kindLabels[set.kind]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {kindOptions.map((option) => {
                  const Icon = option.icon
                  return (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      className="min-h-11"
                    >
                      <Icon aria-hidden="true" />
                      <span>{option.label}</span>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </label>
          <NumberField
            label="Reps mín."
            value={set.repsMin}
            min={1}
            max={1000}
            onChange={(value) => onChange({ repsMin: numericValue(value) })}
          />
          <NumberField
            label="Reps máx."
            value={set.repsMax}
            min={1}
            max={1000}
            invalid={invalidRepRange}
            describedBy={invalidRepRange ? repsMaxErrorId : undefined}
            onChange={(value) => onChange({ repsMax: numericValue(value) })}
          />
          <label className={`${styles.field} ${styles.rirField}`}>
            <span className={styles.fieldLabelWithTooltip}>
              RIR
              <TooltipProvider delay={350}>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span tabIndex={0} aria-label="Sobre o RIR">
                        <FaCircleInfo aria-hidden="true" />
                      </span>
                    }
                  />
                  <TooltipContent>Repetições em reserva: 0 indica falha; 1 ou 2 indica quantas repetições sobrariam.</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </span>
            <Select
              value={rirValue}
              onValueChange={(value) => {
                if (value === "none") onChange({ rirTarget: null })
                else if (value === "0") onChange({ rirTarget: 0 })
                else if (value === "1") onChange({ rirTarget: 1 })
                else if (value === "2") onChange({ rirTarget: 2 })
              }}
            >
              <SelectTrigger className={`${styles.selectControl} min-h-11 w-full`}>
                <SelectValue>{rirLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {rirOptions.map((option) => {
                  const Icon = option.icon
                  return (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      className="min-h-11"
                    >
                      <Icon aria-hidden="true" />
                      <span>{option.label}</span>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </label>
        </div>
        {invalidRepRange && (
          <small id={repsMaxErrorId} className={styles.fieldError}>
            O máximo precisa ser igual ou maior que o mínimo.
          </small>
        )}
      </div>
    </article>
  )
}

function NumberField({
  label,
  value,
  min,
  max,
  invalid = false,
  describedBy,
  onChange,
}: {
  label: string
  value: number | ""
  min: number
  max: number
  invalid?: boolean
  describedBy?: string
  onChange: (value: string) => void
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <InputGroup
        className={`${styles.numberInput} ${invalid ? styles.numberInputInvalid : ""}`}
      >
        <InputGroupAddon aria-hidden="true">
          <FaLayerGroup />
        </InputGroupAddon>
        <InputGroupInput
          type="number"
          min={min}
          max={max}
          step={1}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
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
