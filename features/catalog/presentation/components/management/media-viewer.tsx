"use client"

import { useEffect, useRef, useState } from "react"
import { FaDownload } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTitle,
} from "@/components/ui/dialog"
import { XIcon } from "@/components/ui/icons"
import type { CatalogMedia } from "@/features/catalog/application/contracts/catalog-read"

export type PreviewMedia = { url: string; mimeType: string; name: string }

export function MediaViewer({
  media,
  itemName,
  onClose,
}: {
  media: CatalogMedia
  itemName: string
  onClose: () => void
}) {
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState("")
  const downloadRequest = useRef<AbortController | null>(null)
  const dialogFocus = useRef<HTMLDivElement>(null)
  const returnFocus = useRef(
    typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  )
  const sizeInMiB = media.size / 1024 ** 2
  const sizeLabel =
    sizeInMiB > 0 && sizeInMiB < 0.01
      ? "< 0,01"
      : sizeInMiB.toLocaleString("pt-BR", { maximumFractionDigits: 2 })

  useEffect(() => () => downloadRequest.current?.abort(), [])

  async function download() {
    if (downloadRequest.current) return
    const controller = new AbortController()
    downloadRequest.current = controller
    setDownloading(true)
    setDownloadError("")
    try {
      const query = new URLSearchParams({
        id: media.id,
        download: "1",
        filename: media.name,
      })
      const response = await fetch(`/api/catalog/media?${query}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      })
      const data: unknown = await response.json().catch(() => null)
      if (
        !response.ok ||
        !data ||
        typeof data !== "object" ||
        !("url" in data) ||
        typeof data.url !== "string"
      )
        throw new Error("download")
      if (controller.signal.aborted) return
      const link = document.createElement("a")
      link.href = data.url
      link.referrerPolicy = "no-referrer"
      link.download = media.name
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch {
      if (!controller.signal.aborted)
        setDownloadError(
          "Não foi possível preparar o download. Tente novamente."
        )
    } finally {
      if (downloadRequest.current === controller) downloadRequest.current = null
      if (!controller.signal.aborted) setDownloading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(visible) => {
        if (!visible) downloadRequest.current?.abort()
        setOpen(visible)
      }}
      onOpenChangeComplete={(visible) => {
        if (!visible) onClose()
      }}
    >
      <DialogContent
        ref={dialogFocus}
        initialFocus={dialogFocus}
        finalFocus={returnFocus}
        showCloseButton={false}
        className="max-h-[92dvh] overflow-auto p-4 sm:max-w-4xl sm:p-5"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
          <RevealGroup mode="sequence">
            <RevealItem className="col-start-1 row-start-1 min-w-0 self-end">
              <DialogTitle className="text-lg leading-snug break-words">
                {itemName}
              </DialogTitle>
            </RevealItem>
            <RevealItem className="col-start-1 row-start-2 min-w-0 self-start">
              <p className="text-xs break-words text-muted-foreground">
                <span className="italic">{media.name}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{sizeLabel} MiB</span>
              </p>
            </RevealItem>
            <RevealItem className="col-start-2 row-span-2 row-start-1 flex items-start gap-1">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 min-w-11 px-3"
                onClick={download}
                disabled={downloading}
                aria-label={
                  downloading ? "Preparando download" : "Baixar mídia"
                }
              >
                <FaDownload aria-hidden="true" />
                <span className="hidden sm:inline">
                  {downloading ? "Preparando…" : "Baixar"}
                </span>
              </Button>
              <DialogClose
                aria-label="Fechar mídia"
                render={<Button variant="ghost" className="size-11" />}
              >
                <XIcon />
              </DialogClose>
            </RevealItem>
            <RevealItem className="col-span-2 mt-3 min-w-0">
              {failed ? (
                <p
                  role="status"
                  className="rounded-lg bg-muted p-4 text-muted-foreground"
                >
                  O navegador não conseguiu abrir esta mídia.
                </p>
              ) : !media.mimeType.startsWith("video/") ? (
                <img
                  src={media.url}
                  alt={itemName}
                  onError={() => setFailed(true)}
                  className="mx-auto max-h-[72dvh] max-w-full rounded-lg object-contain"
                />
              ) : media.kind === "video" ? (
                <video
                  controls
                  playsInline
                  src={media.url}
                  aria-label={itemName}
                  onError={() => setFailed(true)}
                  className="max-h-[72dvh] w-full rounded-lg bg-black"
                />
              ) : (
                <video
                  src={media.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={itemName}
                  onError={() => setFailed(true)}
                  className="mx-auto max-h-[72dvh] max-w-full rounded-lg bg-black object-contain"
                />
              )}
            </RevealItem>
          </RevealGroup>
          {downloadError && (
            <p
              role="alert"
              className="col-span-2 mt-2 text-sm text-destructive"
            >
              {downloadError}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
