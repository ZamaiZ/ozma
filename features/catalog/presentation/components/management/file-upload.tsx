"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import { FaFileArrowUp, FaTrashCan } from "react-icons/fa6"
import { Button } from "@/components/ui/button"
import { catalogMimeTypes, mediaLimits } from "@/features/catalog/config/media"
import type { CatalogUploadProgress } from "@/features/catalog/application/contracts/catalog-write"
import type { PreviewMedia } from "./media-viewer"

type Props = {
  id: string
  file: File | null
  current?: (PreviewMedia & { size: number }) | null
  disabled: boolean
  onChange: (file: File | null) => void
  error?: string
  progress?: CatalogUploadProgress | null
}

export function FileUpload({
  id,
  file,
  current,
  onChange,
  disabled,
  error,
  progress,
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [localError, setError] = useState("")
  const [url, setUrl] = useState("")
  const [failedUrl, setFailedUrl] = useState("")
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!file) {
      setUrl("")
      return
    }
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])
  const preview = file
    ? { name: file.name, size: file.size, mimeType: file.type, url }
    : current
  const processingLabel =
    preview?.mimeType === "image/gif" || preview?.mimeType.startsWith("video/")
      ? "Gerando prévia WebM"
      : "Convertendo para WebM"

  function choose(files: FileList | null) {
    if (!files?.length || disabled) return
    const next = files[0]
    if (files.length !== 1)
      return setError("Selecione um arquivo por exercício.")
    if (!catalogMimeTypes.includes(next.type))
      return setError("Use JPEG, PNG, WebP, GIF, MP4 ou WebM.")
    if (
      !next.size ||
      next.size >
        (next.type.startsWith("video/") ? mediaLimits.video : mediaLimits.image)
    )
      return setError(
        "Escolha um arquivo com conteúdo, até 10 MiB para imagem ou 50 MiB para vídeo."
      )
    setError("")
    onChange(next)
  }

  return (
    <div className="grid gap-2">
      <span className="font-medium">
        Mídia{" "}
        <span className="font-normal text-muted-foreground">(opcional)</span>
      </span>
      <m.div
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDrag(true)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDrag(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDrag(false)
          choose(event.dataTransfer.files)
        }}
        animate={
          drag
            ? {
                scale: reduced ? 1 : 1.012,
                borderColor: "var(--primary)",
                backgroundColor: "var(--accent)",
              }
            : {
                scale: 1,
                borderColor: "var(--input)",
                backgroundColor: "var(--muted)",
              }
        }
        transition={{ duration: reduced ? 0 : 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        className="rounded-xl border border-dashed p-3"
      >
        <input
          ref={input}
          type="file"
          hidden
          accept={catalogMimeTypes.join(",")}
          disabled={disabled}
          onChange={(event) => {
            choose(event.target.files)
            event.target.value = ""
          }}
        />
        <Button
          id={id}
          aria-describedby={error || localError ? id + "-error" : undefined}
          type="button"
          variant="outline"
          disabled={disabled}
          className="min-h-11"
          onClick={() => input.current?.click()}
        >
          <FaFileArrowUp />
          {preview ? "Substituir arquivo" : "Selecionar arquivo"}
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          Ou arraste uma imagem (até 10 MiB) ou vídeo (até 50 MiB).
        </p>
      </m.div>
      <AnimatePresence initial={false}>
        {preview && (
          <m.div
            layout
            key={preview.url || preview.name}
            initial={reduced ? false : { opacity: 0, y: 6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.985 }
            }
            transition={{
              duration: reduced ? 0 : 0.2,
              ease: [0.2, 0.8, 0.2, 1],
            }}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border p-3"
          >
            {preview.url &&
              (failedUrl === preview.url ? (
                <p className="col-span-2 text-muted-foreground">
                  Prévia indisponível neste navegador.
                </p>
              ) : preview.mimeType.startsWith("video/") ? (
                <video
                  src={preview.url}
                  playsInline
                  controls
                  preload="metadata"
                  className="col-span-2 max-h-40 w-full"
                  onError={() => setFailedUrl(preview.url)}
                />
              ) : (
                <img
                  src={preview.url}
                  alt={preview.name}
                  className="col-span-2 max-h-40 w-full object-contain"
                  onError={() => setFailedUrl(preview.url)}
                />
              ))}
            <div className="min-w-0">
              <p className="break-all">{preview.name}</p>
              <small className="text-muted-foreground">
                {(preview.size / 1024 ** 2).toLocaleString("pt-BR", {
                  maximumFractionDigits: 2,
                })}{" "}
                MiB
              </small>
            </div>
            <Button
              variant="ghost"
              type="button"
              className="size-11"
              aria-label="Remover mídia"
              disabled={disabled}
              onClick={() => {
                setError("")
                onChange(null)
              }}
            >
              <FaTrashCan />
            </Button>
            {progress !== null && progress !== undefined && (
              <div className="col-span-2 grid grid-cols-[1fr_auto] items-center gap-2">
                <m.div
                  role="progressbar"
                  aria-label={
                    progress === "converting"
                      ? `${processingLabel}: ${preview.name}`
                      : `Enviando ${preview.name}`
                  }
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={
                    typeof progress === "number" ? progress : undefined
                  }
                  aria-valuetext={
                    progress === "converting"
                      ? processingLabel
                      : `${progress}% enviado`
                  }
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <m.div
                    className="h-full rounded-full bg-primary"
                    animate={
                      progress === "converting"
                        ? { width: ["25%", "72%", "25%"] }
                        : { width: `${progress}%` }
                    }
                    transition={{
                      duration:
                        progress === "converting"
                          ? reduced
                            ? 0
                            : 1.1
                          : reduced
                            ? 0
                            : 0.16,
                      repeat: progress === "converting" && !reduced ? Infinity : 0,
                      ease: [0.2, 0.8, 0.2, 1],
                    }}
                  />
                </m.div>
                <small className="text-muted-foreground tabular-nums">
                  {progress === "converting" ? `${processingLabel}…` : `${progress}%`}
                </small>
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>
      {(error || localError) && (
        <p id={id + "-error"} role="alert" className="text-destructive">
          {error || localError}
        </p>
      )}
    </div>
  )
}
