"use server"

import { refresh } from "next/cache"
import type { z } from "zod"

import { getRoutineService } from "@/app/_composition/routine"
import type {
  ActionResult,
  CloseDayInput,
  ItemInput,
  LogUseInput,
  MoveItemInput,
  OnboardingInput,
  SetDoneInput,
  SetEssentialInput,
} from "@/features/routine/application/contracts"
import { RoutineError } from "@/features/routine/application/errors"
import type { RoutineService } from "@/features/routine/application/use-cases/routine-service"
import {
  closeDaySchema,
  cycleStartSchema,
  itemIdSchema,
  itemSchema,
  logUseSchema,
  moveItemSchema,
  onboardingSchema,
  setDoneSchema,
  setEssentialSchema,
} from "@/features/routine/validation/schema"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"

/** Toda escrita passa por aqui: entrada validada, sessão conferida no serviço. */
async function execute<Input, Data>(
  schema: z.ZodType<Input>,
  input: unknown,
  operation: (service: RoutineService, data: Input) => Promise<Data>
): Promise<ActionResult<Data>> {
  const parsed = schema.safeParse(input)
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Confira os dados.",
    }

  try {
    const service = await getRoutineService()
    const data = await operation(service, parsed.data)
    refresh()
    return { ok: true, data }
  } catch (error) {
    if (error instanceof RoutineError)
      return { ok: false, message: error.message }
    logServerDiagnostic(
      { area: "routine", route: "routine", stage: "action" },
      { name: error instanceof Error ? error.name : "unknown" }
    )
    return { ok: false, message: "Não deu certo agora. Tente novamente." }
  }
}

export async function setDoneAction(input: SetDoneInput) {
  return execute(setDoneSchema, input, async (service, data) => {
    await service.setDone(data)
    return null
  })
}

export async function logUseAction(input: LogUseInput) {
  return execute(logUseSchema, input, (service, data) => service.logUse(data))
}

export async function removeUseAction(eventId: string) {
  return execute(itemIdSchema, eventId, async (service, id) => {
    await service.removeUse(id)
    return null
  })
}

export async function closeDayAction(input: CloseDayInput) {
  return execute(closeDaySchema, input, async (service, data) => {
    await service.closeDay(data)
    return null
  })
}

export async function saveItemAction(input: ItemInput) {
  return execute(itemSchema, input, (service, data) => service.saveItem(data))
}

export async function completeOnboardingAction(input: OnboardingInput) {
  return execute(onboardingSchema, input, async (service, data) => {
    await service.completeOnboarding(data)
    return null
  })
}

export async function setEssentialAction(input: SetEssentialInput) {
  return execute(setEssentialSchema, input, async (service, data) => {
    await service.setEssential(data)
    return null
  })
}

export async function archiveItemAction(itemId: string) {
  return execute(itemIdSchema, itemId, async (service, id) => {
    await service.archiveItem(id)
    return null
  })
}

export async function moveItemAction(input: MoveItemInput) {
  return execute(moveItemSchema, input, async (service, data) => {
    await service.moveItem(data)
    return null
  })
}

export async function setCycleStartAction(startedOn: string) {
  return execute(cycleStartSchema, startedOn, async (service, date) => {
    await service.setCycleStart(date)
    return null
  })
}
