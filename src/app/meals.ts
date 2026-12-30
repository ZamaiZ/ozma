/** As refeições escolhidas: só por `import()`, para o cardápio ficar fora do pacote inicial. */
import { createMealService } from '../features/nutrition/application/mealService'
import { BASE_MENU } from '../features/nutrition/domain/baseMenu'
import { supabaseMealRepository } from '../features/nutrition/infrastructure/supabaseMealRepository'
import { supabase } from '../shared/infra/supabase'

export const mealLogs = supabaseMealRepository(supabase)
export const meals = createMealService(mealLogs, BASE_MENU, () => new Date())
