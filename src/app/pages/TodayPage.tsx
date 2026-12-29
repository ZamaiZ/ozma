import { Link } from 'react-router-dom'
import { useProfile } from '../../features/auth/presentation/useProfile'
import { greeting } from '../../shared/lib/greeting'
import { Reveal } from '../../shared/motion/Reveal'
import { RingsMark } from '../../shared/ui/RingsMark'

export default function TodayPage() {
  const { state } = useProfile()
  const name = state.status === 'ready' ? state.profile.name : ''
  const now = new Date()
  const date = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  return (
    <>
      <Reveal as="header" className="page-head">
        <p className="muted">{date}</p>
        <h1>{name ? `${greeting(now.getHours())}, ${name}` : greeting(now.getHours())}</h1>
      </Reveal>
      <Reveal className="card empty">
        <RingsMark size={72} />
        <p>Ainda não há nada para hoje.</p>
        <Link className="btn btn-primary" to="/conta">
          Completar perfil
        </Link>
      </Reveal>
    </>
  )
}
