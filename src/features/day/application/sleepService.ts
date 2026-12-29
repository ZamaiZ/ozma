import { appDay, localDay } from '../../../shared/lib/day'
import { checkNight, currentNight, isExpired, latestAt, mainAction, minutesSlept, nightTimes, type SleepView, type Targets } from '../domain/sleep'
import { DayError, type SleepRepository } from './ports'
import { dayFor, type Which } from './writable'

export type SleepService = ReturnType<typeof createSleepService>

export function createSleepService(repo: SleepRepository, now: () => Date) {
  /** O "Fui dormir" que ainda vale. */
  async function openNight() {
    const open = await repo.openNight()
    return open && !isExpired(open, now()) ? open : null
  }

  return {
    now,
    dayOf: (which: Which) => dayFor(which, now()),
    /** A data de calendário de agora: a de uma noite que termina neste instante. */
    calendarDay: () => localDay(now()),

    async read(day: string): Promise<SleepView> {
      const at = now()
      const current = day === appDay(at)
      const [nights, found, targets] = await Promise.all([
        repo.nights(current ? [...new Set([day, localDay(at)])] : [day]),
        current ? repo.openNight() : null,
        repo.targets(),
      ])
      const open = found && !isExpired(found, at) ? found : null
      const night = current ? currentNight(nights, day, at) : (nights[0] ?? null)
      return { day, night, open, action: mainAction(open, night, at), targets }
    },

    /** "Fui dormir". Com uma noite em aberto, troca o horário dela. Devolve o Desfazer. */
    async sleep(): Promise<() => Promise<void>> {
      const previous = await repo.openNight()
      const sleptAt = now().toISOString()
      if (previous) {
        await repo.update(previous.id, { sleptAt })
        return () => repo.update(previous.id, { sleptAt: previous.sleptAt })
      }
      const id = await repo.insert({ sleptAt, wokeAt: null })
      return () => repo.remove(id)
    },

    /** "Acordei". `null` quando não há "Fui dormir" valendo: a tela pede o horário. */
    async wake(): Promise<{ minutes: number; undo: () => Promise<void> } | null> {
      const open = await openNight()
      if (!open) return null
      const at = now()
      if ((await repo.nights([localDay(at)])).length > 0) {
        await repo.remove(open.id)
        throw new DayError('A noite de hoje já estava registrada. O "Fui dormir" foi descartado.')
      }
      if (at.getTime() - Date.parse(open.sleptAt) < 60_000) throw new DayError('Uma noite dura pelo menos 1 minuto.')
      const wokeAt = at.toISOString()
      await repo.update(open.id, { wokeAt })
      return { minutes: minutesSlept({ ...open, wokeAt })!, undo: () => repo.update(open.id, { wokeAt: null }) }
    },

    /**
     * Grava a noite que termina em `date`: corrige a que existe, fecha a em aberto ou cria.
     * `closing` diz que os horários são os da noite em aberto: ela nunca passa por cima de outra.
     */
    async saveNight(date: string, slept: string, woke: string, closing = false): Promise<void> {
      const at = now()
      if (![dayFor('today', at), dayFor('yesterday', at), localDay(at)].includes(date)) throw new DayError('Só dá para editar hoje e ontem.')
      if (!slept || !woke) throw new DayError('Preencha os dois horários.')
      const times = nightTimes(date, slept, woke)
      const problem = checkNight(times.sleptAt, times.wokeAt, at)
      if (problem) throw new DayError(problem)

      const [existing] = await repo.nights([date])
      const open = await openNight()
      if (closing && open) {
        if (existing) throw new DayError('Já há uma noite registrada nessa data.')
        return repo.update(open.id, times)
      }
      if (existing) return repo.update(existing.id, times)
      if (open && Date.parse(open.sleptAt) < Date.parse(times.wokeAt)) return repo.update(open.id, times)
      await repo.insert(times)
    },

    /** Corrige o horário de quem ainda está dormindo. */
    async saveOpen(slept: string): Promise<void> {
      const open = await openNight()
      if (!open) throw new DayError('Não há "Fui dormir" em aberto.')
      if (!slept) throw new DayError('Preencha o horário.')
      const sleptAt = latestAt(slept, now())
      if (isExpired({ ...open, sleptAt }, now())) throw new DayError('Uma noite dura de 1 minuto a 18 horas.')
      await repo.update(open.id, { sleptAt })
    },

    saveTargets: (targets: Targets): Promise<void> => repo.saveTargets(targets),

    watch: (onChange: () => void) => repo.watch(onChange),
  }
}
