/** Vários avisos dentro de `waitMs` viram uma chamada só. */
export function coalesce(fn: () => void, waitMs: number): { run(): void; cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    run() {
      if (timer !== undefined) return
      timer = setTimeout(() => {
        timer = undefined
        fn()
      }, waitMs)
    },
    cancel() {
      clearTimeout(timer)
      timer = undefined
    },
  }
}
