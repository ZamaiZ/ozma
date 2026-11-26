"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { FaArrowRight, FaDumbbell, FaPlus, FaTrashCan } from "react-icons/fa6"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { WorkoutLibraryItem } from "../../application/contracts/workout"
import { useWorkoutApi } from "../context/workout-api-context"
import styles from "../styles/workouts.module.css"

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value))
}

export function WorkoutLibrary() {
  const workoutApi = useWorkoutApi()
  const [workouts, setWorkouts] = useState<WorkoutLibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<WorkoutLibraryItem | null>(null)
  const [deletePending, setDeletePending] = useState(false)

  useEffect(() => {
    let active = true
    workoutApi
      .list()
      .then((items) => {
        if (active) setWorkouts(items)
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar os treinos."
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [workoutApi])

  async function confirmDelete() {
    if (!deleting) return
    setDeletePending(true)
    setError(null)
    try {
      await workoutApi.delete(deleting.id)
      setWorkouts((current) =>
        current.filter((item) => item.id !== deleting.id)
      )
      setDeleting(null)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível excluir o treino."
      )
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <header className={styles.libraryHero}>
        <RevealGroup mode="sequence" staggerMs={75} maxSlots={3}>
          <RevealItem className={styles.heroCopy}>
            <span className={styles.eyebrow}>Seu espaço de movimento</span>
            <h1>
              Treinos que acompanham <em>seu ritmo.</em>
            </h1>
            <p>
              Monte suas sequências, organize cada etapa e deixe suas
              recomendações sempre por perto.
            </p>
          </RevealItem>
          <RevealItem className={styles.heroOrb} ariaHidden>
            <span className={styles.orbRing} />
            <span className={styles.orbCore}>
              <FaDumbbell />
            </span>
            <i className={styles.orbDotOne} />
            <i className={styles.orbDotTwo} />
          </RevealItem>
          <RevealItem className={styles.heroCreateReveal}>
            <Link href="/workouts/new" className={styles.heroCreate}>
              <span className={styles.heroCreateIcon}>
                <FaPlus aria-hidden="true" />
              </span>
              <span>
                <strong>Criar treino</strong>
                <small>Comece uma nova sequência</small>
              </span>
              <FaArrowRight
                className={styles.heroCreateArrow}
                aria-hidden="true"
              />
            </Link>
          </RevealItem>
        </RevealGroup>
      </header>

      <section
        className={styles.librarySection}
        aria-labelledby="library-heading"
      >
        <RevealGroup
          mode="viewport"
          staggerMs={65}
          maxSlots={3}
          animatePresence
        >
          <RevealItem key="library-heading" className={styles.libraryHeading}>
            <div>
              <span className={styles.eyebrow}>Sua biblioteca pessoal</span>
              <h2 id="library-heading">Meus treinos</h2>
            </div>
            {!loading && workouts.length > 0 && (
              <span className={styles.libraryCount}>
                {workouts.length} salvo{workouts.length === 1 ? "" : "s"}
              </span>
            )}
          </RevealItem>

          {error && (
            <RevealItem
              key="library-error"
              className={styles.errorBanner}
              role="alert"
              delayMs={0}
              animateExit
            >
              {error}
            </RevealItem>
          )}

          {loading ? (
            <RevealItem
              key="library-loading"
              className={styles.workoutGrid}
              ariaLabel="Carregando seus treinos"
              animateExit
            >
              {[0, 1, 2].map((item) => (
                <div key={item} className={styles.librarySkeleton} />
              ))}
            </RevealItem>
          ) : workouts.length ? (
            <RevealItem
              key="library-list"
              className={styles.workoutGrid}
              animateExit
              layout="position"
            >
              <RevealGroup mode="viewport" staggerMs={70} animatePresence>
                {workouts.map((workout, index) => (
                  <RevealItem
                    key={workout.id}
                    className={styles.revealItem}
                    animateExit
                    layout="position"
                  >
                    <article className={styles.libraryCard}>
                      <div className={styles.cardAccent} aria-hidden="true" />
                      <div className={styles.libraryCardTop}>
                        <span className={styles.cardOrdinal}>
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Excluir treino ${workout.name}`}
                          onClick={() => setDeleting(workout)}
                          className={styles.cardDelete}
                        >
                          <FaTrashCan />
                        </Button>
                      </div>
                      <Link
                        href={`/workouts/${workout.id}`}
                        className={styles.libraryCardLink}
                      >
                        <span
                          className={styles.cardDumbbell}
                          aria-hidden="true"
                        >
                          <FaDumbbell />
                        </span>
                        <h3>{workout.name}</h3>
                        <p>Atualizado em {formatDate(workout.updatedAt)}</p>
                        <div className={styles.cardStats}>
                          <span>
                            <strong>{workout.exerciseCount}</strong> exercício
                            {workout.exerciseCount === 1 ? "" : "s"}
                          </span>
                          <span>
                            <strong>{workout.blockCount}</strong> bloco
                            {workout.blockCount === 1 ? "" : "s"}
                          </span>
                        </div>
                        <span className={styles.cardOpen}>
                          Abrir treino <FaArrowRight aria-hidden="true" />
                        </span>
                      </Link>
                    </article>
                  </RevealItem>
                ))}
              </RevealGroup>
            </RevealItem>
          ) : (
            <RevealItem
              key="library-empty"
              className={styles.emptyLibrary}
              animateExit
            >
              <div className={styles.emptyIllustration} aria-hidden="true">
                <span>
                  <FaDumbbell />
                </span>
                <i />
                <i />
              </div>
              <span className={styles.eyebrow}>Um plano de cada vez</span>
              <h3>Seu próximo treino começa aqui</h3>
              <p>
                Crie uma sequência, selecione seus exercícios e defina
                recomendações que façam sentido para você.
              </p>
              <Button render={<Link href="/workouts/new" />}>
                <FaPlus aria-hidden="true" /> Criar primeiro treino
              </Button>
            </RevealItem>
          )}
        </RevealGroup>
      </section>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <RevealGroup mode="sequence" staggerMs={55} maxSlots={2}>
            <RevealItem>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir este treino?</AlertDialogTitle>
                <AlertDialogDescription>
                  “{deleting?.name}” será removido da sua biblioteca. Essa ação
                  não pode ser desfeita.
                </AlertDialogDescription>
                <RevealGroup mode="sequence" maxSlots={1} animatePresence>
                  {error && (
                    <RevealItem
                      key="delete-error"
                      className={styles.dialogError}
                      role="alert"
                      delayMs={0}
                      animateExit
                    >
                      {error}
                    </RevealItem>
                  )}
                </RevealGroup>
              </AlertDialogHeader>
            </RevealItem>
            <RevealItem>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deletePending}>
                  Manter treino
                </AlertDialogCancel>
                <Button
                  variant="destructive"
                  onClick={confirmDelete}
                  disabled={deletePending}
                >
                  {deletePending ? "Excluindo…" : "Excluir treino"}
                </Button>
              </AlertDialogFooter>
            </RevealItem>
          </RevealGroup>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
