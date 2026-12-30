/** O Catálogo é só do admin. */
import { Navigate } from 'react-router-dom'
import { useAdminState } from '../../features/auth/presentation/useAdmin'
import { CatalogPage } from '../../features/catalog/presentation/CatalogPage'
import { catalog } from '../catalog'

export default function CatalogRoute() {
  const { admin, failed, retry } = useAdminState()
  if (admin === false) return <Navigate to="/" replace />
  if (admin) return <CatalogPage service={catalog} />
  if (!failed)
    return (
      <p className="loading" role="status">
        Carregando…
      </p>
    )
  return (
    <section className="card empty" role="alert">
      <p>Não foi possível confirmar o seu acesso.</p>
      <button type="button" className="btn btn-ghost" onClick={retry}>
        Tentar de novo
      </button>
    </section>
  )
}
