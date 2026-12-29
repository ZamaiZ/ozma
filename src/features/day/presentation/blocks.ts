import type { IconType } from 'react-icons'
import { FaCloudSun, FaMoon, FaSun } from 'react-icons/fa6'
import type { Block } from '../domain/item'

export const BLOCKS: { value: Block; label: string; Icon: IconType }[] = [
  { value: 'morning', label: 'Manhã', Icon: FaSun },
  { value: 'afternoon', label: 'Tarde', Icon: FaCloudSun },
  { value: 'night', label: 'Noite', Icon: FaMoon },
]

export const blockOf = (value: Block) => BLOCKS.find((b) => b.value === value)!
