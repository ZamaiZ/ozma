import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react"
import * as m from "motion/react-m"
import { useReducedMotion } from "motion/react"
import { FaChevronDown, FaPlus, FaTrashCan } from "react-icons/fa6"
import { FiActivity, FiLayers } from "react-icons/fi"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { FileUpload } from "@/features/catalog/presentation/components/management/file-upload"
import { CatalogGroupPicker, type GroupOption } from "./catalog-group-picker"
import { CatalogError } from "@/features/catalog/application/errors"
import type {
  CatalogIssue,
  CatalogUploadProgress,
} from "@/features/catalog/application/contracts/catalog-write"
import { mediaLimits } from "@/features/catalog/config/media"
import type {
  CatalogEntity,
  CatalogRecord,
} from "@/features/catalog/application/contracts/catalog-read"
import { useCatalogService } from "../context/catalog-service-context"
import styles from "../styles/catalog-panels.module.css"

type Draft = {
  clientId: string
  name: string
  group: GroupOption | null
  file: File | null
  poster: File | null
  removeMedia: boolean
  open: boolean
}
type Props = {
  entity: CatalogEntity
  record: CatalogRecord | null
  group: GroupOption | null
  busy: boolean
  onBusy: (busy: boolean) => void
  onDirty: (changed: boolean) => void
  onCancel: () => void
  onChanged: () => void
  onSaved: () => void
}

function draft(group: GroupOption | null, name = ""): Draft {
  return {
    clientId: crypto.randomUUID(),
    name,
    group,
    file: null,
    poster: null,
    removeMedia: false,
    open: true,
  }
}

export function CatalogForm({
  entity,
  record,
  group,
  busy,
  onBusy,
  onDirty,
  onCancel,
  onChanged,
  onSaved,
}: Props) {
  const catalog = useCatalogService()
  const exercise = entity === "exercise"
  const originalGroup =
    record?.entity === "exercise"
      ? { id: record.muscleGroupId, name: record.muscleGroupName }
      : group
  const originalMedia = record?.entity === "exercise" ? record.media : null
  const maxLength = exercise ? 120 : 80
  const label = exercise ? "exercício" : "grupo"
  const [items, setItems] = useState(() => [draft(originalGroup, record?.name)])
  const initialClientId = useRef(items[0].clientId)
  const [issues, setIssues] = useState<CatalogIssue[]>([])
  const [message, setMessage] = useState("")
  const [uploadProgress, setUploadProgress] = useState<
    Record<string, CatalogUploadProgress>
  >({})
  const [pendingThumbnails, setPendingThumbnails] = useState<Set<string>>(() => new Set())
  const operation = useRef<string | null>(null)
  const saving = useRef(false)
  const reduced = useReducedMotion()
  const sequence = {
    visible: {
      transition: {
        delayChildren: reduced ? 0 : 0.025,
        staggerChildren: reduced ? 0 : 0.055,
      },
    },
  }
  const entrance = {
    hidden: { opacity: 0, y: reduced ? 0 : 7 },
    visible: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.22 } },
  }
  const dirty =
    items.length > 1 ||
    items.some(
      (item) =>
        item.name !== (record?.name ?? "") ||
        item.group?.id !== originalGroup?.id ||
        !!item.file ||
        item.removeMedia
    )
  useLayoutEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      document.getElementById(initialClientId.current + "-name")?.focus()
    )
    return () => cancelAnimationFrame(frame)
  }, [initialClientId])

  function clearErrors() {
    operation.current = null
    setIssues([])
    setMessage("")
  }
  function updateItem(id: string, patch: Partial<Draft>) {
    clearErrors()
    setItems((list) =>
      list.map((item) => (item.clientId === id ? { ...item, ...patch } : item))
    )
  }
  function report(problems: CatalogIssue[]) {
    setIssues(problems)
    const first = problems.find((issue) => issue.clientId)
    if (!first) return
    setItems((list) =>
      list.map((item) =>
        item.clientId === first.clientId ? { ...item, open: true } : item
      )
    )
    requestAnimationFrame(() =>
      document
        .getElementById(
          first.clientId +
            "-" +
            (first.field === "revision" ? "name" : (first.field ?? "name"))
        )
        ?.focus()
    )
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving.current || busy || pendingThumbnails.size > 0) return
    const problems: CatalogIssue[] = []
    const names = new Set<string>()
    let size = 0
    for (const item of items) {
      const name = item.name.trim()
      const key = [item.group?.id ?? "", name.toLocaleLowerCase("pt-BR")].join(
        "|"
      )
      if (name.length < 2 || name.length > maxLength)
        problems.push({
          clientId: item.clientId,
          field: "name",
          message: "Informe um nome entre 2 e " + maxLength + " caracteres.",
        })
      else if (names.has(key))
        problems.push({
          clientId: item.clientId,
          field: "name",
          message: "Este nome já aparece no lote.",
        })
      names.add(key)
      if (exercise && !item.group)
        problems.push({
          clientId: item.clientId,
          field: "muscleGroupId",
          message: "Selecione um grupo muscular.",
        })
      size += (item.file?.size ?? 0) + (item.poster?.size ?? 0)
      if (size > mediaLimits.total)
        problems.push({
          clientId: item.clientId,
          field: "media",
          message: "O lote pode ter até 250 MiB de arquivos.",
        })
    }
    if (problems.length) {
      report(problems)
      return
    }
    saving.current = true
    onBusy(true)
    setIssues([])
    setMessage("")
    setUploadProgress(
      Object.fromEntries(
        items.filter((item) => item.file).map((item) => [item.clientId, 0])
      )
    )
    operation.current ??= crypto.randomUUID()
    try {
      await catalog.saveCatalog(
        {
          entity,
          operationId: operation.current,
          items: items.map((item) => ({
            clientId: item.clientId,
            name: item.name.trim(),
            ...(record && { id: record.id, revision: record.revision }),
            ...(exercise && {
              muscleGroupId: item.group!.id,
              mediaIntent: item.file
                ? ("replace" as const)
                : item.removeMedia
                  ? ("remove" as const)
                  : ("keep" as const),
            }),
          })),
        },
        Object.fromEntries(
          items.flatMap((item) =>
            item.file ? [[item.clientId, { source: item.file, poster: item.poster }]] : []
          )
        ),
        (clientId, progress) => {
          setUploadProgress((current) => ({ ...current, [clientId]: progress }))
        }
      )
      onSaved()
    } catch (reason) {
      if (reason instanceof CatalogError) {
        report(reason.issues)
        if (reason.code === "expired" || reason.code === "conflict")
          operation.current = null
      }
      setMessage(
        reason instanceof Error
          ? `${reason.message}${reason instanceof CatalogError && reason.diagnosticId
              ? ` Referência: ${[
                  reason.diagnosticId,
                  reason.diagnosticOperation,
                  reason.diagnosticStage,
                  reason.diagnosticCode,
                  reason.diagnosticCategory,
                  reason.diagnosticCause,
                  reason.diagnosticReference,
                ].filter(Boolean).join(" · ")}.`
              : ""}`
          : "Falha ao salvar. Tente novamente."
      )
    } finally {
      saving.current = false
      onBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className={styles.form}>
      <m.div
        className={styles.body}
        variants={sequence}
        initial={reduced ? false : "hidden"}
        animate="visible"
      >
        {items.map((item, index) => {
          const fieldError = (field: CatalogIssue["field"]) =>
            issues.find(
              (issue) =>
                issue.clientId === item.clientId && issue.field === field
            )?.message
          const nameId = item.clientId + "-name"
          return (
            <m.div key={item.clientId} variants={entrance}>
              <Collapsible
                open={item.open}
                onOpenChange={(open) =>
                  setItems((list) =>
                    list.map((row) =>
                      row.clientId === item.clientId ? { ...row, open } : row
                    )
                  )
                }
                className={styles.holder}
              >
                <div className="flex items-center gap-1 px-2">
                  <CollapsibleTrigger
                    disabled={busy}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left font-medium"
                  >
                    <FaChevronDown
                      aria-hidden
                      className={`size-3 shrink-0 transition-transform ${item.open ? "" : "-rotate-90"}`}
                    />
                    <span className="truncate">
                      {item.name.trim() ||
                        (exercise ? "Exercício " : "Grupo ") + (index + 1)}
                    </span>
                  </CollapsibleTrigger>
                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={
                        "Remover " + (item.name || label + " " + (index + 1))
                      }
                      className="size-11"
                      disabled={busy}
                      onClick={() => {
                        clearErrors()
                        setPendingThumbnails((current) => {
                          const next = new Set(current)
                          next.delete(item.clientId)
                          return next
                        })
                        setItems((list) =>
                          list.filter((row) => row.clientId !== item.clientId)
                        )
                      }}
                    >
                      <FaTrashCan />
                    </Button>
                  )}
                </div>
                <CollapsibleContent className={styles.collapse}>
                  <fieldset
                    disabled={busy}
                    className="grid min-w-0 gap-5 border-t p-4"
                  >
                    <div className="grid gap-2">
                      <label htmlFor={nameId} className="font-medium">
                        Nome do {label}
                      </label>
                      <InputGroup className="min-h-11">
                        <InputGroupAddon aria-hidden="true">
                          <span className="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground">
                            {exercise ? <FiActivity /> : <FiLayers />}
                          </span>
                        </InputGroupAddon>
                        <InputGroupInput
                          id={nameId}
                          value={item.name}
                          required
                          aria-invalid={!!fieldError("name")}
                          aria-describedby={
                            fieldError("name") ? nameId + "-error" : undefined
                          }
                          onChange={(event) =>
                            updateItem(item.clientId, {
                              name: event.target.value,
                            })
                          }
                        />
                      </InputGroup>
                      {fieldError("name") && (
                        <p
                          id={nameId + "-error"}
                          role="alert"
                          className="text-destructive"
                        >
                          {fieldError("name")}
                        </p>
                      )}
                    </div>
                    {exercise && (
                      <>
                        <CatalogGroupPicker
                          id={item.clientId + "-muscleGroupId"}
                          value={item.group}
                          disabled={busy}
                          error={fieldError("muscleGroupId")}
                          onChange={(next) =>
                            updateItem(item.clientId, { group: next })
                          }
                          onCreated={onChanged}
                          onBusy={onBusy}
                        />
                        <FileUpload
                          id={item.clientId + "-media"}
                          file={item.file}
                          current={item.removeMedia ? null : originalMedia}
                          disabled={busy}
                          onThumbnailProcessing={(processing) => {
                            setPendingThumbnails((current) => {
                              const next = new Set(current)
                              if (processing) next.add(item.clientId)
                              else next.delete(item.clientId)
                              return next
                            })
                          }}
                          error={fieldError("media")}
                          progress={
                            item.file
                              ? (uploadProgress[item.clientId] ?? null)
                              : null
                          }
                          onChange={(file, poster) => {
                            setUploadProgress((current) => ({
                              ...current,
                              [item.clientId]: 0,
                            }))
                            updateItem(item.clientId, {
                              file,
                              poster,
                              removeMedia: file
                                ? false
                                : item.file
                                  ? false
                                  : !!originalMedia,
                            })
                          }}
                        />
                        {item.removeMedia && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              updateItem(item.clientId, { removeMedia: false })
                            }
                          >
                            Desfazer remoção
                          </Button>
                        )}
                      </>
                    )}
                    {fieldError("revision") && (
                      <p role="alert" className="text-destructive">
                        {fieldError("revision")}
                      </p>
                    )}
                  </fieldset>
                </CollapsibleContent>
              </Collapsible>
            </m.div>
          )
        })}
        {!record && (
          <m.div
            variants={entrance}
            className="justify-self-start"
            whileHover={
              !reduced && !busy && items.length < mediaLimits.items
                ? { y: -1 }
                : undefined
            }
            whileTap={!reduced && !busy ? { scale: 0.985 } : undefined}
          >
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy || items.length >= mediaLimits.items}
              onClick={() => {
                clearErrors()
                const next = draft(group)
                setItems((list) => [...list, next])
                requestAnimationFrame(() =>
                  document.getElementById(next.clientId + "-name")?.focus()
                )
              }}
            >
              <FaPlus />
              Adicionar {label}
            </Button>
          </m.div>
        )}
        {message && (
          <p role="alert" className="text-destructive">
            {message}
          </p>
        )}
      </m.div>
      <m.footer
        className={styles.footer}
        initial={reduced ? false : { opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.2, delay: reduced ? 0 : 0.13 }}
      >
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onCancel}
        >
          Cancelar
        </Button>
        {pendingThumbnails.size > 0 && (
          <span className="sr-only" role="status">Gerando miniatura da mídia selecionada.</span>
        )}
        <Button type="submit" disabled={busy || pendingThumbnails.size > 0}>
          {saving.current ? "Salvando…" : "Salvar"}
        </Button>
      </m.footer>
    </form>
  )
}
