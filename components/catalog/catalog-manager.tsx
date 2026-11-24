"use client"

import { useActionState } from "react"

import {
  createExerciseAction,
  createMuscleGroupAction,
} from "@/app/actions/catalog"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  initialCatalogActionState,
  type CatalogActionState,
} from "@/features/catalog/state"
import type { MuscleGroupRecord } from "@/features/catalog/server"

function FormFeedback({ state }: { state: CatalogActionState }) {
  if (state.status === "idle" || !state.message) return null

  return (
    <p
      className={
        state.status === "success"
          ? "catalog-form__feedback catalog-form__feedback--success"
          : "catalog-form__feedback catalog-form__feedback--error"
      }
      role={state.status === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      {state.message}
    </p>
  )
}

export function CatalogManager({
  groups,
  available,
}: {
  groups: MuscleGroupRecord[]
  available: boolean
}) {
  const [groupState, groupAction, groupPending] = useActionState(
    createMuscleGroupAction,
    initialCatalogActionState
  )
  const [exerciseState, exerciseAction, exercisePending] = useActionState(
    createExerciseAction,
    initialCatalogActionState
  )
  const canCreateExercise = available && groups.length > 0

  return (
    <section className="catalog-manager" aria-label="Cadastrar no catálogo">
      <form action={groupAction} className="catalog-form-card">
        <div className="catalog-form-card__heading">
          <span className="catalog-form-card__index" aria-hidden="true">01</span>
          <div>
            <p className="catalog-section__eyebrow">ESTRUTURA</p>
            <h2>Grupo muscular</h2>
          </div>
        </div>
        <p className="catalog-form-card__copy">
          Crie uma divisão que ficará disponível para todas as contas.
        </p>
        <div className="catalog-form__field">
          <Label htmlFor="muscle-group-name">Nome do grupo</Label>
          <Input
            id="muscle-group-name"
            name="name"
            autoComplete="off"
            placeholder="Ex.: Costas"
            maxLength={80}
            required
            disabled={!available || groupPending}
            aria-invalid={Boolean(groupState.fieldErrors?.name?.length)}
            aria-describedby={
              groupState.fieldErrors?.name?.length
                ? "muscle-group-name-error"
                : undefined
            }
            className="catalog-form__input"
          />
          <FieldError
            id="muscle-group-name-error"
            errors={groupState.fieldErrors?.name?.map((message) => ({ message }))}
          />
        </div>
        <FormFeedback state={groupState} />
        <Button
          type="submit"
          size="lg"
          disabled={!available || groupPending}
          className="catalog-form__submit"
        >
          {groupPending ? "Salvando…" : "Criar grupo muscular"}
        </Button>
      </form>

      <form action={exerciseAction} className="catalog-form-card">
        <div className="catalog-form-card__heading">
          <span className="catalog-form-card__index" aria-hidden="true">02</span>
          <div>
            <p className="catalog-section__eyebrow">MOVIMENTO</p>
            <h2>Exercício</h2>
          </div>
        </div>
        <p className="catalog-form-card__copy">
          Associe cada exercício ao grupo muscular correspondente.
        </p>
        <div className="catalog-form__field">
          <Label htmlFor="exercise-name">Nome do exercício</Label>
          <Input
            id="exercise-name"
            name="name"
            autoComplete="off"
            placeholder="Ex.: Pulldown na barra"
            maxLength={120}
            required
            disabled={!canCreateExercise || exercisePending}
            aria-invalid={Boolean(exerciseState.fieldErrors?.name?.length)}
            aria-describedby={
              exerciseState.fieldErrors?.name?.length
                ? "exercise-name-error"
                : undefined
            }
            className="catalog-form__input"
          />
          <FieldError
            id="exercise-name-error"
            errors={exerciseState.fieldErrors?.name?.map((message) => ({ message }))}
          />
        </div>
        <div className="catalog-form__field">
          <Label htmlFor="exercise-muscle-group">Grupo muscular</Label>
          <select
            id="exercise-muscle-group"
            name="muscleGroupId"
            required
            disabled={!canCreateExercise || exercisePending}
            aria-invalid={Boolean(exerciseState.fieldErrors?.muscleGroupId?.length)}
            aria-describedby={
              exerciseState.fieldErrors?.muscleGroupId?.length
                ? "exercise-muscle-group-error"
                : undefined
            }
            className="catalog-form__select"
            defaultValue=""
          >
            <option value="" disabled>
              {groups.length ? "Selecione um grupo" : "Cadastre um grupo primeiro"}
            </option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
          <FieldError
            id="exercise-muscle-group-error"
            errors={exerciseState.fieldErrors?.muscleGroupId?.map((message) => ({ message }))}
          />
        </div>
        <FormFeedback state={exerciseState} />
        <Button
          type="submit"
          size="lg"
          disabled={!canCreateExercise || exercisePending}
          className="catalog-form__submit"
        >
          {exercisePending ? "Salvando…" : "Adicionar exercício"}
        </Button>
      </form>
    </section>
  )
}
