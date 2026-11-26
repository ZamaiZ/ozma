import { useEffect, useRef, useState } from "react"
import {
  FaChevronRight,
  FaCircleMinus,
  FaCirclePlus,
  FaClockRotateLeft,
} from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import type {
  CatalogRecord,
  CatalogHistoryEvent,
} from "@/features/catalog/application/contracts/catalog-read"
import { useIsMobile } from "@/hooks/use-mobile"
import { useCatalogService } from "../context/catalog-service-context"
import styles from "../styles/catalog-history.module.css"

const labels: Record<string, string> = {
  name: "Nome",
  isActive: "Status",
  muscleGroupName: "Grupo muscular",
  muscleGroup: "Grupo muscular",
  media: "Mídia",
  mediaName: "Mídia",
  created: "Criação",
  deleted: "Exclusão",
}
const format = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "medium",
  timeStyle: "short",
})
const display = (value: string | boolean | null) =>
  value === null || value === ""
    ? "Sem valor"
    : typeof value === "boolean"
      ? value
        ? "Ativo"
        : "Inativo"
      : value

export function CatalogHistory({ record }: { record: CatalogRecord }) {
  const catalog = useCatalogService()
  const isMobile = useIsMobile()
  const [rows, setRows] = useState<CatalogHistoryEvent[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setMore] = useState(true)
  const [busy, setBusy] = useState(true)
  const [failure, setFailure] = useState("")
  const [retry, setRetry] = useState(0)
  const [openEvent, setOpenEvent] = useState<string | null>(null)
  const nextCursor = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    setBusy(true)
    setFailure("")
    catalog
      .getCatalogHistory(record.entity, record.id, cursor ?? undefined)
      .then((page) => {
        if (!active) return
        setRows((previous) =>
          cursor
            ? [
                ...new Map(
                  [...previous, ...page.rows].map((event) => [event.id, event])
                ).values(),
              ]
            : page.rows
        )
        nextCursor.current = page.nextCursor
        setMore(!!page.nextCursor)
      })
      .catch((reason) => {
        if (active)
          setFailure(
            reason instanceof Error
              ? reason.message
              : "Falha ao carregar histórico."
          )
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [catalog, record.entity, record.id, cursor, retry])

  return (
    <div className="grid gap-4 pt-3">
      {!busy && !failure && !rows.length && (
        <div className="grid justify-items-center gap-2 rounded-xl border border-dashed bg-muted/20 px-5 py-8 text-center">
          <span className="grid size-11 place-items-center rounded-xl border bg-card text-primary shadow-sm">
            <FaClockRotateLeft aria-hidden="true" />
          </span>
          <strong className="font-medium">
            Nenhuma edição registrada ainda
          </strong>
          <p className="max-w-sm text-sm text-muted-foreground">
            As alterações feitas neste catálogo aparecem aqui com os valores
            anteriores e atuais.
          </p>
        </div>
      )}
      {rows.length > 0 && (
        <ol aria-label="Histórico de edições" className={styles.timeline}>
          <RevealGroup mode="viewport">
            {rows.map((event, index) => (
              <RevealItem as="li" key={event.id} className={styles.event}>
                <span className={styles.marker} aria-hidden="true" />
                <Popover
                  open={openEvent === event.id}
                  onOpenChange={(open) =>
                    setOpenEvent((current) =>
                      open ? event.id : current === event.id ? null : current
                    )
                  }
                >
                  <PopoverTrigger
                    className={styles.trigger}
                    aria-label={`Ver alterações de ${event.actorName}, ${format.format(new Date(event.createdAt))}`}
                  >
                    <span className={styles.eventDate}>
                      <time dateTime={event.createdAt}>
                        {format.format(new Date(event.createdAt))}
                      </time>
                    </span>
                    <span className={styles.eventAuthor}>
                      {event.actorName}
                    </span>
                    <span className={styles.eventHint}>
                      Ver alterações <FaChevronRight aria-hidden="true" />
                    </span>
                  </PopoverTrigger>
                  <PopoverContent
                    side={
                      isMobile ? "bottom" : index % 2 === 0 ? "right" : "left"
                    }
                    sideOffset={12}
                    className={styles.popover}
                  >
                    <div className={styles.popoverHeader}>
                      <PopoverTitle>Alterações</PopoverTitle>
                      <p>
                        {event.actorName} ·{" "}
                        <time dateTime={event.createdAt}>
                          {format.format(new Date(event.createdAt))}
                        </time>
                      </p>
                    </div>
                    <div className={styles.changes}>
                      {event.changes.map((change) => (
                        <section key={change.field} className={styles.change}>
                          <h4>{labels[change.field] ?? "Alteração"}</h4>
                          <div className={styles.comparison}>
                            <div className={styles.before}>
                              <FaCircleMinus aria-hidden="true" />
                              <span className="sr-only">Antes: </span>
                              <s>{display(change.before)}</s>
                            </div>
                            <FaChevronRight
                              className={styles.arrow}
                              aria-hidden="true"
                            />
                            <div className={styles.after}>
                              <FaCirclePlus aria-hidden="true" />
                              <span className="sr-only">Depois: </span>
                              <span>{display(change.after)}</span>
                            </div>
                          </div>
                        </section>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </RevealItem>
            ))}
          </RevealGroup>
        </ol>
      )}
      {failure && (
        <p role="alert" className="text-destructive">
          {failure}
        </p>
      )}
      {busy ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando histórico…
        </p>
      ) : (
        (failure || hasMore) && (
          <Button
            variant="outline"
            onClick={() =>
              failure ? setRetry((n) => n + 1) : setCursor(nextCursor.current)
            }
          >
            {failure ? "Tentar novamente" : "Carregar mais alterações"}
          </Button>
        )
      )}
    </div>
  )
}
