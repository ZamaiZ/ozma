/** Grava a migration da biblioteca a partir de `tools/library/exercises.ts`. */
import { writeFileSync } from 'node:fs'
import { LIBRARY } from './library/exercises.ts'
import { librarySql } from './library/sql.ts'

writeFileSync(new URL('../supabase/migrations/0007_biblioteca.sql', import.meta.url), librarySql(LIBRARY))
console.log(`${LIBRARY.length} exercícios em supabase/migrations/0007_biblioteca.sql`)
