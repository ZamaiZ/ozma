import { z } from "zod"
import { mediaLimits } from "../config/media"

export const catalogEntitySchema = z.enum(["group", "exercise"])
export const catalogQuerySchema = z.object({
  action: z.literal("list"),
  entity: catalogEntitySchema,
  status: z.enum(["active", "inactive"]).default("active"),
  search: z.string().max(255).default(""),
  page: z.coerce.number().int().min(1).max(2147483647).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
  sortBy: z
    .enum(["name", "muscleGroupName", "isActive", "exerciseCount"])
    .default("name"),
  sortDirection: z.enum(["asc", "desc"]).default("asc"),
  groupId: z.uuid().optional(),
  grid: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
})
const identity = { entity: catalogEntitySchema, id: z.uuid() }
const version = { ...identity, revision: z.number().int().positive() }
const holder = z.object({
  clientId: z.uuid(),
  id: z.uuid().optional(),
  revision: z.number().int().positive().optional(),
  name: z.string().trim().max(120),
  muscleGroupId: z.uuid().optional(),
  mediaIntent: z.enum(["keep", "remove", "replace"]).default("keep"),
})
export const catalogReadSchema = z.discriminatedUnion("action", [
  catalogQuerySchema,
  z.object({ action: z.literal("detail"), ...identity }),
  z.object({
    action: z.literal("history"),
    ...identity,
    cursor: z
      .string()
      .regex(/^[1-9][0-9]{0,17}$/)
      .optional(),
  }),
])
export const catalogCommandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("prepare"),
    entity: catalogEntitySchema,
    operationId: z.uuid(),
    items: z.array(holder).min(1).max(mediaLimits.items),
    uploads: z
      .array(
        z.object({
          clientId: z.uuid(),
          name: z.string().min(1).max(255),
          size: z.number().int().positive().max(mediaLimits.video),
          mimeType: z.string().max(32),
          digest: z.string().regex(/^[a-f0-9]{64}$/),
          poster: z.object({
            name: z.string().min(1).max(255),
            size: z.number().int().positive().max(2 * 1024 ** 2),
            mimeType: z.literal("image/jpeg"),
            digest: z.string().regex(/^[a-f0-9]{64}$/),
          }).nullable().optional(),
        })
      )
      .max(mediaLimits.items),
  }),
  z.object({ action: z.literal("commit"), operationId: z.uuid() }),
  z.object({
    action: z.literal("inline"),
    name: z.string().trim().min(2).max(80),
  }),
  z.object({ action: z.literal("status"), ...version, isActive: z.boolean() }),
  z.object({ action: z.literal("delete"), ...version }),
])
export const catalogUploadSchema = z.object({
  operationId: z.uuid(),
  clientId: z.uuid(),
  kind: z.enum(["source", "poster"]),
  stage: z.enum(["authorize", "verify"]),
})
