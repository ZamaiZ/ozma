import { createClient } from '@supabase/supabase-js'

// Só a chave anon vai para o cliente. Os valores reais vêm do .env (VITE_*).
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:57321'

export const supabase = createClient(
  SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'missing-anon-key',
  { auth: { experimental: { passkey: true } } },
)
