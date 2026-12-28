import { z } from "zod"

import {
  dayBlocks,
  focusOutcomes,
  itemFeatures,
  itemKinds,
  triggerTags,
} from "../application/contracts"
import { MAX_ESSENTIALS } from "../application/essentials"
import { FOCUS_MAXIMUM_MINUTES } from "../application/focus"

// Os limites espelham as constraints de `routine_core.sql`.
const localDate = z.iso.date("Data inválida.")
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido.")
  .nullable()
const title = z
  .string()
  .trim()
  .min(1, "Dê um nome.")
  .max(60, "Use até 60 caracteres.")
const nickname = z
  .string()
  .trim()
  .max(24, "O apelido tem até 24 caracteres.")
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres.`)
    .nullable()
    .transform((value) => value || null)

export const itemIdSchema = z.uuid()
export const cycleStartSchema = localDate

export const itemSchema = z
  .object({
    id: z.uuid().optional(),
    kind: z.enum(itemKinds),
    title,
    nickname: nickname.nullable().transform((value) => value || null),
    block: z.enum(dayBlocks).nullable(),
    time,
    feature: z.enum(itemFeatures).nullable(),
  })
  .superRefine((item, context) => {
    if (item.kind === "reduce" && !item.nickname)
      context.addIssue({
        code: "custom",
        path: ["nickname"],
        message: "Dê um apelido: é o que aparece nas telas.",
      })
    if (item.kind === "do" && !item.block)
      context.addIssue({
        code: "custom",
        path: ["block"],
        message: "Escolha o período do dia.",
      })
  })
  .transform((item) =>
    item.kind === "reduce"
      ? { ...item, block: null, time: null, feature: null }
      : item
  )

export const setDoneSchema = z.object({
  itemId: z.uuid(),
  localDate,
  done: z.boolean(),
  minutes: z.number().int().min(1).max(FOCUS_MAXIMUM_MINUTES).optional(),
  outcome: z.enum(focusOutcomes).optional(),
})

export const logUseSchema = z.object({
  itemId: z.uuid(),
  localDate,
  trigger: z.enum(triggerTags),
  note: optionalText(500).optional(),
})

export const closeDaySchema = z.object({
  localDate,
  beforeText: optionalText(500),
  firstTomorrow: optionalText(140),
  screenMinutes: z
    .number()
    .int()
    .min(0)
    .max(1440, "Um dia tem no máximo 24 horas.")
    .nullable(),
})

export const setEssentialSchema = z.object({
  itemId: z.uuid(),
  essential: z.boolean(),
})

export const moveItemSchema = z.object({
  itemId: z.uuid(),
  direction: z.enum(["up", "down"]),
})

export const onboardingSchema = z.object({
  essentials: z
    .array(
      z.object({
        title,
        block: z.enum(dayBlocks),
        time,
        feature: z.enum(itemFeatures).nullable(),
      })
    )
    .min(1, "Escolha pelo menos um essencial.")
    .max(MAX_ESSENTIALS, "São no máximo 3 essenciais."),
  reduce: z
    .array(z.object({ title, nickname: nickname.min(1, "Dê um apelido.") }))
    .max(20),
})
