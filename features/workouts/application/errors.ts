export type WorkoutIssue = {
  field?: string
  message: string
}

export class WorkoutError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly issues: WorkoutIssue[] = [],
    readonly diagnosticCode?: string,
    readonly diagnosticId?: string,
    readonly diagnosticStage?: string,
    readonly diagnosticOperation?: string,
    readonly diagnosticCategory?: string,
    readonly diagnosticCause?: string,
    readonly diagnosticReference?: string
  ) {
    super(message)
    this.name = "WorkoutError"
  }
}
