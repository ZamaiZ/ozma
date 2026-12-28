"use client"

import { useState, type FormEvent } from "react"
import { FaRegNoteSticky } from "react-icons/fa6"

import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import {
  triggerTags,
  type ReduceItem,
  type TriggerTag,
} from "../../application/contracts"
import { triggerLabels } from "../labels"
import styles from "./forms.module.css"

export function LogUseSheet({
  item,
  open,
  onOpenChange,
  onSubmit,
}: {
  item: ReduceItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (trigger: TriggerTag, note: string | null) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent style={{ height: "auto", maxHeight: "90dvh" }}>
        <SheetHeader>
          <SheetTitle>Registrar uso</SheetTitle>
          <SheetDescription>{item?.label}</SheetDescription>
        </SheetHeader>
        <LogUseForm key={item?.id} onSubmit={onSubmit} />
      </SheetContent>
    </Sheet>
  )
}

function LogUseForm({
  onSubmit,
}: {
  onSubmit: (trigger: TriggerTag, note: string | null) => void
}) {
  const [trigger, setTrigger] = useState<TriggerTag | null>(null)
  const [note, setNote] = useState("")

  function submit(event: FormEvent) {
    event.preventDefault()
    if (trigger) onSubmit(trigger, note.trim() || null)
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <fieldset className={styles.group}>
        <legend>O que veio antes?</legend>
        <div className={styles.chips}>
          {triggerTags.map((tag) => (
            <label key={tag} className={styles.chip}>
              <input
                type="radio"
                name="trigger"
                value={tag}
                checked={trigger === tag}
                onChange={() => setTrigger(tag)}
              />
              {triggerLabels[tag]}
            </label>
          ))}
        </div>
      </fieldset>
      <InputGroup>
        <InputGroupAddon>
          <FaRegNoteSticky aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupTextarea
          aria-label="Nota (opcional)"
          placeholder="Nota (opcional)"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </InputGroup>
      <Button type="submit" className={styles.submit} disabled={!trigger}>
        Salvar
      </Button>
    </form>
  )
}
