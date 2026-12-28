"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useOptimistic, useState, useTransition } from "react"
import { FaArrowLeft, FaGear, FaMoon, FaPlus } from "react-icons/fa6"

import { SidebarCollapseButton } from "@/components/layout/sidebar-collapse-button"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button, buttonVariants } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"

import {
  dayBlocks,
  type DayActions,
  type DayChoice,
  type FocusOutcome,
  type ReduceItem,
  type TodayItem,
  type TodayView,
  type TriggerTag,
} from "../../application/contracts"
import { addDays, toLocalDate } from "../../application/day"
import { blockLabels, formatCycle, formatDayTitle } from "../labels"
import { safeActions } from "../safe-actions"
import { CheckRow } from "./check-row"
import { CloseDaySheet } from "./close-day-sheet"
import { FocusBar } from "./focus-bar"
import { LogUseSheet } from "./log-use-sheet"
import { Onboarding } from "./onboarding"
import { ReduceItemSheet } from "./reduce-item-sheet"
import styles from "./today-screen.module.css"
import { useFocusSession } from "./use-focus-session"

type Props = { view: TodayView; day: DayChoice; actions: DayActions }

export function TodayScreen(props: Props) {
  const actions = safeActions(props.actions)
  if (props.view.needsOnboarding)
    return <Onboarding complete={actions.completeOnboarding} />
  return <DayScreen {...props} actions={actions} />
}

function failed(message: string) {
  toast.add({ title: message, type: "error" })
}

function undoable(title: string, undo: () => void) {
  const id: string = toast.add({
    title,
    actionProps: {
      children: "Desfazer",
      onClick: () => {
        toast.close(id)
        undo()
      },
    },
  })
}

function DayScreen({ view, day, actions }: Props) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [items, applyDone] = useOptimistic(
    view.items,
    (state, change: { id: string; done: boolean }) =>
      state.map((item) =>
        item.id === change.id ? { ...item, done: change.done } : item
      )
  )
  const [reduce, applyUse] = useOptimistic(
    view.reduce,
    (state, change: { id: string; delta: number }) =>
      state.map((item) =>
        item.id === change.id
          ? { ...item, usesToday: Math.max(0, item.usesToday + change.delta) }
          : item
      )
  )
  const timer = useFocusSession()
  const [logTarget, setLogTarget] = useState<ReduceItem | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)

  const isToday = day === "today"
  const dayWord = isToday ? "hoje" : "ontem"
  const essentials = items.filter((item) => item.essential)
  const others = items.filter((item) => !item.essential)

  // Tela deixada aberta até depois das 04:00 passa a mostrar o dia novo.
  useEffect(() => {
    function reloadWhenDayChanged() {
      if (document.visibilityState !== "visible") return
      const shown = isToday ? view.localDate : addDays(view.localDate, 1)
      if (toLocalDate(new Date()) !== shown) router.refresh()
    }
    document.addEventListener("visibilitychange", reloadWhenDayChanged)
    return () =>
      document.removeEventListener("visibilitychange", reloadWhenDayChanged)
  }, [isToday, view.localDate, router])

  function setDone(item: TodayItem, done: boolean, offerUndo = true) {
    startTransition(async () => {
      applyDone({ id: item.id, done })
      const result = await actions.setDone({
        itemId: item.id,
        localDate: view.localDate,
        done,
        // Desfazer uma desmarcação devolve o que o bloco de foco registrou.
        ...(done && item.minutes
          ? { minutes: item.minutes, outcome: item.outcome ?? undefined }
          : {}),
      })
      if (!result.ok) return failed(result.message)
      if (offerUndo)
        undoable(done ? "Marcado" : "Desmarcado", () =>
          setDone(item, !done, false)
        )
    })
  }

  function removeUse(item: ReduceItem, eventId: string) {
    startTransition(async () => {
      applyUse({ id: item.id, delta: -1 })
      const result = await actions.removeUse(eventId)
      if (!result.ok) failed(result.message)
    })
  }

  function logUse(trigger: TriggerTag, note: string | null) {
    const item = logTarget
    if (!item) return
    setLogOpen(false)
    startTransition(async () => {
      applyUse({ id: item.id, delta: 1 })
      const result = await actions.logUse({
        itemId: item.id,
        localDate: view.localDate,
        trigger,
        note,
      })
      if (!result.ok) return failed(result.message)
      undoable("Registrado", () => removeUse(item, result.data.eventId))
    })
  }

  async function saveFocus(minutes: number, outcome: FocusOutcome) {
    const session = timer.session
    if (!session) return false
    const result = await actions.setDone({
      itemId: session.itemId,
      localDate: session.localDate,
      done: true,
      minutes,
      outcome,
    })
    if (!result.ok) {
      failed(result.message)
      return false
    }
    toast.add({ title: "Bloco registrado" })
    return true
  }

  const row = (item: TodayItem) => (
    <CheckRow
      key={item.id}
      item={item}
      showActions={isToday}
      running={timer.session !== null}
      onToggle={(target) => setDone(target, !target.done)}
      onStartFocus={(target) => timer.start(target, view.localDate)}
    />
  )

  return (
    <div
      className={styles.screen}
      data-focus={timer.session ? true : undefined}
    >
      <header className={styles.header}>
        <SidebarCollapseButton />
        <div className={styles.heading}>
          <h1>
            {isToday ? null : "Ontem · "}
            {formatDayTitle(view.localDate)}
          </h1>
          {view.cycleDay !== null && view.cycleLength !== null && (
            <p>{formatCycle(view.cycleDay, view.cycleLength)}</p>
          )}
        </div>
        <Link href="/ajustes" aria-label="Ajustes" className={styles.gear}>
          <FaGear aria-hidden="true" />
        </Link>
      </header>

      {!isToday && (
        <Link
          href="/"
          className={`${buttonVariants({ variant: "outline" })} ${styles.wide}`}
        >
          <FaArrowLeft aria-hidden="true" />
          Voltar para hoje
        </Link>
      )}
      {view.yesterdayOpen && (
        <div className={styles.notice}>
          <p>Ontem ficou em aberto. Hoje, só os essenciais.</p>
          <Link
            href="/?dia=ontem"
            className={`${buttonVariants({ variant: "outline", size: "sm" })} ${styles.rowAction}`}
          >
            Completar ontem
          </Link>
        </div>
      )}
      {view.firstThing && (
        <p className={styles.first}>
          <span>Primeira coisa:</span> {view.firstThing}
        </p>
      )}

      <RevealGroup staggerMs={40} durationMs={200}>
        {essentials.length > 0 ? (
          <RevealItem as="section" ariaLabelledBy="essentials-title">
            <div className={styles.sectionHead}>
              <h2 id="essentials-title">Essenciais</h2>
              <span>
                {essentials.filter((item) => item.done).length} de{" "}
                {essentials.length}
              </span>
            </div>
            <ul>{essentials.map(row)}</ul>
          </RevealItem>
        ) : (
          <p className={styles.empty}>
            Nenhum essencial {dayWord}.{" "}
            <Link href="/ajustes">Escolher em Ajustes</Link>
          </p>
        )}

        {dayBlocks.map((block) => {
          const list = others.filter((item) => item.block === block)
          if (list.length === 0) return null
          return (
            <RevealItem
              key={block}
              as="section"
              ariaLabelledBy={`block-${block}`}
            >
              <div className={styles.sectionHead}>
                <h2 id={`block-${block}`}>{blockLabels[block]}</h2>
              </div>
              <ul>{list.map(row)}</ul>
            </RevealItem>
          )
        })}

        <RevealItem as="section" ariaLabelledBy="uses-title">
          <div className={styles.sectionHead}>
            <h2 id="uses-title">Uso de {dayWord}</h2>
          </div>
          <div className={styles.chips}>
            {reduce.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.useChip}
                aria-label={`Registrar uso de ${item.label}. Total: ${item.usesToday}`}
                onClick={() => {
                  setLogTarget(item)
                  setLogOpen(true)
                }}
              >
                {item.label} · {item.usesToday}
              </button>
            ))}
            <button
              type="button"
              className={styles.addChip}
              aria-label="Cadastrar algo a reduzir"
              onClick={() => setAddOpen(true)}
            >
              <FaPlus aria-hidden="true" />
            </button>
          </div>
        </RevealItem>
      </RevealGroup>

      <Button
        variant={view.closure ? "outline" : "default"}
        className={styles.wide}
        onClick={() => setCloseOpen(true)}
      >
        <FaMoon aria-hidden="true" />
        {view.closure
          ? "Editar fechamento"
          : isToday
            ? "Fechar o dia"
            : "Fechar ontem"}
      </Button>

      <LogUseSheet
        item={logTarget}
        open={logOpen}
        onOpenChange={setLogOpen}
        onSubmit={logUse}
      />
      <ReduceItemSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        saveItem={actions.saveItem}
      />
      <CloseDaySheet
        open={closeOpen}
        onOpenChange={setCloseOpen}
        view={view}
        essentials={essentials}
        reduce={reduce}
        dayWord={dayWord}
        closeDay={actions.closeDay}
        onSaved={() => {
          setCloseOpen(false)
          toast.add({ title: "Dia fechado" })
        }}
      />
      {timer.session && <FocusBar timer={timer} onSave={saveFocus} />}
    </div>
  )
}
