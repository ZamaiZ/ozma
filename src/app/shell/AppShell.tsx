import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/presentation/context'
import { getTheme } from '../../shared/theme/theme'
import { transitionTheme } from '../../shared/theme/transitionTheme'
import { BrandMark } from '../../shared/ui/BrandMark'
import { Wordmark } from '../../shared/ui/Wordmark'
import { LoadBoundary } from '../LoadBoundary'
import { AvatarMenu } from './AvatarMenu'
import { Dock } from './Dock'
import { Sidebar } from './Sidebar'
import './shell.css'

const KEY = 'ozma-sidebar'

const readCollapsed = () => {
  try {
    return localStorage.getItem(KEY) === 'collapsed'
  } catch {
    return false
  }
}

/** Casca do app: menu flutuante no celular, barra lateral no computador. */
export function AppShell() {
  const { gateway } = useAuth()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [email, setEmail] = useState('')

  useEffect(() => {
    let alive = true
    gateway.session().then((s) => alive && setEmail(s?.email ?? ''), () => {})
    return () => {
      alive = false
    }
  }, [gateway])

  // o modelo da figura é baixado com o app parado, para a tela Músculos abrir na hora
  useEffect(() => {
    const run = () => void import('../../shared/ui/body3d/preload').then((m) => m.preloadFigure(), () => {})
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 8000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(run, 4000)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, collapsed ? 'collapsed' : 'open')
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
  }, [collapsed])

  // Ctrl/Cmd + B recolhe o menu; Ctrl + Alt + T alterna o tema (fora de campos de texto)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key === 'b') {
        e.preventDefault()
        setCollapsed((c) => !c)
        return
      }
      if (e.repeat || !e.ctrlKey || !e.altKey || e.metaKey || e.shiftKey || key !== 't') return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      e.preventDefault()
      transitionTheme(getTheme() === 'dark' ? 'light' : 'dark')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // trocou de tela: volta ao topo (sem roubar o foco na primeira carga)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  // com o escopo local a sessão sai mesmo sem rede; a guarda leva para a entrada
  const signOut = () => void gateway.signOut().catch(() => {})

  return (
    <div className={collapsed ? 'shell is-collapsed' : 'shell'}>
      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} email={email} onSignOut={signOut} />
      <header className="topbar">
        <div className="brand">
          <BrandMark size={30} />
          <Wordmark height={21} />
        </div>
        <AvatarMenu email={email} onSignOut={signOut} />
      </header>
      <main id="conteudo" ref={main} tabIndex={-1} className="main">
        <LoadBoundary key={pathname}>
          <Suspense
            fallback={
              <p className="loading" role="status">
                Carregando…
              </p>
            }
          >
            <Outlet />
          </Suspense>
        </LoadBoundary>
      </main>
      <Dock />
    </div>
  )
}
