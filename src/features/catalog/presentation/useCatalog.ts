import { useCallback, useEffect, useRef, useState } from 'react'
import type { CatalogService } from '../application/catalogService'
import type { Exercise } from '../domain/exercise'

type State = { status: 'loading' | 'error' | 'ready'; list: Exercise[] }

export function useCatalog(service: CatalogService) {
  const [state, setState] = useState<State>({ status: 'loading', list: [] })
  // só a leitura mais nova vale
  const latest = useRef(0)

  const reload = useCallback(() => {
    const turn = ++latest.current
    setState((now) => (now.status === 'error' ? { status: 'loading', list: [] } : now))
    service.list().then(
      (list) => turn === latest.current && setState({ status: 'ready', list }),
      // com a lista na tela, uma falha ao atualizar não a apaga
      () => turn === latest.current && setState((now) => (now.status === 'ready' ? now : { status: 'error', list: [] })),
    )
  }, [service])

  useEffect(() => {
    reload()
    return service.watch(reload)
  }, [service, reload])

  return { ...state, reload }
}

/** Endereços temporários das miniaturas que estão na tela. */
export function useThumbUrls(service: CatalogService, paths: string[]) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const asked = useRef(new Set<string>())
  const key = paths.join()

  useEffect(() => {
    const missing = paths.filter((path) => !asked.current.has(path))
    if (!missing.length) return
    missing.forEach((path) => asked.current.add(path))
    service.urls(missing).then(
      (found) => setUrls((now) => ({ ...now, ...found })),
      // sem o endereço fica o desenho dos músculos; a próxima visita tenta de novo
      () => missing.forEach((path) => asked.current.delete(path)),
    )
  }, [service, key])

  return urls
}
