"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"

import styles from "./today-screen.module.css"

export function ListSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.screen} role="status" aria-label={label}>
      <Skeleton className="h-10 w-48" />
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-11 w-full" />
      ))}
    </div>
  )
}

export function LoadError({ message }: { message: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <div className={styles.screen} role="alert">
      <p className={styles.empty}>{message}</p>
      <Button
        variant="outline"
        className={styles.wide}
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        {pending && <Spinner />}
        Tentar de novo
      </Button>
    </div>
  )
}
