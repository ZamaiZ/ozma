import { Component, type ReactNode } from 'react'

/** Tela que não baixou (sem rede, ou app publicado de novo): avisa em vez de ficar em branco. */
export class LoadBoundary extends Component<{ children?: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="loading" role="alert">
        <p>Não foi possível carregar esta tela.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Recarregar
        </button>
      </div>
    )
  }
}
