"use client"

import { useState, type FormEvent } from "react"
import { FaPen, FaTag } from "react-icons/fa6"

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

import type { DayActions } from "../../application/contracts"
import styles from "./forms.module.css"

export function ReduceItemSheet({
  open,
  onOpenChange,
  saveItem,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  saveItem: DayActions["saveItem"]
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent style={{ height: "auto", maxHeight: "90dvh" }}>
        <SheetHeader>
          <SheetTitle>Algo a reduzir</SheetTitle>
          <SheetDescription>
            Nas telas aparece só o apelido.
          </SheetDescription>
        </SheetHeader>
        <ReduceItemForm saveItem={saveItem} done={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  )
}

function ReduceItemForm({
  saveItem,
  done,
}: {
  saveItem: DayActions["saveItem"]
  done: () => void
}) {
  const [title, setTitle] = useState("")
  const [nickname, setNickname] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    const result = await saveItem({
      kind: "reduce",
      title,
      nickname,
      block: null,
      time: null,
      feature: null,
    })
    setSaving(false)
    if (result.ok) done()
    else setError(result.message)
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label>
        <span className={styles.label}>Nome (só em Ajustes)</span>
        <InputGroup>
          <InputGroupAddon>
            <FaPen aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            required
            maxLength={60}
            placeholder="Ex.: Roer as unhas"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </InputGroup>
      </label>
      <label>
        <span className={styles.label}>Apelido (aparece nas telas)</span>
        <InputGroup>
          <InputGroupAddon>
            <FaTag aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            required
            maxLength={24}
            placeholder="Ex.: Unhas"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
        </InputGroup>
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" className={styles.submit} disabled={saving}>
        {saving && <Spinner />}
        Salvar
      </Button>
    </form>
  )
}
