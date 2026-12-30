import { useCallback, useEffect, useRef, useState } from 'react'
import { dayGoal, waterTotal, type WaterDay } from '../../day/domain/water'
import { useMealContext } from './context'

/** A água do dia para o anel. Sem ela, o anel fica sem valor e o resto da tela segue. */
export function useMealWater(day: string | null, isToday: boolean): { ml: number; goalMl: number } | null {
  const { water } = useMealContext()
  const [data, setData] = useState<WaterDay | null>(null)
  const wanted = useRef(day)
  wanted.current = day
  const asked = useRef(0)

  const load = useCallback(async () => {
    const date = wanted.current
    if (!date) return
    const request = ++asked.current
    try {
      const next = await water.read(date)
      if (request === asked.current) setData(next)
    } catch {
      // fica o último valor conhecido
    }
  }, [water])

  useEffect(() => water.watch(() => void load()), [water, load])
  useEffect(() => void load(), [day, load])

  return data && data.day === day ? { ml: waterTotal(data.logs), goalMl: dayGoal(data, isToday) } : null
}
