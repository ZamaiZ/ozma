import { useState } from 'react'
import { FaDownload, FaTrash } from 'react-icons/fa6'
import { Confirm } from '../../../shared/overlay/Confirm'
import { useToast } from '../../../shared/overlay/Toast'
import { localDay } from '../../../shared/lib/day'
import { buildExport } from '../domain/export'
import { useAuth } from './context'
import { SettingsRow } from './SettingsRow'

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ExportRow() {
  const { profiles, exportParts } = useAuth()
  const toast = useToast()

  async function exportData() {
    try {
      const now = new Date()
      download(`ozma-dados-${localDay(now)}.json`, buildExport({ perfil: await profiles.load(), ...(await exportParts()) }, now.toISOString()))
    } catch {
      toast('Não foi possível exportar. Tente de novo.', 'error')
    }
  }

  return <SettingsRow icon={FaDownload} title="Exportar" hint="Tudo o que é seu, num arquivo" value="JSON" onClick={() => void exportData()} />
}

/** O que não tem volta fica separado do resto. */
export function WipeCard() {
  const { gateway, profiles } = useAuth()
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)

  async function wipe() {
    try {
      await profiles.wipe()
    } catch {
      setConfirming(false)
      return toast('Não foi possível apagar os dados. Nada foi removido.', 'error')
    }
    await gateway.signOut().catch(() => {})
  }

  return (
    <>
      <ul className="set-list">
        <SettingsRow icon={FaTrash} title="Apagar os dados e sair" hint="Apaga tudo o que você registrou, sem volta" danger onClick={() => setConfirming(true)} />
      </ul>
      <Confirm
        open={confirming}
        title="Apagar os dados"
        message="Tudo o que você registrou é apagado agora e não dá para recuperar. A conta continua existindo."
        confirmLabel="Apagar e sair"
        danger
        onConfirm={wipe}
        onClose={() => setConfirming(false)}
      />
    </>
  )
}
