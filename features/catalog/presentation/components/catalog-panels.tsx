"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import {
  FaCircleCheck,
  FaCirclePause,
  FaExpand,
  FaPen,
  FaTrashCan,
  FaXmark,
} from "react-icons/fa6"
import { FiFilm, FiImage } from "react-icons/fi"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { MediaViewer } from "@/features/catalog/presentation/components/management/media-viewer"
import type {
  CatalogEntity,
  CatalogRecord,
} from "@/features/catalog/application/contracts/catalog-read"
import { useCatalogService } from "../context/catalog-service-context"
import { CatalogHistory } from "./catalog-history"
import { CatalogForm } from "./catalog-form"
import { CatalogLinkedExercises } from "./catalog-linked-exercises"
import type { CatalogPanelRequest } from "../types/catalog-panel-request"
import styles from "../styles/catalog-panels.module.css"

export type { CatalogPanelRequest } from "../types/catalog-panel-request"
type Props = {
  request: CatalogPanelRequest | null
  onClose: () => void
  onChanged: () => void
  onEdit: () => void
  onOpenExercise: (id: string) => void
  panelTab: "detail" | "history"
  onPanelTab: (tab: "detail" | "history") => void
  setGuard: (value: "dirty" | "busy" | null) => void
  version: number
}

export function CatalogPanels({ request, ...callbacks }: Props) {
  if (!request) return null
  return (
    <CatalogPanel
      key={[
        request.mode,
        request.entity,
        request.mode === "create" ? request.groupId : request.id,
      ].join("/")}
      request={request}
      {...callbacks}
    />
  )
}

function CatalogPanel({
  request,
  onClose,
  onChanged,
  onEdit,
  onOpenExercise,
  panelTab,
  onPanelTab,
  setGuard,
  version,
}: Omit<Props, "request"> & { request: CatalogPanelRequest }) {
  const catalog = useCatalogService()
  const mode = request.mode
  const [record, setRecord] = useState<CatalogRecord | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(true)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [confirmation, setConfirmation] = useState<"delete" | "discard" | null>(
    request.mode !== "create" && request.confirmDelete ? "delete" : null
  )
  const [viewer, setViewer] = useState(false)
  const [badImage, setBadImage] = useState("")
  const lock = useRef(false)
  const reduced = useReducedMotion()
  const returnFocus = useRef(
    typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  )
  const id = request.mode === "create" ? request.groupId : request.id
  const fetchEntity = request.mode === "create" ? "group" : request.entity

  useEffect(() => {
    setGuard(busy ? "busy" : dirty ? "dirty" : null)
    return () => setGuard(null)
  }, [busy, dirty, setGuard])

  useEffect(() => {
    let active = true
    if (!id) {
      setLoading(false)
      return
    }
    catalog
      .getCatalogDetail(fetchEntity, id)
      .then((detail) => {
        if (active) {
          setRecord(detail)
          setError("")
        }
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Falha ao carregar registro."
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [catalog, fetchEntity, id, reload])
  useEffect(() => {
    if (mode !== "detail" || !open || busy || confirmation || viewer) return
    const refresh = () => setReload((n) => n + 1)
    window.addEventListener("ozma:catalog-changed", refresh)
    return () => window.removeEventListener("ozma:catalog-changed", refresh)
  }, [mode, open, busy, confirmation, viewer])

  const close = useCallback(() => {
    if (busy || lock.current) return
    if (dirty) setConfirmation("discard")
    else setOpen(false)
  }, [busy, dirty])

  async function mutate(kind: "delete" | "status") {
    if (!record || lock.current) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      if (kind === "delete") {
        await catalog.deleteCatalogRecord(
          record.entity,
          record.id,
          record.revision
        )
        setConfirmation(null)
        setOpen(false)
      } else {
        await catalog.setCatalogStatus(
          record.entity,
          record.id,
          !record.isActive,
          record.revision
        )
        setRecord((current) =>
          current
            ? {
                ...current,
                isActive: !current.isActive,
                revision: current.revision + 1,
              }
            : current
        )
      }
      onChanged()
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Falha ao alterar registro."
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const exercise = request.entity === "exercise"
  const noun = exercise ? "exercício" : "grupo"
  const title =
    mode === "detail"
      ? (record?.name ?? "Detalhes")
      : (mode === "create" ? "Novo " : "Editar ") + noun
  const media = record?.entity === "exercise" ? record.media : null
  const preview =
    media?.thumbnailUrl || (media?.kind === "image" ? media.url : "")
  const previewIsVideo = Boolean(media && (
    media.thumbnailUrl
      ? media.thumbnailMimeType?.startsWith("video/") ?? true
      : media.mimeType.startsWith("video/")
  ))
  const blocked =
    record && !record.canDelete ? "Este registro está em uso." : undefined

  return (
    <Sheet
      manageBack={false}
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
      onOpenChangeComplete={(visible) => {
        if (!visible) onClose()
      }}
    >
      <SheetContent
        className={styles.panel}
        showCloseButton={false}
        finalFocus={returnFocus}
      >
        <header className={styles.header}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {mode === "detail" && record?.entity === "exercise" && (
                <p className="mb-1 text-xs tracking-wide break-words text-muted-foreground">
                  {record.muscleGroupName}
                </p>
              )}
              <SheetTitle className="text-xl break-words">{title}</SheetTitle>
            </div>
            {mode === "detail" && record && (
              <div className="ml-auto flex min-h-11 shrink-0 items-center gap-2 text-xs">
                {record.isActive ? (
                  <FaCircleCheck
                    aria-hidden="true"
                    className="text-[var(--success)]"
                  />
                ) : (
                  <FaCirclePause
                    aria-hidden="true"
                    className="text-muted-foreground"
                  />
                )}
                {record.isActive ? "Ativo" : "Inativo"}
                <Switch
                  aria-label={
                    (record.isActive ? "Desativar " : "Ativar ") + noun
                  }
                  checked={record.isActive}
                  disabled={busy}
                  onCheckedChange={() => mutate("status")}
                />
              </div>
            )}
            <Button
              onClick={close}
              variant="ghost"
              className="size-11"
              aria-label="Fechar painel"
              disabled={busy}
            >
              <FaXmark />
            </Button>
          </div>
        </header>
        {error && (
          <div role="alert" className="mx-5 my-2 text-destructive">
            {error}{" "}
            <Button variant="link" onClick={() => setReload((n) => n + 1)}>
              Atualizar registro
            </Button>
          </div>
        )}
        {loading ? (
          <p className={styles.body} role="status">
            Carregando…
          </p>
        ) : id && !record ? null : mode === "detail" && record ? (
          <>
            <div className={styles.body}>
              <Tabs
                value={panelTab}
                onValueChange={(value) =>
                  onPanelTab(value as "detail" | "history")
                }
              >
                <TabsList variant="line" aria-label="Informações do registro">
                  <TabsTrigger value="detail" className="min-h-11">
                    Detalhes
                  </TabsTrigger>
                  <TabsTrigger value="history" className="min-h-11">
                    Histórico
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="detail" className="grid gap-4 pt-4">
                  {record.entity === "group" ? (
                    <CatalogLinkedExercises
                      group={record}
                      version={version}
                      onOpen={onOpenExercise}
                    />
                  ) : (
                    <>
                      {!record.groupIsActive && (
                        <p className="rounded-lg border p-3">
                          O grupo está inativo. Este exercício está indisponível
                          para novos usos.
                        </p>
                      )}
                      {media ? (
                        <button
                          type="button"
                          onClick={() => setViewer(true)}
                          className="overflow-hidden rounded-xl border text-left shadow-sm"
                        >
                          {preview && badImage !== preview ? (
                            previewIsVideo ? (
                              <video
                                src={preview}
                                autoPlay
                                loop
                                muted
                                playsInline
                                preload="metadata"
                                aria-hidden="true"
                                onError={() => setBadImage(preview)}
                                className="max-h-64 w-full border-b bg-muted object-contain"
                              />
                            ) : (
                              <img
                                alt=""
                                src={preview}
                                onError={() => setBadImage(preview)}
                                className="max-h-64 w-full border-b bg-muted object-contain"
                              />
                            )
                          ) : (
                            <span className="grid min-h-40 place-items-center border-b bg-muted/40 text-muted-foreground">
                              {media.kind === "video" ? (
                                <FiFilm className="size-8" />
                              ) : (
                                <FiImage className="size-8" />
                              )}
                            </span>
                          )}
                          <span className="flex min-h-12 items-center gap-2 px-4 py-2">
                            <FaExpand />
                            <span className="min-w-0 break-all">
                              Ampliar {media.name}
                            </span>
                          </span>
                        </button>
                      ) : (
                        <p className="text-muted-foreground">
                          Nenhuma mídia vinculada.
                        </p>
                      )}
                    </>
                  )}
                </TabsContent>
                <TabsContent value="history">
                  <CatalogHistory key={record.revision} record={record} />
                </TabsContent>
              </Tabs>
            </div>
            <footer className={styles.footer}>
              {blocked && (
                <p className="w-full text-right text-xs text-muted-foreground">
                  {blocked}
                </p>
              )}
              <Button
                disabled={busy || !!blocked}
                variant="outline"
                onClick={() => {
                  setError("")
                  setConfirmation("delete")
                }}
              >
                <FaTrashCan />
                Excluir
              </Button>
              <Button disabled={busy} onClick={onEdit}>
                <FaPen />
                Editar
              </Button>
            </footer>
          </>
        ) : (
          <m.div
            className={styles.form}
            initial={reduced ? false : { opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18 }}
          >
            <CatalogForm
              entity={request.entity}
              record={mode === "edit" ? record : null}
              group={
                mode === "create" &&
                record?.entity === "group" &&
                record.isActive
                  ? record
                  : null
              }
              busy={busy}
              onBusy={setBusy}
              onDirty={setDirty}
              onCancel={close}
              onChanged={onChanged}
              onSaved={() => {
                setDirty(false)
                setOpen(false)
                onChanged()
              }}
            />
          </m.div>
        )}
        {viewer && media && record && (
          <MediaViewer
            media={media}
            itemName={record.name}
            onClose={() => setViewer(false)}
          />
        )}
        <AlertDialog
          open={
            confirmation === "discard" ||
            (confirmation === "delete" && !!record)
          }
          onOpenChange={(next) => {
            if (!next && !busy) setConfirmation(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirmation === "discard"
                  ? "Descartar alterações?"
                  : "Excluir “" + (record?.name ?? "") + "”?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirmation === "discard"
                  ? "As alterações deste formulário serão perdidas."
                  : (blocked ?? "A exclusão é permanente.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {confirmation === "delete" && error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>
                {confirmation === "discard" ? "Continuar editando" : "Cancelar"}
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={busy || (confirmation === "delete" && !!blocked)}
                onClick={() => {
                  if (confirmation === "discard") {
                    setConfirmation(null)
                    setOpen(false)
                  } else void mutate("delete")
                }}
              >
                {confirmation === "discard"
                  ? "Descartar"
                  : busy
                    ? "Excluindo…"
                    : "Excluir"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
