/** O modelo já montado, guardado no aparelho. Não há dado pessoal aqui: sair da conta não apaga. */
import type { Model } from '../../lib/body3d/types'

export type ModelStore = {
  get(key: string): Promise<Model | undefined>
  put(key: string, model: Model): Promise<void>
}

const NAME = 'ozma-figura'
const STORE = 'modelo'

/** Uma transação; qualquer falha (modo privado, sem espaço) vira "não há nada". */
function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(NAME, 1)
      open.onupgradeneeded = () => open.result.createObjectStore(STORE)
      open.onerror = () => resolve(undefined)
      open.onsuccess = () => {
        const db = open.result
        const done = (value: T | undefined) => {
          db.close()
          resolve(value)
        }
        try {
          const transaction = db.transaction(STORE, mode)
          const request = work(transaction.objectStore(STORE))
          transaction.oncomplete = () => done(request.result)
          transaction.onerror = transaction.onabort = () => done(undefined)
        } catch {
          done(undefined)
        }
      }
    } catch {
      resolve(undefined)
    }
  })
}

export const indexedStore: ModelStore = {
  get: (key) => run('readonly', (store) => store.get(key) as IDBRequest<Model | undefined>),
  // uma versão por vez: a nova substitui a antiga
  put: async (key, model) => {
    await run('readwrite', (store) => {
      store.clear()
      return store.put(model, key)
    })
  },
}
