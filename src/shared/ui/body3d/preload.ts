/** Baixa o modelo com o app parado, para a tela Músculos abrir na hora. */
import { source } from './source'

export const shouldPreload = (connection: { saveData?: boolean } | undefined, hasWebgl2: boolean, online: boolean): boolean =>
  hasWebgl2 && online && !connection?.saveData

export function preloadFigure(): void {
  const { connection, onLine } = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (shouldPreload(connection, typeof WebGL2RenderingContext !== 'undefined', onLine)) source.load().catch(() => {})
}
