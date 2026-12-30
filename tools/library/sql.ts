/** A biblioteca em SQL: insere o que ainda não existe e liga os músculos só dos recém-inseridos. */
import type { LibraryExercise } from './exercises.ts'

const text = (value: string) => `'${value.replaceAll("'", "''")}'`
/** Os identificadores de músculo não têm aspas, vírgulas nem chaves. */
const list = (ids: string[] = []) => `'{${ids.join(',')}}'::text[]`

export function librarySql(library: LibraryExercise[]): string {
  const rows = library.map((e) => `  (${text(e.name)}, ${text(e.measure ?? 'reps')}, ${list(e.primary)}, ${list(e.secondary)})`)
  return `-- Biblioteca de exercícios. Gerado por tools/build-library.ts: não edite à mão.
with biblioteca (name, measure, principais, auxiliares) as (values
${rows.join(',\n')}
), novos as (
  insert into public.exercises (name, measure)
  select name, measure from biblioteca
  on conflict ((public.catalog_name_key(name))) do nothing
  returning id, name
)
insert into public.exercise_muscles (exercise_id, muscle, role)
select n.id, m.muscle, m.role
from novos n
join biblioteca b on b.name = n.name
cross join lateral (
  select unnest(b.principais) as muscle, 'principal' as role
  union all
  select unnest(b.auxiliares), 'auxiliar'
) m;
`
}
