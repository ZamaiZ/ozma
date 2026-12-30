import { describe, expect, it } from 'vitest'
import { BASE_MENU } from '../../src/features/nutrition/domain/baseMenu'
import { SHOPPING, PREP, STEPS, TIPS } from '../../src/features/nutrition/domain/kitchen'
import { checkOffMenu, chosen, dayMeals, dishOf, focusMeal, offLog, suggestion, totals, unmarked, type MealLog } from '../../src/features/nutrition/domain/meals'
import { SLOTS, type Choice } from '../../src/features/nutrition/domain/menu'
import { addDays } from '../../src/shared/lib/day'

const SUNDAY = '2026-12-27'
const NOW = '2026-12-29T15:00:00.000Z'
/** A tabela "Semana pronta" do PDF, de domingo a sábado. */
const PDF = [[1805, 151], [1822, 142], [1804, 153], [1804, 150], [1805, 151], [1797, 150], [1786, 143]]

const plate: Choice = { kind: 'plate', protein: 'patinho', carb: 'macarrao' }
const eaten = (logs: MealLog[] = [], day = SUNDAY) => dayMeals(BASE_MENU, day, logs)

describe('cardápio de base', () => {
  it('a semana pronta bate com o PDF', () => {
    PDF.forEach(([kcal, protein], i) => {
      const meals = dayMeals(BASE_MENU, addDays(SUNDAY, i), []).map((m) => ({ ...m, eaten: true }))
      expect(Math.abs(totals(meals).kcal - kcal)).toBeLessThanOrEqual(5)
      expect(Math.abs(totals(meals).protein - protein)).toBeLessThanOrEqual(2)
    })
  })

  it('tem 5 cafés, 4 lanches, 6 proteínas, 4 carboidratos, 9 frutas e 7 dias completos', () => {
    const { breakfast, snack, proteins, carbs, fruits, week } = BASE_MENU
    expect([breakfast.length, snack.length, proteins.length, carbs.length, fruits.length, week.length]).toEqual([5, 4, 6, 4, 9, 7])
    for (const day of week) for (const slot of SLOTS) expect(dishOf(BASE_MENU, day[slot])).not.toBeNull()
  })

  it('o prato soma proteína, carboidrato e fixos', () => {
    expect(dishOf(BASE_MENU, plate)).toMatchObject({ name: 'Patinho + macarrão', kcal: 569, protein: 47.5, estimated: true, photo: null, fruit: null, plate: ['salada', 'carne-moida', 'macarrao', 'feijao'] })
  })

  it('trocar a fruta não muda os números', () => {
    const usual = dishOf(BASE_MENU, { kind: 'option', option: 'cuscuz' })!
    const swapped = dishOf(BASE_MENU, { kind: 'option', option: 'cuscuz', fruit: 'manga' })!
    expect(usual.fruit?.id).toBe('mamao')
    expect(swapped.fruit?.id).toBe('manga')
    expect([swapped.kcal, swapped.protein, swapped.carb, swapped.fat]).toEqual([444, 33, 52, 12])
    // onde a opção não pede fruta, escolher uma não põe fruta no prato
    expect(dishOf(BASE_MENU, { kind: 'option', option: 'sanduiche', fruit: 'uva' })!.fruit).toBeNull()
  })

  it('a refeição rápida é estimada', () => {
    expect(dishOf(BASE_MENU, { kind: 'quick' })).toMatchObject({ name: 'Sem ânimo para cozinhar', kcal: 490, protein: 53, estimated: true })
  })

  it('a sugestão é a da semana pronta daquele dia', () => {
    expect(suggestion(BASE_MENU, SUNDAY, 'breakfast')).toEqual({ kind: 'option', option: 'pote' })
    expect(suggestion(BASE_MENU, '2026-12-28', 'dinner')).toEqual({ kind: 'plate', protein: 'musculo', carb: 'batata' })
  })
})

describe('o dia', () => {
  it('sem registro, as quatro refeições são as sugeridas, em ordem e com horário', () => {
    const meals = eaten()
    expect(meals.map((m) => [m.slot, m.time, m.eaten, m.source])).toEqual([
      ['breakfast', '07:45', false, 'menu'],
      ['lunch', '12:00', false, 'menu'],
      ['snack', '16:00', false, 'menu'],
      ['dinner', '19:30', false, 'menu'],
    ])
    expect(totals(meals)).toEqual({ kcal: 0, protein: 0 })
  })

  it('a próxima é a primeira não marcada', () => {
    const mark = (slot: 'breakfast' | 'lunch' | 'snack' | 'dinner') => chosen(BASE_MENU, slot, suggestion(BASE_MENU, SUNDAY, slot), NOW)
    expect(focusMeal(eaten([mark('breakfast')]), null)?.slot).toBe('lunch')
    expect(focusMeal(eaten([mark('lunch'), mark('dinner')]), null)?.slot).toBe('breakfast')
    expect(focusMeal(eaten(SLOTS.map(mark)), null)).toBeNull()
  })

  it('a linha tocada vai para o destaque, mesmo já marcada', () => {
    const dinner = chosen(BASE_MENU, 'dinner', plate, NOW)
    expect(focusMeal(eaten([dinner]), 'dinner')).toMatchObject({ slot: 'dinner', eaten: true, name: 'Patinho + macarrão' })
  })

  it('o registro copia os valores: o cardápio mudar depois não muda o passado', () => {
    const log = chosen(BASE_MENU, 'lunch', plate, NOW)
    expect(log).toMatchObject({ source: 'menu', name: 'Patinho + macarrão', kcal: 569, protein: 47.5, eatenAt: NOW })
    const changed = { ...BASE_MENU, proteins: BASE_MENU.proteins.map((p) => ({ ...p, kcal: 999 })) }
    expect(dayMeals(changed, SUNDAY, [log])[1]).toMatchObject({ kcal: 569, eaten: true })
  })

  it('id que não existe mais mostra o nome copiado, se foi comida', () => {
    const gone: Choice = { kind: 'option', option: 'sumiu' }
    const log: MealLog = { slot: 'breakfast', source: 'menu', choice: gone, name: 'Mingau', kcal: 300, protein: 20, carb: 40, fat: 5, eatenAt: NOW }
    expect(dishOf(BASE_MENU, gone)).toBeNull()
    expect(eaten([log])[0]).toMatchObject({ name: 'Mingau', kcal: 300, photo: null, eaten: true })
  })

  it('id que não existe mais, só trocado, cai na sugestão', () => {
    const log: MealLog = { slot: 'breakfast', source: 'menu', choice: { kind: 'plate', protein: 'x', carb: 'y' }, name: 'X', kcal: 1, protein: 1, carb: 1, fat: 1, eatenAt: null }
    expect(eaten([log])[0]).toMatchObject({ name: 'Pote', kcal: 366, eaten: false, choice: { kind: 'option', option: 'pote' } })
  })

  it('escolher a rápida grava a origem', () => {
    expect(chosen(BASE_MENU, 'snack', { kind: 'quick' }, null)).toMatchObject({ source: 'quick', eatenAt: null })
  })

  it('desmarcar mantém a escolha; "comi fora" some', () => {
    const log = chosen(BASE_MENU, 'lunch', plate, NOW)
    expect(unmarked(log)).toEqual({ ...log, eatenAt: null })
    expect(unmarked(offLog('lunch', { name: 'Pizza', kcal: null, protein: null }, NOW))).toBeNull()
  })

  it('"comi fora" soma só o que foi informado', () => {
    const log = offLog('lunch', { name: '  Pizza  ', kcal: null, protein: 30 }, NOW)
    expect(log).toEqual({ slot: 'lunch', source: 'off', choice: null, name: 'Pizza', kcal: null, protein: 30, carb: null, fat: null, eatenAt: NOW })
    const meals = eaten([log])
    expect(meals[1]).toMatchObject({ name: 'Pizza', photo: null, plate: null, fruit: null, source: 'off' })
    expect(totals(meals)).toEqual({ kcal: 0, protein: 30 })
  })

  it('"comi fora" arredonda para o que o banco guarda', () => {
    expect(offLog('lunch', { name: 'Pizza', kcal: 450.6, protein: 32.56 }, NOW)).toMatchObject({ kcal: 451, protein: 32.6 })
  })

  it('"comi fora" recusa nome vazio ou longo e valores fora do limite', () => {
    const ok = { name: 'Pizza', kcal: null, protein: null }
    expect(checkOffMenu(ok)).toBeNull()
    expect(checkOffMenu({ ...ok, kcal: 5000, protein: 500 })).toBeNull()
    expect(checkOffMenu({ ...ok, protein: 32.5 })).toBeNull()
    expect(checkOffMenu({ ...ok, name: '  ' })).toBe('Diga o que foi.')
    expect(checkOffMenu({ ...ok, name: 'x'.repeat(61) })).toBe('Use até 60 caracteres.')
    for (const kcal of [5001, -1, NaN]) expect(checkOffMenu({ ...ok, kcal })).toBe('A energia vai de 0 a 5.000 kcal.')
    for (const protein of [501, -1, NaN]) expect(checkOffMenu({ ...ok, protein })).toBe('A proteína vai de 0 a 500 g.')
  })
})

it('a cozinha traz o preparo, as compras e o aviso do PDF', () => {
  expect(PREP.map((d) => d.items.map((i) => i.amount))).toEqual([
    ['500 g', '700 g', '150 g', '250 g'],
    ['200 g', '700 g', '450 g', '350 g'],
  ])
  expect(STEPS).toHaveLength(4)
  expect(SHOPPING.map((g) => g.items.length)).toEqual([5, 5, 5, 5])
  expect(TIPS.map((t) => t.text).join(' ')).toContain('SAMU 192')
})
