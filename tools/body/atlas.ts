/** O que no atlas é cada músculo do app, o que fica de fora e o que sai na camada profunda. */
import { MUSCLE_IDS, type MuscleId } from '../../src/shared/lib/muscles.ts'
import type { Mesh } from './load.ts'

const PATTERNS: Record<MuscleId, RegExp> = {
  latissimo: /Latissimus_dorsi/,
  redondo_maior: /Teres_major/,
  // neste atlas o nome segue a direção a partir da escápula: "Ascending" é a parte de cima
  trapezio_sup: /Ascending_part_of_trapezius/,
  trapezio_med: /Transverse_part_of_trapezius/,
  trapezio_inf: /Descending_part_of_trapezius/,
  romboide_maior: /Rhomboid_major/,
  romboide_menor: /Rhomboid_minor/,
  eretores: /Iliocostalis_(lumborum|thoracis)|Longissimus_thoracis|Spinalis_thoracis/,
  delt_ant: /Clavicular_part_of_deltoid/,
  delt_lat: /Acromial_part_of_deltoid/,
  delt_post: /Scapular_spinal_part_of_deltoid/,
  manguito: /Supraspinatus|Infraspinatus|Teres_minor|Subscapularis/,
  peito_clav: /Clavicular_head_of_pectoralis/,
  peito_esternal: /Sternocostal_head_of_pectoralis/,
  peito_costal: /Abdominal_part_of_pectoralis/,
  peitoral_menor: /Pectoralis_minor/,
  serratil: /Serratus_anterior/,
  biceps_longa: /Long_head_of_biceps_brachii/,
  biceps_curta: /Short_head_of_biceps_brachii/,
  braquial: /Brachialis_muscle/,
  triceps_longa: /Long_head_of_triceps/,
  triceps_lateral: /Lateral_head_of_triceps/,
  triceps_medial: /Medial_head_of_triceps/,
  anconeo: /Anconeus/,
  braquiorradial: /Brachioradialis/,
  flexores_punho: /Flexor_carpi|head_of_flexor_carpi|Palmaris_longus|flexor_digitorum_superficialis|Flexor_digitorum_profundus|Flexor_pollicis_longus/,
  extensores_punho: /Extensor_carpi|head_of_extensor_carpi|Extensor_digitorum(?!_(longus|brevis))|Extensor_digiti_minimi|Extensor_indicis|Extensor_pollicis|Abductor_pollicis_longus/,
  pronadores_supinadores: /pronator|Pronator|Supinator/,
  reto_abdominal: /Rectus_abdominis|Pyramidalis/,
  obliquos: /abdominal_oblique/,
  transverso: /Transversus_abdominis/,
  quadriceps: /Rectus_femoris|Vastus/,
  posteriores: /biceps_femoris|Semitendinosus|Semimembranosus/,
  gluteo_max: /Gluteus_maximus_muscle/,
  gluteo_med: /Gluteus_medius_muscle/,
  gluteo_min: /Gluteus_minimus_muscle/,
  adutores: /Adductor_(longus|brevis|magnus)|Adductor_minimus|Pectineus|Gracilis/,
  panturrilhas: /gastrocnemius_?|Soleus|Plantaris/,
  tibial_anterior: /Tibialis_anterior_muscle/,
  flexores_quadril: /Iliacus_muscle|Psoas_major|Sartorius|Tensor_fasciae/,
  quadrado_lombar: /Quadratus_lumborum/,
  cervical: /Sternocleidomastoid|Scalenus|Splenius|Semispinalis_c|Longus_colli|Longus_capitis|Longissimus_capitis|Longissimus_colli|Levator_scapulae|Spinalis_c|Iliocostalis_colli/,
}

/** Número do músculo no mapa (posição mais 1), ou 0 quando a malha não é nenhum deles. */
export const idOf = (name: string): number => (/bursa|sheath/i.test(name) ? 0 : MUSCLE_IDS.findIndex((id) => PATTERNS[id].test(name)) + 1)

/** O que nunca aparece: bolsas, cápsulas, fáscias que cobrem os músculos, cortes do atlas. */
export function hidden({ name, materials }: Mesh): boolean {
  if (/Cross_Section|bursa|sheath|Platysma|intermuscular_septum|Palmar_aponeurosis|Plantar_aponeurosis/i.test(name)) return true
  if (/fascia/i.test(name) && !/Tensor_fasciae|Posterior_layer_of_thoracolumbar/.test(name)) return true
  return materials.every((m) => /Bursa|Articular capsule|Cartilage/.test(m))
}

/** No atlas do esqueleto há, junto dos ossos, as áreas de inserção dos músculos e os rótulos: só o osso entra. */
export const isBone = ({ name, materials }: Mesh): boolean =>
  !/Cross_Section|bursa/i.test(name) && materials.every((m) => /^(Bone|Cartilage|Teeth|Dentine|Suture)/.test(m)) && materials.some((m) => /^(Bone|Cartilage|Teeth)/.test(m))

const SUPERFICIAL = /trapezius|Latissimus|pectoralis_major|deltoid_muscle|Sternocleidomastoid|biceps_brachii|Gluteus_maximus_muscle|Gluteus_medius_muscle|Tensor_fasciae|thoracolumbar|Serratus_posterior|Rectus_abdominis|Pyramidalis|abdominal_oblique|Linea_alba/

/** Camada profunda: tira o que cobre. Do lado esquerdo tira mais, como nos atlas. */
export function removedInDeep(name: string): boolean {
  if (SUPERFICIAL.test(name)) return true
  return name.endsWith('l') && /Transversus_abdominis|Iliocostalis|Longissimus_thoracis|Spinalis_thoracis/.test(name)
}
