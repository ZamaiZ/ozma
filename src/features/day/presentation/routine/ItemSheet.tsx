import { m } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { MAX_ESSENTIALS } from '../../domain/essentials'
import { checkItem, type Kind } from '../../domain/item'
import { PHONE } from '../../../../shared/ui/useMedia'
import { BLOCKS } from '../blocks'
import { GROUPS } from '../groups'
import { isBlank, toItem, type Draft } from './drafts'
import { Slide } from './Slide'

type Option<T extends string> = { value: T; label: string; disabled?: boolean; content?: ReactNode }

/** Escolha única com a marca que desliza até a opção tocada. */
function Choice<T extends string>({ label, options, value, onChange, tall }: { label: string; options: Option<T>[]; value: T; onChange: (value: T) => void; tall?: boolean }) {
  const mark = useId()
  return (
    <div className={`choice${tall ? ' is-tall' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} disabled={o.disabled} onClick={() => onChange(o.value)}>
          {o.value === value && <m.span layoutId={mark} className="choice-mark" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
          <span className="choice-text">
            {o.content}
            {o.label}
          </span>
        </button>
      ))}
    </div>
  )
}

type Props = {
  value: Draft
  onChange: (patch: Partial<Draft>) => void
  /** Vagas de essencial ocupadas, contando este item. */
  used: number
  /** Na edição o tipo não muda: um hábito não vira "a reduzir". */
  kind?: Kind
  /** Várias linhas coladas no nome viram vários itens. */
  onLines?: (text: string) => void
}

/** A ficha de um item: a mesma na criação e na edição. */
export function ItemSheet({ value, onChange, used, kind, onLines }: Props) {
  const reduce = value.group === 'reduce'
  const full = value.group !== 'essential' && used >= MAX_ESSENTIALS
  const missing = isBlank(value) ? null : checkItem(toItem(value))
  const groups = GROUPS.filter((g) => !kind || (g.value === 'reduce') === (kind === 'reduce')).map((g) => ({ ...g, disabled: g.value === 'essential' && full }))

  return (
    <div className="sheet">
      <input
        type="text"
        className="sheet-title"
        aria-label="Nome"
        placeholder={reduce ? 'O que quer reduzir?' : 'O que entra na rotina?'}
        maxLength={60}
        value={value.title}
        data-autofocus={!window.matchMedia(PHONE).matches || undefined}
        onChange={(e) => onChange({ title: e.target.value })}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text')
          if (!onLines || !/\n/.test(text.trim())) return
          e.preventDefault()
          onLines(text)
        }}
      />

      {groups.length > 1 && <Choice label="Tipo" options={groups} value={value.group} onChange={(group) => onChange({ group })} />}

      <Slide show={!reduce}>
        <div className="slots">
          <span className="slot-rings" aria-hidden="true">
            {Array.from({ length: MAX_ESSENTIALS }, (_, i) => (
              <i key={i} data-on={i < used || undefined} />
            ))}
          </span>
          <span>
            {Math.min(used, MAX_ESSENTIALS)} de {MAX_ESSENTIALS} essenciais
            {full && ' · sem vaga'}
          </span>
        </div>
        <Choice label="Período" tall options={BLOCKS.map(({ value: v, label, Icon }) => ({ value: v, label, content: <Icon aria-hidden="true" /> }))} value={value.block} onChange={(block) => onChange({ block })} />
        <label className="field">
          <span>Horário (opcional)</span>
          <input type="time" value={value.time} onChange={(e) => onChange({ time: e.target.value })} />
        </label>
      </Slide>

      <Slide show={reduce}>
        <label className="field">
          <span>Apelido</span>
          <input type="text" maxLength={24} value={value.nickname} onChange={(e) => onChange({ nickname: e.target.value })} />
          <small>É o que aparece nas telas. O nome acima só aparece aqui.</small>
        </label>
      </Slide>

      <p className="sheet-hint" role="status">
        {missing}
      </p>
    </div>
  )
}
