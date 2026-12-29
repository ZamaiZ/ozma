/** Geometria e cores da marca. Fonte única do app e do gerador (`tools/build-icons.ts`). */

/** Símbolo: anel aberto com um Z, num quadrado de lado `box`. */
export const MARK = {
  box: 64,
  stroke: 7,
  ring: { r: 25, dash: '127 30', turn: -45 },
  z: { d: 'M17 24.5 H47 L17 39.5 H47', turn: -35 },
} as const

/** O mesmo símbolo para até 32 px: traço mais fino e Z menor, para não borrar na aba. */
export const MARK_SMALL = { ...MARK, stroke: 5.5, z: { d: 'M20 24 H44 L20 40 H44', turn: -35 } } as const

/** Nome "ozma" desenhado em curvas, sem depender de fonte. */
export const WORD = {
  width: 202,
  height: 54,
  stroke: 11,
  circles: [
    { cx: 24, cy: 27, r: 17 },
    { cx: 177, cy: 27, r: 17 },
  ],
  paths: ['M51 10 H82 L51 44 H83', 'M96 44 V10 M96 23 C96 5 122 5 122 23 V44 M122 23 C122 5 148 5 148 23 V44', 'M194 10 V44'],
} as const

/** Cores de cada variante: [símbolo, nome]. */
export const VARIANTS = {
  light: ['#1d7357', '#112820'],
  dark: ['#95e0bd', '#e4f4ec'],
  inverse: ['#08100e', '#08100e'],
  green: ['#eaf4ee', '#eaf4ee'],
  'mono-black': ['#000000', '#000000'],
  'mono-white': ['#ffffff', '#ffffff'],
} as const

/** Fundos dos ícones de app. `verde` é o principal. */
export const SKINS = {
  verde: { bg: '#1d7357', fg: '#eaf4ee' },
  clara: { bg: '#eaf4ee', fg: '#1d7357' },
  noite: { bg: '#08100e', fg: '#95e0bd' },
} as const
