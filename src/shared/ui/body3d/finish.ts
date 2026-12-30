/** A cor escolhida para a figura, guardada no aparelho. */
import { useState } from 'react'
import type { Finish } from '../../lib/body/types'

const KEY = 'ozma-figura'

function read(): Finish {
  try {
    return localStorage.getItem(KEY) === 'neutra' ? 'neutra' : 'natural'
  } catch {
    return 'natural'
  }
}

export function useFinish(): [Finish, (finish: Finish) => void] {
  const [finish, setFinish] = useState(read)
  const choose = (next: Finish) => {
    setFinish(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* sem persistência: vale só nesta visita */
    }
  }
  return [finish, choose]
}
