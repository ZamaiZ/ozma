/** O arquivo de "Exportar": as partes, mais de onde e quando vieram. */
export function buildExport(parts: Record<string, unknown>, exportedAt: string): string {
  return JSON.stringify({ app: 'ozma', versao: 1, exportadoEm: exportedAt, ...parts }, null, 2)
}
