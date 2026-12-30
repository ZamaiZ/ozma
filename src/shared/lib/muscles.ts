/**
 * Os músculos do app. A lista é fixa: a figura é gerada a partir dela, e a posição
 * de cada um (mais 1) é o número dele no mapa da imagem. Mudar a ordem pede gerar as imagens de novo.
 */
export const MUSCLE_IDS = [
  'latissimo', 'redondo_maior', 'trapezio_sup', 'trapezio_med', 'trapezio_inf', 'romboide_maior', 'romboide_menor', 'eretores',
  'delt_ant', 'delt_lat', 'delt_post', 'manguito',
  'peito_clav', 'peito_esternal', 'peito_costal', 'peitoral_menor', 'serratil',
  'biceps_longa', 'biceps_curta', 'braquial',
  'triceps_longa', 'triceps_lateral', 'triceps_medial', 'anconeo',
  'braquiorradial', 'flexores_punho', 'extensores_punho', 'pronadores_supinadores',
  'reto_abdominal', 'obliquos', 'transverso',
  'quadriceps', 'posteriores', 'gluteo_max', 'gluteo_med', 'gluteo_min', 'adutores', 'panturrilhas', 'tibial_anterior', 'flexores_quadril',
  'quadrado_lombar', 'cervical',
] as const

export type MuscleId = (typeof MUSCLE_IDS)[number]

export const GROUPS = [
  { id: 'peito', name: 'Peito' },
  { id: 'costas', name: 'Costas' },
  { id: 'ombros', name: 'Ombros' },
  { id: 'biceps', name: 'Bíceps' },
  { id: 'triceps', name: 'Tríceps' },
  { id: 'antebraco', name: 'Antebraço' },
  { id: 'core', name: 'Core' },
  { id: 'pernas', name: 'Pernas' },
  { id: 'pescoco', name: 'Pescoço' },
] as const

export type GroupId = (typeof GROUPS)[number]['id']

export type Muscle = { id: MuscleId; name: string; group: GroupId }

export type Role = 'principal' | 'auxiliar'
export type MuscleLink = { muscle: MuscleId; role: Role }

const INFO: Record<MuscleId, [GroupId, string]> = {
  latissimo: ['costas', 'Latíssimo do dorso'],
  redondo_maior: ['costas', 'Redondo maior'],
  trapezio_sup: ['costas', 'Trapézio superior'],
  trapezio_med: ['costas', 'Trapézio médio'],
  trapezio_inf: ['costas', 'Trapézio inferior'],
  romboide_maior: ['costas', 'Romboide maior'],
  romboide_menor: ['costas', 'Romboide menor'],
  eretores: ['costas', 'Eretores da espinha'],
  delt_ant: ['ombros', 'Deltoide anterior'],
  delt_lat: ['ombros', 'Deltoide lateral'],
  delt_post: ['ombros', 'Deltoide posterior'],
  manguito: ['ombros', 'Manguito rotador'],
  peito_clav: ['peito', 'Peitoral clavicular'],
  peito_esternal: ['peito', 'Peitoral esternal'],
  peito_costal: ['peito', 'Peitoral abdominal'],
  peitoral_menor: ['peito', 'Peitoral menor'],
  serratil: ['peito', 'Serrátil anterior'],
  biceps_longa: ['biceps', 'Bíceps, cabeça longa'],
  biceps_curta: ['biceps', 'Bíceps, cabeça curta'],
  braquial: ['biceps', 'Braquial'],
  triceps_longa: ['triceps', 'Tríceps, cabeça longa'],
  triceps_lateral: ['triceps', 'Tríceps, cabeça lateral'],
  triceps_medial: ['triceps', 'Tríceps, cabeça medial'],
  anconeo: ['triceps', 'Ancôneo'],
  braquiorradial: ['antebraco', 'Braquiorradial'],
  flexores_punho: ['antebraco', 'Flexores do punho e dedos'],
  extensores_punho: ['antebraco', 'Extensores do punho e dedos'],
  pronadores_supinadores: ['antebraco', 'Pronadores e supinadores'],
  reto_abdominal: ['core', 'Reto abdominal'],
  obliquos: ['core', 'Oblíquos'],
  transverso: ['core', 'Transverso do abdômen'],
  quadriceps: ['pernas', 'Quadríceps'],
  posteriores: ['pernas', 'Posteriores da coxa'],
  gluteo_max: ['pernas', 'Glúteo máximo'],
  gluteo_med: ['pernas', 'Glúteo médio'],
  gluteo_min: ['pernas', 'Glúteo mínimo'],
  adutores: ['pernas', 'Adutores'],
  panturrilhas: ['pernas', 'Panturrilhas'],
  tibial_anterior: ['pernas', 'Tibial anterior'],
  flexores_quadril: ['pernas', 'Flexores do quadril'],
  quadrado_lombar: ['core', 'Quadrado lombar'],
  cervical: ['pescoco', 'Cervical'],
}

/** Na mesma ordem de `MUSCLE_IDS`. */
export const MUSCLES: readonly Muscle[] = MUSCLE_IDS.map((id) => ({ id, group: INFO[id][0], name: INFO[id][1] }))

export const muscle = (id: MuscleId): Muscle => ({ id, group: INFO[id][0], name: INFO[id][1] })

export const musclesOf = (group: GroupId): Muscle[] => MUSCLES.filter((m) => m.group === group)

/** Os principais começam com meta de séries por semana; os demais são acompanhados sem meta. */
const TARGETED: readonly MuscleId[] = [
  'peito_clav', 'peito_esternal', 'latissimo', 'trapezio_med', 'delt_ant', 'delt_lat', 'delt_post', 'biceps_longa', 'biceps_curta',
  'triceps_longa', 'triceps_lateral', 'triceps_medial', 'quadriceps', 'posteriores', 'gluteo_max', 'panturrilhas', 'reto_abdominal',
]

export const defaultTarget = (id: MuscleId): { min: number; max: number } | null => (TARGETED.includes(id) ? { min: 10, max: 20 } : null)
