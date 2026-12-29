import { LazyMotion, MotionConfig } from 'motion/react'
import { createContext, useContext, useState, type ReactNode } from 'react'

const Ready = createContext(true)

/**
 * O `initial` de um elemento animado. Sem o pacote de animações (ainda chegando, ou não baixou),
 * o elemento já nasce no estado final, em vez de ficar parado fora da tela.
 */
export const useEntrance = <T,>(from: T): T | false => (useContext(Ready) ? from : false)

/** As animações chegam depois da primeira tela: fora do JavaScript inicial. */
const download = () => import('./features').then((m) => m.default)

export function Motion({ children, load = download }: { children: ReactNode; load?: typeof download }) {
  const [ready, setReady] = useState(false)
  const features = () =>
    load().then(
      (bundle) => {
        setReady(true)
        return bundle
      },
      () => new Promise<never>(() => {}), // não baixou: segue sem animações, com tudo visível
    )
  return (
    <Ready.Provider value={ready}>
      <LazyMotion features={features} strict>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </LazyMotion>
    </Ready.Provider>
  )
}
