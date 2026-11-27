"use client"

import { useEffect, useRef, useState } from "react"
import { FaDumbbell, FaPlay } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import type { WorkoutMedia } from "../../application/contracts/workout"
import { useWorkoutApi } from "../context/workout-api-context"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import styles from "../styles/workouts.module.css"

export function WorkoutMediaDialog({
  media,
  title,
  className,
}: {
  media: WorkoutMedia | null
  title: string
  className?: string
}) {
  const workoutApi = useWorkoutApi()
  const [open, setOpen] = useState(false)
  const [visibleMediaId, setVisibleMediaId] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const mediaId = media?.id

  useEffect(() => {
    const trigger = triggerRef.current
    if (
      !mediaId ||
      !media?.hasThumbnail ||
      !trigger ||
      visibleMediaId === mediaId ||
      typeof IntersectionObserver === "undefined"
    )
      return
    const targetMediaId = mediaId
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleMediaId(targetMediaId)
        }
      },
      { rootMargin: "180px" }
    )
    observer.observe(trigger)
    return () => observer.disconnect()
  }, [media?.hasThumbnail, mediaId, visibleMediaId])

  if (!media) {
    return (
      <div
        className={`${styles.mediaThumb} ${className ?? ""}`}
        aria-hidden="true"
      >
        <FaDumbbell />
      </div>
    )
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.mediaThumb} ${styles.mediaTrigger} ${className ?? ""}`}
        aria-label={`Abrir mídia de ${title}`}
        onClick={() => {
          setVisibleMediaId(media.id)
          setOpen(true)
        }}
      >
        {media.hasThumbnail ? (
          media.thumbnailMimeType?.startsWith("video/") || (!media.thumbnailMimeType && (media.kind !== "image" || media.mimeType === "video/webm")) ? (
            <video
              src={visibleMediaId === media.id ? workoutApi.mediaUrl(media.id, true) : undefined}
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
            />
          ) : (
            <img
              src={visibleMediaId === media.id ? workoutApi.mediaUrl(media.id, true) : undefined}
              alt=""
              aria-hidden="true"
            />
          )
        ) : (
          <FaDumbbell aria-hidden="true" />
        )}
        {(media.kind === "video" || media.kind === "gif") && (
          <span className={styles.mediaPlay} aria-hidden="true">
            <FaPlay />
          </span>
        )}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className={styles.mediaSheet}>
          <RevealGroup mode="sequence" staggerMs={55} maxSlots={2}>
            <RevealItem>
              <SheetHeader className={styles.mediaHeader}>
                <SheetTitle>{title}</SheetTitle>
                <SheetDescription>Prévia do exercício</SheetDescription>
              </SheetHeader>
            </RevealItem>
            <RevealItem>
              <div className={styles.mediaFrame}>
                {media.mimeType.startsWith("image/") ? (
                  <img
                    src={workoutApi.mediaUrl(media.id)}
                    alt={`Mídia de ${title}`}
                  />
                ) : (
                  <video
                    src={workoutApi.mediaUrl(media.id)}
                    controls={media.kind !== "image"}
                    muted={media.kind === "image"}
                    playsInline
                    preload="metadata"
                    aria-label={`Mídia de ${title}`}
                  />
                )}
              </div>
            </RevealItem>
          </RevealGroup>
        </SheetContent>
      </Sheet>
    </>
  )
}
