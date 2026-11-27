"use client"

import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import {
  FiChevronDown,
  FiFilm,
  FiImage,
  FiLayers,
  FiPlus,
} from "react-icons/fi"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Button } from "@/components/ui/button"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import {
  ListError,
  ListSkeleton,
  ManagementEmpty,
  StatusBadge,
} from "@/features/catalog/presentation/components/management/list-controls"
import type {
  CatalogExercise,
  CatalogGroup,
  CatalogMedia,
  CatalogStatus,
} from "@/features/catalog/application/contracts/catalog-read"
import { RecordContext, RecordMenu, type Act } from "./catalog-record-actions"
import { useCatalogList } from "../hooks/use-catalog-list"

export function MediaThumb({
  media,
  open,
}: {
  media: CatalogMedia | null
  open: (m: CatalogMedia) => void
}) {
  const reduced = useReducedMotion()
  const [hover, setHover] = useState(false)
  const [failed, setFailed] = useState("")
  const thumbnailMimeType = media?.thumbnailMimeType
    ?? (media?.thumbnailUrl ? "video/webm" : media?.mimeType)
  const previewIsVideo = thumbnailMimeType?.startsWith("video/") ?? false
  const playing = hover && !reduced && media?.kind !== "image"
  const source = media &&
    (playing && media.kind === "video"
      ? media.url
      : media.thumbnailUrl || (media.kind !== "video" || !media.mimeType.startsWith("video/") ? media.url : null))
  const sourceIsVideo = source === media?.url
    ? media?.mimeType.startsWith("video/") ?? false
    : previewIsVideo
  const fallback = (
    <span>
      {media?.kind === "video" ? <FiFilm /> : <FiImage />}
      <span>{media ? "Prévia indisponível" : "Sem mídia"}</span>
    </span>
  )
  if (!media) return <div className="mg-thumb">{fallback}</div>
  return (
    <button
      className="mg-thumb"
      aria-label={`Ampliar ${media.name}`}
      onClick={(e) => {
        e.stopPropagation()
        open(media)
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      {source && failed !== source ? sourceIsVideo ? (
        <video
          src={source}
          autoPlay={playing}
          loop
          playsInline
          muted
          preload={playing ? "auto" : "metadata"}
          aria-hidden="true"
          onError={() => setFailed(source)}
        />
      ) : (
        <img
          alt=""
          src={source}
          loading="lazy"
          onError={() => setFailed(source)}
        />
      ) : (
        fallback
      )}
    </button>
  )
}

export function RecordStatus({
  record,
}: {
  record: CatalogExercise | CatalogGroup
}) {
  if (record.entity === "exercise" && record.isActive && !record.groupIsActive)
    return <StatusBadge active={false} label="Grupo inativo" />
  return <StatusBadge active={record.isActive} />
}

function More({
  busy,
  more,
  label,
}: {
  busy: boolean
  more: () => void
  label: string
}) {
  const anchor = useRef<HTMLButtonElement>(null)
  const callback = useRef(more)
  callback.current = more
  useEffect(() => {
    if (busy || !anchor.current || !("IntersectionObserver" in window)) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) callback.current()
      },
      { rootMargin: "100px" }
    )
    observer.observe(anchor.current)
    return () => observer.disconnect()
  }, [busy])
  return (
    <Button
      ref={anchor}
      className="mg-more"
      variant="outline"
      disabled={busy}
      onClick={more}
    >
      {busy ? "Carregando…" : label}
    </Button>
  )
}

type GridProps = {
  search: string
  status: CatalogStatus
  version: number
  onAction: Act
  create: (groupId?: string) => void
  view: (media: CatalogMedia, itemName: string) => void
}
function GroupLane({ group, ...props }: GridProps & { group: CatalogGroup }) {
  const [expanded, setExpanded] = useState(true)
  const list = useCatalogList(
    {
      entity: "exercise",
      groupId: group.id,
      search: props.search,
      status: props.status,
      pageSize: 25,
      sortBy: "name",
      sortDirection: "asc",
    },
    props.version,
    expanded
  )
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} className="mg-lane">
      <div className="mg-lane-head">
        <CollapsibleTrigger className="mg-lane-title">
          <FiChevronDown />
          <h2>{group.name}</h2>
        </CollapsibleTrigger>
        <StatusBadge active={group.isActive} />
        <RecordMenu record={group} onAction={props.onAction} />
      </div>
      <CollapsibleContent className="mg-disclosure">
        <div className="mg-lane-body">
          {!list.loaded && !list.error && <ListSkeleton cards />}
          {list.loaded && !list.rows.length && !list.error && (
            <ManagementEmpty
              title={
                group.exerciseCount
                  ? "Nenhum exercício neste filtro"
                  : "Grupo sem exercícios"
              }
              action={
                !group.exerciseCount && group.isActive ? (
                  <Button
                    variant="outline"
                    onClick={() => props.create(group.id)}
                  >
                    <FiPlus />
                    Novo exercício
                  </Button>
                ) : undefined
              }
            />
          )}
          <div className="mg-cards">
            <RevealGroup mode="viewport">
              {list.rows.map(
                (record) =>
                  record.entity === "exercise" && (
                    <RevealItem key={record.id}>
                      <RecordContext record={record} onAction={props.onAction}>
                        <article
                          className="mg-exercise"
                          onClick={(event) => {
                            if (
                              !(event.target as HTMLElement).closest("button")
                            )
                              props.onAction(record, "detail")
                          }}
                        >
                          <MediaThumb
                            media={record.media}
                            open={(media) => props.view(media, record.name)}
                          />
                          <div className="mg-card-body">
                            <div>
                              <button
                                className="mg-name"
                                onClick={() => props.onAction(record, "detail")}
                              >
                                {record.name}
                              </button>
                              <RecordStatus record={record} />
                            </div>
                            <RecordMenu
                              record={record}
                              onAction={props.onAction}
                            />
                          </div>
                        </article>
                      </RecordContext>
                    </RevealItem>
                  )
              )}
            </RevealGroup>
          </div>
          {list.error && <ListError error={list.error} retry={list.retry} />}
          {list.hasMore && !list.error && expanded && (
            <More
              label="Carregar mais exercícios"
              busy={list.busy}
              more={list.more}
            />
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function CatalogGrid(
  props: GridProps & { groupsOnly: boolean; createGroup: () => void }
) {
  const { groupsOnly, search, status, version, onAction } = props
  const list = useCatalogList(
    {
      entity: "group",
      grid: !groupsOnly,
      search,
      status,
      pageSize: 25,
      sortBy: "name",
      sortDirection: "asc",
    },
    version
  )
  return (
    <div className="mg-grid" aria-busy={list.busy}>
      {!list.loaded && !list.error && <ListSkeleton cards />}
      {list.loaded && !list.rows.length && !list.error && (
        <ManagementEmpty
          title={
            search
              ? "Nenhum resultado encontrado"
              : status === "inactive"
                ? "Nenhum registro inativo"
                : "Nenhum grupo muscular cadastrado"
          }
          description={search ? "Experimente outro termo de busca." : undefined}
          action={
            !search && status === "active" ? (
              <Button onClick={props.createGroup}>
                <FiPlus />
                Novo grupo
              </Button>
            ) : undefined
          }
        />
      )}
      <div className={groupsOnly ? "mg-cards" : "mg-lanes"}>
        {list.rows.map(
          (group) =>
            group.entity === "group" &&
            (groupsOnly ? (
              <RecordContext key={group.id} record={group} onAction={onAction}>
                <article
                  className="mg-group-card"
                  onClick={(event) => {
                    if (!(event.target as HTMLElement).closest("button"))
                      onAction(group, "detail")
                  }}
                >
                  <FiLayers />
                  <RecordMenu record={group} onAction={onAction} />
                  <button
                    className="mg-name"
                    onClick={() => onAction(group, "detail")}
                  >
                    {group.name}
                  </button>
                  <span>
                    {group.exerciseCount}{" "}
                    {group.exerciseCount === 1 ? "exercício" : "exercícios"}
                  </span>
                  <StatusBadge active={group.isActive} />
                </article>
              </RecordContext>
            ) : (
              <GroupLane key={group.id} group={group} {...props} />
            ))
        )}
      </div>
      {list.error && <ListError error={list.error} retry={list.retry} />}
      {list.hasMore && !list.error && (
        <More label="Carregar mais grupos" busy={list.busy} more={list.more} />
      )}
    </div>
  )
}
