export type WorkoutIssue = {
  field?: string
  message: string
}

export class WorkoutError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly issues: WorkoutIssue[] = []
  ) {
    super(message)
    this.name = "WorkoutError"
  }
}
