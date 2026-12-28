"use client"

import { useState, useTransition, type FormEvent } from "react"
import {
  FaArrowDown,
  FaArrowUp,
  FaCalendar,
  FaPlus,
  FaRegStar,
  FaStar,
} from "react-icons/fa6"

import { SidebarCollapseButton } from "@/components/layout/sidebar-collapse-button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { toast } from "@/components/ui/toast"

import type {
  ActionResult,
  SettingsActions,
  SettingsItem,
  SettingsView,
} from "../../application/contracts"
import { MAX_ESSENTIALS } from "../../application/essentials"
import { canSwap } from "../../application/views"
import { blockLabels, featureLabels } from "../labels"
import { safeActions } from "../safe-actions"
import { ItemSheet, type ItemTarget } from "./item-sheet"
import styles from "./items-settings.module.css"
import screen from "./today-screen.module.css"

function essentialStatus(item: SettingsItem) {
  if (item.essential)
    return item.essentialToday ? "Essencial" : "Essencial a partir de amanhã"
  return item.essentialToday ? "Essencial só até hoje" : null
}

function meta(item: SettingsItem) {
  // O nome de um item a reduzir só aparece aqui.
  if (item.kind === "reduce") return item.title
  return [
    item.block ? blockLabels[item.block] : null,
    item.time,
    item.feature ? featureLabels[item.feature] : null,
    essentialStatus(item),
  ]
    .filter(Boolean)
    .join(" · ")
}

export function ItemsSettings({
  view,
  actions: unsafeActions,
}: {
  view: SettingsView
  actions: SettingsActions
}) {
  const actions = safeActions(unsafeActions)
  const [pending, startTransition] = useTransition()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [archiving, setArchiving] = useState<SettingsItem | null>(null)

  const routine = view.items.filter((item) => item.kind === "do")
  const reduce = view.items.filter((item) => item.kind === "reduce")
  const essentialCount = routine.filter((item) => item.essential).length

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const result = await action()
      if (!result.ok) toast.add({ title: result.message, type: "error" })
    })
  }

  function openSheet(next: ItemTarget) {
    setTarget(next)
    setSheetOpen(true)
  }

  function rows(list: SettingsItem[]) {
    return (
      <ul>
        {list.map((item, index) => {
          const name =
            item.kind === "reduce" ? (item.nickname ?? item.title) : item.title
          const above = list[index - 1]
          const below = list[index + 1]
          const canUp = Boolean(above && canSwap(item, above))
          const canDown = Boolean(below && canSwap(item, below))
          return (
            <li key={item.id} className={styles.row}>
              <button
                type="button"
                className={styles.item}
                onClick={() => openSheet({ kind: item.kind, item })}
              >
                <span className="sr-only">Editar: </span>
                <span className={styles.name}>{name}</span>
                <span className={styles.meta}>{meta(item)}</span>
              </button>
              {(canUp || canDown) && (
                <>
                  <button
                    type="button"
                    className={styles.icon}
                    aria-label={`Subir ${name}`}
                    disabled={!canUp || pending}
                    onClick={() =>
                      run(() =>
                        actions.moveItem({ itemId: item.id, direction: "up" })
                      )
                    }
                  >
                    <FaArrowUp aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.icon}
                    aria-label={`Descer ${name}`}
                    disabled={!canDown || pending}
                    onClick={() =>
                      run(() =>
                        actions.moveItem({ itemId: item.id, direction: "down" })
                      )
                    }
                  >
                    <FaArrowDown aria-hidden="true" />
                  </button>
                </>
              )}
              {item.kind === "do" && (
                <button
                  type="button"
                  className={styles.icon}
                  aria-label={`Essencial: ${name}`}
                  aria-pressed={item.essential}
                  disabled={pending}
                  onClick={() =>
                    run(() =>
                      actions.setEssential({
                        itemId: item.id,
                        essential: !item.essential,
                      })
                    )
                  }
                >
                  {item.essential ? (
                    <FaStar aria-hidden="true" />
                  ) : (
                    <FaRegStar aria-hidden="true" />
                  )}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className={screen.screen}>
      <header className={screen.header}>
        <SidebarCollapseButton />
        <h1 className={styles.heading}>Ajustes</h1>
      </header>

      <section aria-labelledby="routine-title">
        <div className={screen.sectionHead}>
          <h2 id="routine-title">Rotina</h2>
          <span>
            Essenciais: {essentialCount} de {MAX_ESSENTIALS}
          </span>
        </div>
        <p className={styles.hint}>
          A estrela marca o essencial. Depois do primeiro dia, a troca vale a
          partir de amanhã.
        </p>
        {rows(routine)}
        <Button
          variant="outline"
          className={`${screen.wide} ${styles.add}`}
          onClick={() => openSheet({ kind: "do" })}
        >
          <FaPlus aria-hidden="true" />
          Novo item
        </Button>
      </section>

      <section aria-labelledby="reduce-title">
        <div className={screen.sectionHead}>
          <h2 id="reduce-title">A reduzir</h2>
        </div>
        {rows(reduce)}
        <Button
          variant="outline"
          className={`${screen.wide} ${styles.add}`}
          onClick={() => openSheet({ kind: "reduce" })}
        >
          <FaPlus aria-hidden="true" />
          Novo item a reduzir
        </Button>
      </section>

      <section aria-labelledby="cycle-title">
        <div className={screen.sectionHead}>
          <h2 id="cycle-title">Ciclo de 90 dias</h2>
        </div>
        <CycleForm
          key={view.cycleStartedOn ?? "none"}
          startedOn={view.cycleStartedOn}
          today={view.localDate}
          setCycleStart={actions.setCycleStart}
        />
      </section>

      <ItemSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        target={target}
        saveItem={actions.saveItem}
        onSaved={() => setSheetOpen(false)}
        onArchive={(item) => {
          setSheetOpen(false)
          setArchiving(item)
        }}
      />
      <AlertDialog
        open={archiving !== null}
        onOpenChange={(open) => {
          if (!open) setArchiving(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar este item?</AlertDialogTitle>
            <AlertDialogDescription>
              {archiving?.title} sai das telas. O histórico fica guardado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const item = archiving
                setArchiving(null)
                if (item) run(() => actions.archiveItem(item.id))
              }}
            >
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function CycleForm({
  startedOn,
  today,
  setCycleStart,
}: {
  startedOn: string | null
  today: string
  setCycleStart: SettingsActions["setCycleStart"]
}) {
  const [date, setDate] = useState(startedOn ?? today)
  const [pending, startTransition] = useTransition()

  function submit(event: FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      const result = await setCycleStart(date)
      toast.add(
        result.ok
          ? { title: "Início do ciclo salvo" }
          : { title: result.message, type: "error" }
      )
    })
  }

  return (
    <form className={styles.cycle} onSubmit={submit}>
      <InputGroup>
        <InputGroupAddon>
          <FaCalendar aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="date"
          required
          aria-label="Início do ciclo"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </InputGroup>
      <Button
        type="submit"
        variant="outline"
        disabled={pending || date === startedOn}
      >
        Salvar
      </Button>
    </form>
  )
}
