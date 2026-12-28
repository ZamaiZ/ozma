"use client"

import { useState, type FormEvent } from "react"
import {
  FaCircleCheck,
  FaMobileScreenButton,
  FaRegCircle,
  FaRegNoteSticky,
  FaSun,
} from "react-icons/fa6"

import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"

import type {
  DayActions,
  ReduceItem,
  TodayItem,
  TodayView,
} from "../../application/contracts"
import styles from "./forms.module.css"

type Props = {
  view: TodayView
  essentials: TodayItem[]
  reduce: ReduceItem[]
  dayWord: "hoje" | "ontem"
  closeDay: DayActions["closeDay"]
  onSaved: () => void
}

export function CloseDaySheet({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent style={{ height: "auto", maxHeight: "90dvh" }}>
        <SheetHeader>
          <SheetTitle>Fechar o dia</SheetTitle>
          <SheetDescription>Menos de um minuto.</SheetDescription>
        </SheetHeader>
        <CloseDayForm {...props} />
      </SheetContent>
    </Sheet>
  )
}

/** Vazio vira `null`; texto que não é número vira `NaN`. */
function parsePart(value: string) {
  if (!value.trim()) return null
  return /^\d+$/.test(value.trim()) ? Number(value) : Number.NaN
}

function CloseDayForm({
  view,
  essentials,
  reduce,
  dayWord,
  closeDay,
  onSaved,
}: Props) {
  const minutes = view.closure?.screenMinutes ?? null
  const [beforeText, setBeforeText] = useState(view.closure?.beforeText ?? "")
  const [firstTomorrow, setFirstTomorrow] = useState(
    view.closure?.firstTomorrow ?? ""
  )
  const [screenHours, setScreenHours] = useState(
    minutes === null ? "" : String(Math.floor(minutes / 60))
  )
  const [screenRest, setScreenRest] = useState(
    minutes === null ? "" : String(minutes % 60)
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const hours = parsePart(screenHours)
    const rest = parsePart(screenRest)
    if (Number.isNaN(hours) || Number.isNaN(rest)) {
      setError("Tempo de tela: use só números.")
      return
    }
    setSaving(true)
    const result = await closeDay({
      localDate: view.localDate,
      beforeText,
      firstTomorrow,
      screenMinutes:
        hours === null && rest === null
          ? null
          : (hours ?? 0) * 60 + (rest ?? 0),
    })
    setSaving(false)
    if (result.ok) onSaved()
    else setError(result.message)
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {essentials.length > 0 && (
        <div>
          <p className={styles.label}>
            Essenciais: {essentials.filter((item) => item.done).length} de{" "}
            {essentials.length}
          </p>
          <ul className={styles.summary}>
            {essentials.map((item) => (
              <li key={item.id} data-done={item.done || undefined}>
                {item.done ? (
                  <FaCircleCheck role="img" aria-label="Feito" />
                ) : (
                  <FaRegCircle role="img" aria-label="Em aberto" />
                )}
                {item.title}
              </li>
            ))}
          </ul>
        </div>
      )}
      {reduce.length > 0 && (
        <p className={styles.hint}>
          Uso de {dayWord}:{" "}
          {reduce
            .map((item) => `${item.label} ${item.usesToday}`)
            .join(" · ")}
        </p>
      )}
      <label>
        <span className={styles.label}>
          O que veio antes dos momentos difíceis?
        </span>
        <InputGroup>
          <InputGroupAddon>
            <FaRegNoteSticky aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupTextarea
            rows={2}
            maxLength={500}
            value={beforeText}
            onChange={(event) => setBeforeText(event.target.value)}
          />
        </InputGroup>
      </label>
      <fieldset className={styles.group}>
        <legend>Tempo de tela {dayWord} (opcional)</legend>
        <div className={styles.duration}>
          <InputGroup>
            <InputGroupAddon>
              <FaMobileScreenButton aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="Horas de tela"
              inputMode="numeric"
              maxLength={2}
              value={screenHours}
              onChange={(event) => setScreenHours(event.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>h</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <InputGroup>
            <InputGroupInput
              aria-label="Minutos de tela"
              inputMode="numeric"
              maxLength={2}
              value={screenRest}
              onChange={(event) => setScreenRest(event.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>min</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
        </div>
        <p className={styles.hint}>
          Copie o total do Tempo de Uso ou Bem-estar digital do celular.
        </p>
      </fieldset>
      <label>
        <span className={styles.label}>Amanhã, a primeira coisa é…</span>
        <InputGroup>
          <InputGroupAddon>
            <FaSun aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            maxLength={140}
            value={firstTomorrow}
            onChange={(event) => setFirstTomorrow(event.target.value)}
          />
        </InputGroup>
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" className={styles.submit} disabled={saving}>
        {saving && <Spinner />}
        Salvar
      </Button>
    </form>
  )
}
