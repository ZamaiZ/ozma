"use client"

import { FaArrowRight, FaDumbbell, FaLayerGroup } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import {
  ListError,
  ListSkeleton,
} from "@/features/catalog/presentation/components/management/list-controls"
import type {
  CatalogExercise,
  CatalogGroup,
} from "@/features/catalog/application/contracts/catalog-read"
import { useCatalogList } from "../hooks/use-catalog-list"
import { RecordStatus } from "./catalog-grid"
import styles from "../styles/catalog-panels.module.css"

export function CatalogLinkedExercises({
  group,
  version,
  onOpen,
}: {
  group: CatalogGroup
  version: number
  onOpen: (id: string) => void
}) {
  const query = {
    entity: "exercise" as const,
    groupId: group.id,
    pageSize: 25,
    sortBy: "name" as const,
    sortDirection: "asc" as const,
  }
  const active = useCatalogList({ ...query, status: "active" }, version)
  const inactive = useCatalogList({ ...query, status: "inactive" }, version)
  const rows = [...active.rows, ...inactive.rows]
    .filter((row): row is CatalogExercise => row.entity === "exercise")
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id)
    )
  const loading =
    (!active.loaded && !active.error) || (!inactive.loaded && !inactive.error)
  return (
    <section className={styles.linked} aria-label="Exercícios vinculados">
      <RevealGroup>
        <RevealItem>
          <div className={styles.linkedHeading}>
            <span className={styles.linkedIcon}>
              <FaLayerGroup aria-hidden="true" />
            </span>
            <div>
              <h3>Exercícios vinculados</h3>
              <p>Explore os exercícios deste grupo</p>
            </div>
            <span className={styles.linkedCount}>{group.exerciseCount}</span>
          </div>
        </RevealItem>
      </RevealGroup>
      {loading && <ListSkeleton />}
      {active.error && <ListError error={active.error} retry={active.retry} />}
      {inactive.error && (
        <ListError error={inactive.error} retry={inactive.retry} />
      )}
      {!loading && !active.error && !inactive.error && !rows.length && (
        <p className={styles.linkedEmpty}>
          Nenhum exercício vinculado a este grupo.
        </p>
      )}
      {rows.length > 0 && (
        <div
          className={styles.linkedTable}
          role="list"
          aria-label="Lista de exercícios vinculados"
        >
          <div className={styles.linkedColumns} aria-hidden="true">
            <span>Exercício</span>
            <span>Status</span>
          </div>
          <RevealGroup mode="viewport">
            {rows.map((row) => (
              <RevealItem key={row.id}>
                <div role="listitem">
                  <button
                    type="button"
                    className={styles.linkedRow}
                    onClick={() => onOpen(row.id)}
                  >
                    <span className={styles.exerciseIcon}>
                      <FaDumbbell aria-hidden="true" />
                    </span>
                    <span className={styles.exerciseName}>{row.name}</span>
                    <RecordStatus record={row} />
                    <FaArrowRight
                      className={styles.rowArrow}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      )}
      {(active.hasMore || inactive.hasMore) && (
        <Button
          variant="outline"
          className="min-h-11 w-full"
          disabled={active.busy || inactive.busy}
          onClick={() => {
            if (active.hasMore) active.more()
            if (inactive.hasMore) inactive.more()
          }}
        >
          {active.busy || inactive.busy
            ? "Carregando…"
            : "Carregar mais exercícios"}
        </Button>
      )}
    </section>
  )
}
