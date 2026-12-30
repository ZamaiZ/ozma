import type { Choice, Fruit, FruitId, Menu, Option, Part, Slot } from './menu'

const option = (id: string, name: string, items: string[], [kcal, protein, carb, fat]: number[], photo: string, fruit?: FruitId): Option => ({ id, name, items, kcal, protein, carb, fat, photo, ...(fruit && { fruit }) })
const part = (id: string, name: string, portion: string, [kcal, protein, carb, fat]: number[], photo: string): Part => ({ id, name, portion, kcal, protein, carb, fat, photo })
const fruit = (id: FruitId, name: string, portion: string, photo: string = id): Fruit => ({ id, name, portion, photo })

const has = (id: string): Choice => ({ kind: 'option', option: id })
const dish = (protein: string, carb: string): Choice => ({ kind: 'plate', protein, carb })
const day = (breakfast: string, lunch: Choice, snack: string, dinner: Choice): Record<Slot, Choice> => ({ breakfast: has(breakfast), lunch, snack: has(snack), dinner })

/** O "Cardápio de base": o que cada conta recebe na primeira visita. */
export const BASE_MENU: Menu = {
  version: 1,
  goals: { kcal: 1800, protein: 145 },
  times: { breakfast: '07:45', lunch: '12:00', snack: '16:00', dinner: '19:30' },
  breakfast: [
    option('ovos', 'Ovos no pão', ['3 ovos', '1 pão francês'], [447, 25, 51, 16], 'pao-com-ovo', 'banana'),
    option('pote', 'Pote', ['200 g de iogurte proteico', '30 g de aveia', '10 g de linhaça'], [366, 27, 55, 6], 'pote', 'banana'),
    option('panqueca', 'Panqueca', ['2 ovos', '30 g de aveia', '100 g de iogurte por cima'], [403, 29, 46, 12], 'panqueca', 'banana'),
    option('tapioca', 'Tapioca', ['50 g de goma', '2 ovos', '50 g de frango'], [426, 30, 51, 11], 'tapioca-frango-ovo', 'banana'),
    option('cuscuz', 'Cuscuz', ['120 g de cuscuz pronto', '2 ovos', '50 g de frango'], [444, 33, 52, 12], 'cuscuz-ovo-frango', 'mamao'),
  ],
  snack: [
    option('sanduiche', 'Sanduíche', ['1 pão francês', '90 g de frango desfiado', '20 g de requeijão'], [348, 34, 30, 9], 'pao-com-frango'),
    option('pate', 'Patê de atum', ['100 g de atum escorrido', '20 g de requeijão', '1 pão francês'], [317, 32, 30, 7], 'pao-com-atum'),
    option('carne', 'Tapioca de carne', ['50 g de goma', '90 g de músculo desfiado'], [295, 28, 30, 6], 'tapioca-carne'),
    option('iogurte', 'Iogurte com fruta', ['250 g de iogurte proteico', '10 g de linhaça'], [281, 28, 38, 4], 'iogurte-com-linhaca', 'mamao'),
  ],
  proteins: [
    part('frango', 'Frango', '110 g', [179, 35, 0, 3.5], 'frango-desfiado'),
    part('patinho', 'Patinho', '100 g', [219, 36, 0, 7.5], 'carne-moida'),
    part('musculo', 'Músculo', '110 g', [213, 34, 0, 7.5], 'carne-desfiada'),
    part('lombo', 'Lombo', '100 g', [210, 36, 0, 6.5], 'lombo'),
    part('atum', 'Atum', '130 g', [151, 34, 0, 1.5], 'atum'),
    part('ovos', 'Ovos + frango', '2 ovos + 60 g', [244, 32, 1, 11], 'ovo-frito'),
  ],
  carbs: [
    part('arroz', 'Arroz', '100 g', [128, 2.5, 28, 0], 'arroz'),
    part('batata', 'Batata', '250 g', [130, 3, 30, 0], 'batata'),
    part('macarrao', 'Macarrão', '90 g', [135, 4.5, 27, 1], 'macarrao'),
    part('cuscuz', 'Cuscuz', '120 g', [135, 2.5, 30, 1], 'cuscuz'),
  ],
  fixed: {
    kcal: 215,
    protein: 7,
    carb: 24,
    fat: 10.5,
    items: [
      { name: 'Salada', portion: '200 g ou mais', photo: 'salada' },
      { name: 'Feijão', portion: '100 g', photo: 'feijao' },
      { name: 'Azeite', portion: '10 g', photo: 'azeite' },
    ],
  },
  fruits: [
    fruit('banana', 'Banana', '1 unidade'),
    fruit('mamao', 'Mamão', '180 g'),
    fruit('manga', 'Manga', '120 g'),
    fruit('abacaxi', 'Abacaxi', '170 g'),
    fruit('uva', 'Uva', '130 g'),
    fruit('pessego', 'Pêssego', '2 unidades'),
    fruit('ameixa', 'Ameixa', '3 unidades'),
    fruit('lichia', 'Lichia', '8 a 10'),
    fruit('coco', 'Água de coco', '300 ml', 'coco-verde'),
  ],
  quick: option('rapida', 'Sem ânimo para cozinhar', ['1 pão francês', '100 g de frango desfiado', '170 g de iogurte proteico'], [490, 53, 59, 5], 'pao-com-frango', 'banana'),
  week: [
    day('pote', dish('patinho', 'arroz'), 'sanduiche', dish('frango', 'cuscuz')),
    day('ovos', dish('frango', 'arroz'), 'carne', dish('musculo', 'batata')),
    day('pote', dish('patinho', 'macarrao'), 'sanduiche', dish('frango', 'arroz')),
    day('cuscuz', dish('musculo', 'arroz'), 'iogurte', dish('frango', 'batata')),
    day('panqueca', dish('frango', 'arroz'), 'pate', dish('patinho', 'batata')),
    day('tapioca', dish('patinho', 'arroz'), 'iogurte', dish('frango', 'macarrao')),
    day('ovos', dish('musculo', 'batata'), 'iogurte', dish('atum', 'macarrao')),
  ],
}
