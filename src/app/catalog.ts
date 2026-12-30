/** O catálogo de exercícios: só por rotas sob demanda, para ficar fora do pacote inicial. */
import { createCatalogService } from '../features/catalog/application/catalogService'
import { supabaseCatalogRepository } from '../features/catalog/infrastructure/supabaseCatalogRepository'
import { supabase, SUPABASE_URL } from '../shared/infra/supabase'

export const catalog = createCatalogService(supabaseCatalogRepository(supabase, SUPABASE_URL), () => crypto.randomUUID())
