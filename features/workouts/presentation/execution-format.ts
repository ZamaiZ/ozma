export function formatExecutionDuration(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainingSeconds = safeSeconds % 60
  if (hours) return `${hours}h ${String(minutes).padStart(2, "0")}min`
  if (minutes) return `${minutes} min ${String(remainingSeconds).padStart(2, "0")} s`
  return `${remainingSeconds} s`
}
