import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { FaFingerprint, FaPen, FaPlus, FaTrash } from 'react-icons/fa6'
import { Confirm } from '../../../shared/overlay/Confirm'
import { Overlay } from '../../../shared/overlay/Overlay'
import { useToast } from '../../../shared/overlay/Toast'
import type { AuthFailure, Passkey } from '../application/ports'
import { passkeyMessage } from '../domain/messages'
import { useAuth } from './context'

const label = (key: Passkey) => key.name || 'Chave sem nome'
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

/** As chaves de acesso desta conta. Ficam na página, que mostra quantas são antes de abrir a gaveta. */
export function usePasskeys() {
  const { gateway } = useAuth()
  const supported = typeof window.PublicKeyCredential !== 'undefined'
  const [keys, setKeys] = useState<Passkey[] | 'error' | null>(null)

  const load = useCallback(async () => {
    try {
      setKeys(await gateway.passkeys.list())
    } catch {
      setKeys('error')
    }
  }, [gateway])

  useEffect(() => {
    if (supported) void load()
  }, [supported, load])

  return { supported, keys, load }
}

/** Chaves de acesso (digital, rosto): listar, renomear, remover e adicionar. */
export function PasskeySection({ keys, load }: Pick<ReturnType<typeof usePasskeys>, 'keys' | 'load'>) {
  const { gateway } = useAuth()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const [renaming, setRenaming] = useState<Passkey | null>(null)
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState<Passkey | null>(null)

  async function add() {
    setPending(true)
    try {
      await gateway.passkeys.register()
      toast('Chave adicionada.')
      await load()
    } catch (e) {
      const failure = e as AuthFailure
      // quem só cancelou não precisa de aviso
      const message = passkeyMessage(failure)
      if (message) toast(failure.name === 'InvalidStateError' ? message : 'Não foi possível cadastrar a chave.', 'error')
    } finally {
      setPending(false)
    }
  }

  async function rename(e: FormEvent) {
    e.preventDefault()
    if (!renaming || !name.trim()) return
    try {
      await gateway.passkeys.rename(renaming.id, name.trim())
      setRenaming(null)
      await load()
    } catch {
      toast('Não foi possível renomear.', 'error')
    }
  }

  async function remove() {
    if (!removing) return
    try {
      await gateway.passkeys.remove(removing.id)
      setRemoving(null)
      toast('Chave removida.')
      await load()
    } catch {
      toast('Não foi possível remover.', 'error')
    }
  }

  return (
    <div className="form">
      <p className="muted">Com uma chave você entra usando a digital ou o rosto, sem senha.</p>
      {Array.isArray(keys) && keys.length === 0 && <p className="notice">Nenhuma chave cadastrada ainda.</p>}
      {keys === null && <p className="muted">Carregando…</p>}
      {keys === 'error' && (
        <p className="muted">
          Não foi possível listar as chaves.{' '}
          <button type="button" className="link-btn" onClick={() => void load()}>
            Tentar de novo
          </button>
        </p>
      )}
      {Array.isArray(keys) && keys.length > 0 && (
        <ul className="rows">
          {keys.map((key) => (
            <li key={key.id} className="row">
              <FaFingerprint aria-hidden="true" />
              <span className="row-text">
                {label(key)}
                <small className="muted">{key.lastUsedAt ? `Usada em ${day(key.lastUsedAt)}` : `Criada em ${day(key.createdAt)}`}</small>
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Renomear ${label(key)}`}
                onClick={() => {
                  setName(key.name ?? '')
                  setRenaming(key)
                }}
              >
                <FaPen aria-hidden="true" />
              </button>
              <button type="button" className="icon-btn" aria-label={`Remover ${label(key)}`} onClick={() => setRemoving(key)}>
                <FaTrash aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-ghost btn-block" disabled={pending} onClick={() => void add()}>
        <FaPlus aria-hidden="true" /> Adicionar chave de acesso
      </button>

      <Overlay open={renaming !== null} onClose={() => setRenaming(null)} title="Renomear chave" variant="confirm">
        <form className="form" onSubmit={(e) => void rename(e)}>
          <label className="field">
            <span>Nome</span>
            <input type="text" data-autofocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={!name.trim()}>
            Salvar
          </button>
        </form>
      </Overlay>
      <Confirm
        open={removing !== null}
        title="Remover chave"
        message={removing ? `"${label(removing)}" deixa de entrar nesta conta.` : ''}
        confirmLabel="Remover"
        danger
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </div>
  )
}
