"use client"

import { useMemo, useState } from "react"
import {
  FaCheck,
  FaDumbbell,
  FaMagnifyingGlass,
  FaPlus,
  FaXmark,
} from "react-icons/fa6"
import { AnimatePresence, useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { motionTokens } from "@/components/motion/tokens"
import type {
  WorkoutCatalog,
  WorkoutCatalogExercise,
} from "../../application/contracts/workout"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { WorkoutMediaDialog } from "./workout-media-dialog"
import { useIsMobile } from "@/hooks/use-mobile"
import styles from "../styles/workouts.module.css"

export function ExercisePicker({
  catalog,
  selectedIds,
  onApply,
}: {
  catalog: WorkoutCatalog
  selectedIds: string[]
  onApply: (ids: string[]) => void
}) {
  const isMobile = useIsMobile()
  const reduceMotion = useReducedMotion() ?? false
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [groupId, setGroupId] = useState<string | null>(null)
  const [localSelection, setLocalSelection] = useState<{
    key: string
    ids: Set<string>
  } | null>(null)
  const exercisesById = useMemo(
    () => new Map(catalog.exercises.map((exercise) => [exercise.id, exercise])),
    [catalog.exercises]
  )
  const selectedKey = selectedIds.join("\u0000")
  const selectedFromProps = useMemo(
    () =>
      new Set(
        selectedKey.split("\u0000").filter((id) => exercisesById.has(id))
      ),
    [exercisesById, selectedKey]
  )
  const selected =
    localSelection?.key === selectedKey ? localSelection.ids : selectedFromProps
  const visibleExercises = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR")
    return catalog.exercises.filter((exercise) => {
      const matchesGroup = !groupId || exercise.muscleGroupId === groupId
      const matchesSearch =
        !query ||
        `${exercise.name} ${exercise.muscleGroupName}`
          .toLocaleLowerCase("pt-BR")
          .includes(query)
      return matchesGroup && matchesSearch
    })
  }, [catalog.exercises, groupId, search])

  function toggleExercise(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setLocalSelection({ key: selectedKey, ids: next })
  }

  function applySelection() {
    const ordered = catalog.exercises
      .filter((exercise) => selected.has(exercise.id))
      .map((exercise) => exercise.id)
    onApply(ordered)
    setOpen(false)
  }

  const pickerTools = (
    <div className={styles.pickerTools}>
      <InputGroup className={styles.searchInput}>
        <InputGroupAddon aria-hidden="true">
          <FaMagnifyingGlass />
        </InputGroupAddon>
        <InputGroupInput
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar exercício ou grupo"
          aria-label="Buscar exercício ou grupo muscular"
        />
        <InputGroupAddon align="inline-end" className="pr-1.5">
          <AnimatePresence initial={false}>
            {search && (
              <m.div
                key="search-clear"
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0, y: 14, scale: 0.85 }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                }}
                exit={{
                  opacity: 0,
                  y: reduceMotion ? 0 : 12,
                  scale: reduceMotion ? 1 : 0.85,
                  transition: {
                    duration: reduceMotion ? 0 : 0.16,
                    ease: "easeIn",
                  },
                }}
              >
                <InputGroupButton
                  className="size-8 rounded-lg"
                  type="button"
                  aria-label="Limpar pesquisa"
                  onClick={() => setSearch("")}
                >
                  <FaXmark />
                </InputGroupButton>
              </m.div>
            )}
          </AnimatePresence>
        </InputGroupAddon>
      </InputGroup>
      <div
        className={styles.groupFilters}
        role="group"
        aria-label="Filtrar por grupo muscular"
      >
        <button
          type="button"
          className={`${styles.filterChip} ${groupId === null ? styles.filterChipActive : ""}`}
          aria-pressed={groupId === null}
          onClick={() => setGroupId(null)}
        >
          Todos
        </button>
        {catalog.groups.map((group) => (
          <button
            type="button"
            key={group.id}
            className={`${styles.filterChip} ${groupId === group.id ? styles.filterChipActive : ""}`}
            aria-pressed={groupId === group.id}
            onClick={() => setGroupId(group.id)}
          >
            {group.name}
          </button>
        ))}
      </div>
    </div>
  )
  const pickerList = (
    <div className={styles.pickerList}>
      <RevealGroup mode="sequence" maxSlots={1} animatePresence>
        {visibleExercises.length ? (
          <RevealItem
            key="picker-results"
            className={styles.pickerResults}
            animateExit
            layout="position"
          >
            <RevealGroup mode="viewport" staggerMs={45} animatePresence>
              {visibleExercises.map((exercise) => (
                <RevealItem
                  key={exercise.id}
                  className={styles.pickerOptionReveal}
                  animateExit
                  layout="position"
                >
                  <ExerciseOption
                    exercise={exercise}
                    selected={selected.has(exercise.id)}
                    onToggle={() => toggleExercise(exercise.id)}
                  />
                </RevealItem>
              ))}
            </RevealGroup>
          </RevealItem>
        ) : (
          <RevealItem
            key="picker-empty"
            className={styles.pickerEmpty}
            animateExit
          >
            <FaDumbbell aria-hidden="true" />
            <p>Nenhum exercício encontrado</p>
            <span>Tente outro termo ou grupo muscular.</span>
          </RevealItem>
        )}
      </RevealGroup>
    </div>
  )
  const selectionFooter = (
    <div className={styles.pickerFooter}>
      <span className={styles.selectionCount}>
        <FaCheck aria-hidden="true" />
        <span className="sr-only" aria-live="polite">
          {selected.size} selecionado{selected.size === 1 ? "" : "s"}
        </span>
        <SelectionCount count={selected.size} />
      </span>
      <Button type="button" onClick={applySelection}>
        Aplicar seleção
      </Button>
    </div>
  )

  if (!isMobile) {
    return (
      <aside
        className={styles.pickerPanel}
        aria-labelledby="exercise-picker-title"
      >
        <RevealGroup mode="sequence" staggerMs={45} maxSlots={2}>
          <RevealItem>
            <header className={styles.pickerHeader}>
              <span className={styles.eyebrow}>Biblioteca de exercícios</span>
              <h3 id="exercise-picker-title">Escolha exercícios</h3>
              <p>
                Selecione exercícios de diferentes grupos e confirme a lista.
              </p>
            </header>
          </RevealItem>
          <RevealItem>{pickerTools}</RevealItem>
        </RevealGroup>
        {pickerList}
        <RevealItem className={styles.pickerFooterReveal}>
          {selectionFooter}
        </RevealItem>
      </aside>
    )
  }

  return (
    <div className={styles.pickerDock}>
      <Button
        type="button"
        variant="outline"
        className={styles.addExerciseButton}
        onClick={() => {
          setLocalSelection({ key: selectedKey, ids: selectedFromProps })
          setSearch("")
          setGroupId(null)
          setOpen(true)
        }}
      >
        <FaPlus aria-hidden="true" />
        Adicionar exercícios
      </Button>
      <span className={styles.pickerHint}>
        Você pode combinar exercícios de diferentes grupos.
      </span>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className={styles.pickerSheet}>
          <RevealGroup mode="sequence" staggerMs={45} maxSlots={2}>
            <RevealItem>
              <SheetHeader className={styles.pickerHeader}>
                <span className={styles.eyebrow}>Biblioteca de exercícios</span>
                <SheetTitle>Escolha exercícios</SheetTitle>
                <SheetDescription>
                  Selecione exercícios e ajuste a ordem no treino.
                </SheetDescription>
              </SheetHeader>
            </RevealItem>
            <RevealItem>{pickerTools}</RevealItem>
          </RevealGroup>
          {pickerList}
          <RevealItem className={styles.pickerFooterReveal}>
            <SheetFooter className={styles.pickerFooter}>
              <span className={styles.selectionCount}>
                <FaCheck aria-hidden="true" />
                <span className="sr-only" aria-live="polite">
                  {selected.size} selecionado{selected.size === 1 ? "" : "s"}
                </span>
                <SelectionCount count={selected.size} />
              </span>
              <Button type="button" onClick={applySelection}>
                Aplicar seleção
              </Button>
            </SheetFooter>
          </RevealItem>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function SelectionCount({ count }: { count: number }) {
  const reduceMotion = useReducedMotion() ?? false
  const yOffset = reduceMotion ? 0 : 4

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={count}
        aria-hidden="true"
        initial={{ opacity: 0, y: yOffset, scale: reduceMotion ? 1 : 0.96 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          transition: reduceMotion
            ? { duration: motionTokens.reducedDuration }
            : motionTokens.interactionSpring,
        }}
        exit={{
          opacity: 0,
          y: reduceMotion ? 0 : -yOffset,
          transition: {
            duration: motionTokens.interactionDuration,
            ease: motionTokens.exitEase,
          },
        }}
      >
        {count} selecionado{count === 1 ? "" : "s"}
      </m.span>
    </AnimatePresence>
  )
}

function ExerciseOption({
  exercise,
  selected,
  onToggle,
}: {
  exercise: WorkoutCatalogExercise
  selected: boolean
  onToggle: () => void
}) {
  return (
    <div
      className={`${styles.exerciseOption} ${selected ? styles.exerciseOptionSelected : ""}`}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        aria-label={`Selecionar ${exercise.name}`}
      />
      <WorkoutMediaDialog
        media={exercise.media}
        title={exercise.name}
        className={styles.optionThumb}
      />
      <span className={styles.optionCopy}>
        <button
          type="button"
          className={styles.optionSelect}
          aria-pressed={selected}
          onClick={onToggle}
        >
          <strong>{exercise.name}</strong>
          <small>{exercise.muscleGroupName}</small>
        </button>
      </span>
      <span className={styles.optionCheck} aria-hidden="true">
        {selected && <FaCheck />}
      </span>
    </div>
  )
}
