"use client"

import { useState, type FormEvent } from "react"
import { FaBoxArchive, FaClock, FaPen, FaTag } from "react-icons/fa6"

import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"

import {
  dayBlocks,
  itemFeatures,
  type ItemKind,
  type SettingsActions,
  type SettingsItem,
} from "../../application/contracts"
import { blockLabels, featureLabels } from "../labels"
import styles from "./forms.module.css"

/** `item` ausente significa cadastro novo; o tipo não muda depois de criado. */
export type ItemTarget = { kind: ItemKind; item?: SettingsItem }

type Props = {
  target: ItemTarget
  saveItem: SettingsActions["saveItem"]
  onSaved: () => void
  onArchive: (item: SettingsItem) => void
}

export function ItemSheet({
  open,
  onOpenChange,
  target,
  ...props
}: Omit<Props, "target"> & {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: ItemTarget | null
}) {
  const reducing = target?.kind === "reduce"
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent style={{ height: "auto", maxHeight: "90dvh" }}>
        <SheetHeader>
          <SheetTitle>{target?.item ? "Editar item" : "Novo item"}</SheetTitle>
          <SheetDescription>
            {reducing
              ? "O nome fica só em Ajustes. Nas telas aparece o apelido."
              : "Algo para fazer no dia."}
          </SheetDescription>
        </SheetHeader>
        {target && (
          <ItemForm
            key={target.item?.id ?? target.kind}
            target={target}
            {...props}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function ItemForm({ target, saveItem, onSaved, onArchive }: Props) {
  const { kind, item } = target
  const [title, setTitle] = useState(item?.title ?? "")
  const [nickname, setNickname] = useState(item?.nickname ?? "")
  const [block, setBlock] = useState(item?.block ?? "morning")
  const [time, setTime] = useState(item?.time ?? "")
  const [feature, setFeature] = useState(item?.feature ?? null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    const scheduled = kind === "do"
    const result = await saveItem({
      id: item?.id,
      kind,
      title,
      nickname: scheduled ? null : nickname,
      block: scheduled ? block : null,
      time: scheduled ? time || null : null,
      feature: scheduled ? feature : null,
    })
    setSaving(false)
    if (result.ok) onSaved()
    else setError(result.message)
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label>
        <span className={styles.label}>Nome</span>
        <InputGroup>
          <InputGroupAddon>
            <FaPen aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            required
            maxLength={60}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </InputGroup>
      </label>
      {kind === "reduce" ? (
        <label>
          <span className={styles.label}>Apelido (aparece nas telas)</span>
          <InputGroup>
            <InputGroupAddon>
              <FaTag aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              required
              maxLength={24}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
            />
          </InputGroup>
        </label>
      ) : (
        <>
          <fieldset className={styles.group}>
            <legend>Período</legend>
            <div className={styles.chips}>
              {dayBlocks.map((value) => (
                <label key={value} className={styles.chip}>
                  <input
                    type="radio"
                    name="block"
                    checked={block === value}
                    onChange={() => setBlock(value)}
                  />
                  {blockLabels[value]}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span className={styles.label}>Horário (opcional)</span>
            <InputGroup>
              <InputGroupAddon>
                <FaClock aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </InputGroup>
          </label>
          <fieldset className={styles.group}>
            <legend>Tipo</legend>
            <div className={styles.chips}>
              {[null, ...itemFeatures].map((value) => (
                <label key={value ?? "none"} className={styles.chip}>
                  <input
                    type="radio"
                    name="feature"
                    checked={feature === value}
                    onChange={() => setFeature(value)}
                  />
                  {value ? featureLabels[value] : "Comum"}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" className={styles.submit} disabled={saving}>
        {saving && <Spinner />}
        Salvar
      </Button>
      {item && (
        <Button
          type="button"
          variant="ghost"
          className={styles.submit}
          onClick={() => onArchive(item)}
        >
          <FaBoxArchive aria-hidden="true" />
          Arquivar
        </Button>
      )}
    </form>
  )
}
