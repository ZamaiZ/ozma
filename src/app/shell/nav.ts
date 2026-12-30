import type { IconType } from 'react-icons'
import { FaCalendarDays, FaDumbbell, FaHouse, FaListCheck, FaListUl, FaMountainSun, FaSliders, FaUser, FaUtensils } from 'react-icons/fa6'

export type NavItem = { to: string; label: string; icon: IconType }

export const TABS: NavItem[] = [
  { to: '/', label: 'Hoje', icon: FaHouse },
  { to: '/treino', label: 'Treino', icon: FaDumbbell },
  { to: '/refeicoes', label: 'Refeições', icon: FaUtensils },
  { to: '/jornada', label: 'Jornada', icon: FaMountainSun },
]

export const MENU: NavItem[] = [
  { to: '/rotina', label: 'Rotina', icon: FaListCheck },
  { to: '/conta', label: 'Conta', icon: FaUser },
  { to: '/ajustes', label: 'Ajustes', icon: FaSliders },
  { to: '/fichas', label: 'Fichas', icon: FaCalendarDays },
  { to: '/admin/catalogo', label: 'Catálogo', icon: FaListUl },
]

/** Rotas que já têm tela: aba ou item de menu sem tela não aparece. */
export const READY = ['/', '/treino', '/rotina', '/conta', '/refeicoes']

/** O Catálogo só aparece para quem administra. */
export const readyRoutes = (admin: boolean): string[] => (admin ? [...READY, '/admin/catalogo'] : READY)

export const available = (items: NavItem[], ready = READY) => items.filter((item) => ready.includes(item.to))

/** Ordem do grupo "Gestão" na barra lateral; o menu do celular segue a ordem de `MENU`. */
const MANAGE = ['/rotina', '/fichas', '/admin/catalogo', '/ajustes']

/** A barra lateral em grupos. "Conta" fica no perfil; grupo sem tela some. */
export function sidebarGroups(ready = READY): { label: string; items: NavItem[] }[] {
  const manage = available(MENU, ready).filter((item) => MANAGE.includes(item.to))
  return [
    { label: 'Dia', items: available(TABS, ready) },
    { label: 'Gestão', items: manage.sort((a, b) => MANAGE.indexOf(a.to) - MANAGE.indexOf(b.to)) },
  ].filter((group) => group.items.length > 0)
}

export { initials } from '../../shared/lib/initials'
