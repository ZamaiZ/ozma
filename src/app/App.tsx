import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Guard } from '../features/auth/presentation/Guard'
import LoginPage from '../features/auth/presentation/LoginPage'
import { LoadBoundary } from './LoadBoundary'
import TodayPage from './pages/TodayPage'
import { AppShell } from './shell/AppShell'

const AccountPage = lazy(() => import('../features/auth/presentation/AccountPage'))
const RegisterPage = lazy(() => import('../features/auth/presentation/RegisterPage'))
const NewPasswordPage = lazy(() => import('../features/auth/presentation/NewPasswordPage'))
const RoutinePage = lazy(() => import('../features/day/presentation/routine/RoutinePage'))
const MealsPage = lazy(() => import('../features/nutrition/presentation/MealsPage'))
const KitchenPage = lazy(() => import('../features/nutrition/presentation/KitchenPage'))
const MusclesRoute = lazy(() => import('./pages/MusclesRoute'))
const CatalogRoute = lazy(() => import('./pages/CatalogRoute'))

const loading = (
  <p className="loading" role="status">
    Carregando…
  </p>
)

export default function App() {
  return (
    <LoadBoundary>
      <Suspense fallback={loading}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/nova-senha" element={<NewPasswordPage />} />
          <Route
            element={
              <Guard>
                <AppShell />
              </Guard>
            }
          >
            <Route path="/" element={<TodayPage />} />
            <Route path="/rotina" element={<RoutinePage />} />
            <Route path="/refeicoes" element={<MealsPage />} />
            <Route path="/refeicoes/cozinha" element={<KitchenPage />} />
            <Route path="/treino" element={<Navigate to="/treino/musculos" replace />} />
            <Route path="/treino/musculos" element={<MusclesRoute />} />
            <Route path="/admin/catalogo" element={<CatalogRoute />} />
            <Route path="/conta" element={<AccountPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </LoadBoundary>
  )
}
