import type { IconType } from 'react-icons'
import { FaCalendarDays, FaCirclePause, FaDumbbell, FaHouse, FaListUl, FaMountainSun, FaSliders, FaUser, FaUtensils } from 'react-icons/fa6'

/** Última entrega publicada: aba ou item de menu de entrega futura não aparece. */
export const DELIVERY = 1

export type NavItem = { to: string; label: string; icon: IconType; since: number }

export const TABS: NavItem[] = [
  { to: '/', label: 'Hoje', icon: FaHouse, since: 1 },
  { to: '/treino', label: 'Treino', icon: FaDumbbell, since: 3 },
  { to: '/refeicoes', label: 'Refeições', icon: FaUtensils, since: 2 },
  { to: '/jornada', label: 'Jornada', icon: FaMountainSun, since: 2 },
]

export const MENU: NavItem[] = [
  { to: '/conta', label: 'Conta', icon: FaUser, since: 1 },
  { to: '/ajustes', label: 'Ajustes', icon: FaSliders, since: 2 },
  { to: '/planos', label: 'Planos', icon: FaCalendarDays, since: 3 },
  { to: '/admin/catalogo', label: 'Catálogo', icon: FaListUl, since: 3 },
  { to: '/pausa', label: 'Pausa', icon: FaCirclePause, since: 4 },
]

export const availableAt = (items: NavItem[], delivery: number) => items.filter((item) => item.since <= delivery)

/** Ordem do grupo "Gestão" na barra lateral; o menu do celular segue a ordem de `MENU`. */
const MANAGE = ['/planos', '/pausa', '/admin/catalogo', '/ajustes']

/** A barra lateral em grupos. "Conta" fica no perfil; grupo sem tela entregue some. */
export function sidebarGroups(delivery: number): { label: string; items: NavItem[] }[] {
  const manage = availableAt(MENU, delivery).filter((item) => MANAGE.includes(item.to))
  return [
    { label: 'Dia', items: availableAt(TABS, delivery) },
    { label: 'Gestão', items: manage.sort((a, b) => MANAGE.indexOf(a.to) - MANAGE.indexOf(b.to)) },
  ].filter((group) => group.items.length > 0)
}

export function initials(email: string): string {
  const parts = (email.split('@')[0] ?? '').split(/[._\-+\s]+/).filter(Boolean)
  if (parts.length === 0) return 'EU'
  return (parts[0][0] + (parts[1]?.[0] ?? parts[0][1] ?? '')).toUpperCase()
}
