"use client"

import { useMemo, useState } from "react"
import { FaCheck, FaDumbbell, FaMagnifyingGlass, FaPlus } from "react-icons/fa6"
import type {
  WorkoutCatalog,
  WorkoutExerciseSummary,
} from "../../application/contracts/workout"
import {
  InputGroup,
  InputGroupAddon,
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
    () => new Set(selectedKey.split("\u0000").filter((id) => exercisesById.has(id))),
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
      </InputGroup>
      <div className={styles.groupFilters} role="group" aria-label="Filtrar por grupo muscular">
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
      {visibleExercises.length ? (
        visibleExercises.map((exercise) => (
          <ExerciseOption
            key={exercise.id}
            exercise={exercise}
            selected={selected.has(exercise.id)}
            onToggle={() => toggleExercise(exercise.id)}
          />
        ))
      ) : (
        <div className={styles.pickerEmpty}>
          <FaDumbbell aria-hidden="true" />
          <p>Nenhum exercício encontrado</p>
          <span>Tente outro termo ou grupo muscular.</span>
        </div>
      )}
    </div>
  )
  const selectionFooter = (
    <div className={styles.pickerFooter}>
      <span className={styles.selectionCount} aria-live="polite">
        <FaCheck aria-hidden="true" />
        {selected.size} selecionado{selected.size === 1 ? "" : "s"}
      </span>
      <Button type="button" onClick={applySelection}>
        Aplicar seleção
      </Button>
    </div>
  )

  if (!isMobile) {
    return (
      <aside className={styles.pickerPanel} aria-labelledby="exercise-picker-title">
        <header className={styles.pickerHeader}>
          <span className={styles.eyebrow}>Biblioteca Ozma</span>
          <h3 id="exercise-picker-title">Escolha os exercícios</h3>
          <p>Combine movimentos de diferentes grupos e aplique sua seleção.</p>
        </header>
        {pickerTools}
        {pickerList}
        {selectionFooter}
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
      <span className={styles.pickerHint}>Você pode combinar exercícios de diferentes grupos.</span>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className={styles.pickerSheet}>
          <SheetHeader className={styles.pickerHeader}>
            <span className={styles.eyebrow}>Biblioteca Ozma</span>
            <SheetTitle>Escolha os exercícios</SheetTitle>
            <SheetDescription>
              Selecione vários movimentos e organize a ordem no treino.
            </SheetDescription>
          </SheetHeader>
          {pickerTools}
          {pickerList}
          <SheetFooter className={styles.pickerFooter}>
            <span className={styles.selectionCount} aria-live="polite">
              <FaCheck aria-hidden="true" />
              {selected.size} selecionado{selected.size === 1 ? "" : "s"}
            </span>
            <Button type="button" onClick={applySelection}>
              Aplicar seleção
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ExerciseOption({
  exercise,
  selected,
  onToggle,
}: {
  exercise: WorkoutExerciseSummary
  selected: boolean
  onToggle: () => void
}) {
  return (
    <div className={`${styles.exerciseOption} ${selected ? styles.exerciseOptionSelected : ""}`}>
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        aria-label={`Adicionar ${exercise.name}`}
      />
      <WorkoutMediaDialog
        media={exercise.media}
        title={exercise.name}
        className={styles.optionThumb}
      />
      <span className={styles.optionCopy}>
        <button type="button" className={styles.optionSelect} onClick={onToggle}>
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
