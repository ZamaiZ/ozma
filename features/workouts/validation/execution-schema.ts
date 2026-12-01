import { z } from "zod"

const id = z.uuid()
const operation = { operationId: id, sessionId: id }

export const workoutExecutionSessionIdSchema = id

export const workoutExecutionCommandSchema = z.discriminatedUnion("type", [
  z.object({
    ...operation,
    type: z.literal("start"),
    planId: id,
    planRevision: z.number().int().positive(),
    startedAt: z.iso.datetime({ offset: true }).optional(),
  }),
  z.object({ ...operation, type: z.literal("select_exercise"), expectedRevision: z.number().int().positive(), exerciseId: id }),
  z.object({ ...operation, type: z.literal("start_set"), expectedRevision: z.number().int().positive(), setId: id, prescriptionSetPosition: z.number().int().min(1).max(2000).nullable().optional(), blockPosition: z.number().int().min(1).max(20).nullable().optional() }).refine((command) => (command.prescriptionSetPosition !== undefined) !== (command.blockPosition !== undefined), {
    path: ["prescriptionSetPosition"],
    message: "Informe a posição da série prescrita.",
  }),
  z.object({ ...operation, type: z.literal("complete_set"), expectedRevision: z.number().int().positive(), setId: id, repetitions: z.number().int().min(0).max(1000), loadKg: z.number().min(0).max(10000).nullable(), restSeconds: z.number().int().min(0).max(3600) }),
  z.object({ ...operation, type: z.literal("edit_set"), expectedRevision: z.number().int().positive(), setId: id, repetitions: z.number().int().min(0).max(1000), loadKg: z.number().min(0).max(10000).nullable() }),
  z.object({
    ...operation,
    type: z.literal("acknowledge_rest"),
    expectedRevision: z.number().int().positive(),
    restEndsAt: z.iso.datetime({ offset: true }).optional(),
  }),
  z.object({ ...operation, type: z.literal("finish"), expectedRevision: z.number().int().positive() }),
  z.object({ ...operation, type: z.literal("discard") }),
])
