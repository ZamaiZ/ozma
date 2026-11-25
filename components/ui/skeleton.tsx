import { cn } from "cn"
import styles from "./skeleton.module.css"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        styles.skeleton,
        "relative isolate overflow-hidden rounded-md bg-(--skeleton-surface)",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
