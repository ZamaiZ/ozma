import { useCallback, useEffect, useRef, useState } from 'react'
import { FaPen, FaPlus, FaTrash } from 'react-icons/fa6'
import { Reveal } from '../../../shared/motion/Reveal'
import { useToast } from '../../../shared/overlay/Toast'
import type { EditItem } from '../application/dayService'
import type { ItemDraft, Kind } from '../domain/item'
import { BLOCKS } from './blocks'
import { useDay } from './context'
import { ItemForm } from './ItemForm'
import { failure } from './useToday'

export type Group = 'essential' | 'suggested' | 'reduce'

const GROUPS: { key: Group; title: string; kind: Kind; has: (i: EditItem) => boolean }[] = [
  { key: 'essential', title: 'Essenciais', kind: 'do', has: (i) => i.kind === 'do' && i.essential },
  { key: 'suggested', title: 'Sugeridos', kind: 'do', has: (i) => i.kind === 'do' && !i.essential },
  { key: 'reduce', title: 'A reduzir', kind: 'reduce', has: (i) => i.kind === 'reduce' },
]

/** Onde o formulário está aberto: o id de um item ou `new:<grupo>`. */
type Open = string | null

type Props = { adding?: Group; onClose: () => void; onChanged: () => void }

/** Os três cartões em modo de edição, mesmo vazios. O nome real de um item a reduzir só aparece no formulário. */
export function EditItems({ adding, onClose, onChanged }: Props) {
  const service = useDay()
  const toast = useToast()
  const [items, setItems] = useState<EditItem[] | null>(null)
  const [broken, setBroken] = useState(false)
  const [open, setOpen] = useState<Open>(adding ? `new:${adding}` : null)
  const asked = useRef(0)
  const removing = useRef(new Set<string>())

  const load = useCallback(async () => {
    const request = ++asked.current
    try {
      const list = await service.list()
      if (request !== asked.current) return
      setItems(list)
      setBroken(false)
    } catch {
      if (request === asked.current) setBroken(true)
    }
  }, [service])

  useEffect(() => {
    void load()
    return service.watch(() => void load())
  }, [service, load])

  const changed = () => {
    onChanged()
    void load()
  }

  async function save(id: string | null, draft: ItemDraft, essential: boolean) {
    const from = await service.saveItem(id, draft, essential)
    setOpen(null)
    if (from === 'tomorrow') toast('Vale a partir de amanhã.')
    changed()
  }

  async function remove(item: EditItem) {
    // um segundo toque arquivaria de novo, e o Desfazer dele não reabriria o essencial
    if (removing.current.has(item.id)) return
    removing.current.add(item.id)
    setItems((list) => list && list.filter((i) => i.id !== item.id))
    let undo: () => Promise<void>
    try {
      undo = await service.archive(item.id)
    } catch (error) {
      removing.current.delete(item.id)
      toast(failure(error), 'error')
      return changed()
    }
    onChanged()
    void load().then(() => removing.current.delete(item.id))
    // um essencial de hoje continua em Hoje até a virada do dia
    const stays = item.essential && (await service.read('today').then((v) => v.essentials.some((r) => r.id === item.id), () => false))
    toast(stays ? 'Removido. Sai de Hoje amanhã.' : 'Removido.', undefined, {
      label: 'Desfazer',
      run: () => void undo().then(changed, (error) => (toast(failure(error), 'error'), changed())),
    })
  }

  if (!items)
    return broken ? (
      <Reveal className="card empty">
        <p role="alert">Não foi possível carregar os itens.</p>
        <button type="button" className="btn btn-primary" onClick={() => void load()}>
          Tentar de novo
        </button>
        <button type="button" className="link-btn" onClick={onClose}>
          Voltar
        </button>
      </Reveal>
    ) : (
      <p className="loading" role="status">
        Carregando…
      </p>
    )

  return GROUPS.map(({ key, title, kind, has }) => (
    <Reveal as="section" key={key} className="card">
      <div className="card-head">
        <h2>{title}</h2>
        {key === 'essential' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Concluir
          </button>
        )}
      </div>
      <ul className="habits">
        {items.filter(has).map((item) => {
          const label = item.kind === 'reduce' ? (item.nickname ?? 'Sem apelido') : item.title
          const when = [BLOCKS.find((b) => b.value === item.block)?.label, item.time].filter(Boolean).join(' · ')
          return (
            <li key={item.id}>
              {open === item.id ? (
                <ItemForm kind={kind} initial={item} essential={kind === 'do' ? item.essential : undefined} submitLabel="Salvar" onSubmit={(draft, essential) => save(item.id, draft, essential)} onCancel={() => setOpen(null)} />
              ) : (
                <div className="edit-row">
                  <span className="habit-title">
                    {label}
                    {when && <small className="muted">{when}</small>}
                  </span>
                  <button type="button" className="icon-btn" aria-label={`Editar ${label}`} onClick={() => setOpen(item.id)}>
                    <FaPen aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Remover ${label}`} onClick={() => void remove(item)}>
                    <FaTrash aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {open === `new:${key}` ? (
        <ItemForm kind={kind} essential={kind === 'do' ? key === 'essential' : undefined} submitLabel="Salvar" onSubmit={(draft, essential) => save(null, draft, essential)} onCancel={() => setOpen(null)} />
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" aria-label={`Adicionar em ${title}`} onClick={() => setOpen(`new:${key}`)}>
          <FaPlus aria-hidden="true" /> Adicionar
        </button>
      )}
    </Reveal>
  ))
}
