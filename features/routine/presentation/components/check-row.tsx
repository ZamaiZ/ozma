"use client"

import Link from "next/link"
import { FaCheck, FaDumbbell, FaPlay } from "react-icons/fa6"

import { Button, buttonVariants } from "@/components/ui/button"

import type { TodayItem } from "../../application/contracts"
import { outcomeLabels } from "../labels"
import styles from "./today-screen.module.css"

/** O que já aconteceu no dia, na linha de baixo do título. */
function detail(item: TodayItem) {
  if (item.autoDone) return "pelo treino"
  if (!item.minutes) return null
  return [
    `${item.minutes} min`,
    item.outcome ? outcomeLabels[item.outcome] : null,
  ]
    .filter(Boolean)
    .join(" · ")
}

export function CheckRow({
  item,
  onToggle,
  onStartFocus,
  showActions,
  running,
}: {
  item: TodayItem
  onToggle: (item: TodayItem) => void
  onStartFocus: (item: TodayItem) => void
  /** Iniciar e Treinar só fazem sentido no dia de hoje. */
  showActions: boolean
  running: boolean
}) {
  const done = detail(item)
  return (
    <li className={styles.row}>
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-disabled={item.autoDone || undefined}
        className={styles.check}
        onClick={() => {
          if (!item.autoDone) onToggle(item)
        }}
      >
        <span className={styles.circle} aria-hidden="true">
          {item.done && <FaCheck />}
        </span>
        <span className={styles.title}>
          {item.title}
          {done && <span className={styles.meta}>{done}</span>}
        </span>
        {item.time && <span className={styles.meta}>{item.time}</span>}
      </button>
      {/* Segue visível depois de marcado: os blocos do dia se somam. */}
      {showActions && item.feature === "focus" && (
        <Button
          variant="outline"
          size="sm"
          className={styles.rowAction}
          disabled={running}
          onClick={() => onStartFocus(item)}
        >
          <FaPlay aria-hidden="true" />
          {item.done ? "Mais um" : "Iniciar"}
        </Button>
      )}
      {showActions && item.feature === "training" && !item.done && (
        <Link
          href="/training"
          className={`${buttonVariants({ variant: "outline", size: "sm" })} ${styles.rowAction}`}
        >
          <FaDumbbell aria-hidden="true" />
          Treinar
        </Link>
      )}
    </li>
  )
}
