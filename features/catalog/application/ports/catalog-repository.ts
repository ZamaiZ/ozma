export interface CatalogRepository {
  read(query: object): Promise<unknown>
  execute(command: object): Promise<unknown>
}
