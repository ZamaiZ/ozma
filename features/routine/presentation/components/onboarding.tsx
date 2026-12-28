"use client"

import { useState, type FormEvent } from "react"
import { FaClock, FaPen, FaPlus, FaTag } from "react-icons/fa6"

import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"

import {
  dayBlocks,
  itemFeatures,
  type DayActions,
  type DayBlock,
  type ItemFeature,
} from "../../application/contracts"
import { MAX_ESSENTIALS } from "../../application/essentials"
import { blockLabels, featureLabels } from "../labels"
import styles from "./forms.module.css"
import screen from "./today-screen.module.css"

type EssentialDraft = {
  title: string
  feature: ItemFeature | null
  block: DayBlock
  time: string
}
type ReduceDraft = { title: string; nickname: string }

// Exemplos genéricos: nada de contexto pessoal no código.
const examples = [
  "Ex.: Caminhar 20 minutos",
  "Ex.: Uma hora sem distração",
  "Ex.: Ler 10 páginas",
]
const emptyEssential: EssentialDraft = {
  title: "",
  feature: null,
  block: "morning",
  time: "",
}
const emptyReduce: ReduceDraft = { title: "", nickname: "" }
const headings = ["Seus essenciais", "O que reduzir", "Quando"]

export function Onboarding({
  complete,
}: {
  complete: DayActions["completeOnboarding"]
}) {
  const [step, setStep] = useState(0)
  const [essentials, setEssentials] = useState<EssentialDraft[]>(() =>
    Array.from({ length: MAX_ESSENTIALS }, () => emptyEssential)
  )
  const [reduce, setReduce] = useState<ReduceDraft[]>([emptyReduce])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const chosen = essentials.filter((item) => item.title.trim())
  const reducing = reduce.filter(
    (item) => item.title.trim() || item.nickname.trim()
  )

  function changeEssential(index: number, patch: Partial<EssentialDraft>) {
    setEssentials((list) =>
      list.map((item, i) => (i === index ? { ...item, ...patch } : item))
    )
  }

  function changeReduce(index: number, patch: Partial<ReduceDraft>) {
    setReduce((list) =>
      list.map((item, i) => (i === index ? { ...item, ...patch } : item))
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (step === 0 && chosen.length === 0) {
      setError("Escolha pelo menos um essencial.")
      return
    }
    if (
      step === 1 &&
      reducing.some((item) => !item.title.trim() || !item.nickname.trim())
    ) {
      setError("Preencha o nome e o apelido, ou deixe os dois vazios.")
      return
    }
    if (step < 2) {
      setStep(step + 1)
      return
    }
    setSaving(true)
    const result = await complete({
      essentials: chosen.map((item) => ({
        title: item.title,
        block: item.block,
        time: item.time || null,
        feature: item.feature,
      })),
      reduce: reducing,
    })
    setSaving(false)
    if (!result.ok) setError(result.message)
  }

  return (
    <div className={screen.screen}>
      <header className={screen.heading}>
        <p>Passo {step + 1} de 3</p>
        <h1>{headings[step]}</h1>
      </header>
      <form
        className={`${styles.form} ${styles.flush}`}
        onSubmit={submit}
        noValidate
      >
        {step === 0 && (
          <>
            <p className={styles.hint}>
              Até 3 coisas que, feitas, fazem o dia valer. O resto é bônus.
            </p>
            {essentials.map((item, index) => (
              <fieldset key={index} className={styles.group}>
                <legend>Essencial {index + 1}</legend>
                <InputGroup>
                  <InputGroupAddon>
                    <FaPen aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    aria-label={`Nome do essencial ${index + 1}`}
                    maxLength={60}
                    placeholder={examples[index]}
                    value={item.title}
                    onChange={(event) =>
                      changeEssential(index, { title: event.target.value })
                    }
                  />
                </InputGroup>
                <div className={`${styles.chips} ${styles.spaced}`}>
                  {[null, ...itemFeatures].map((feature) => (
                    <label key={feature ?? "none"} className={styles.chip}>
                      <input
                        type="radio"
                        name={`feature-${index}`}
                        checked={item.feature === feature}
                        onChange={() => changeEssential(index, { feature })}
                      />
                      {feature ? featureLabels[feature] : "Comum"}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </>
        )}
        {step === 1 && (
          <>
            <p className={styles.hint}>
              Opcional. Nas telas aparece só o apelido.
            </p>
            {reduce.map((item, index) => (
              <fieldset key={index} className={styles.group}>
                <legend>Item {index + 1}</legend>
                <div className={styles.stack}>
                  <InputGroup>
                    <InputGroupAddon>
                      <FaPen aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput
                      aria-label={`Nome do item ${index + 1}`}
                      maxLength={60}
                      placeholder="Ex.: Roer as unhas"
                      value={item.title}
                      onChange={(event) =>
                        changeReduce(index, { title: event.target.value })
                      }
                    />
                  </InputGroup>
                  <InputGroup>
                    <InputGroupAddon>
                      <FaTag aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput
                      aria-label={`Apelido do item ${index + 1}`}
                      maxLength={24}
                      placeholder="Ex.: Unhas"
                      value={item.nickname}
                      onChange={(event) =>
                        changeReduce(index, { nickname: event.target.value })
                      }
                    />
                  </InputGroup>
                </div>
              </fieldset>
            ))}
            {reduce.length < 8 && (
              <Button
                type="button"
                variant="ghost"
                className={styles.submit}
                onClick={() => setReduce((list) => [...list, emptyReduce])}
              >
                <FaPlus aria-hidden="true" />
                Adicionar outro
              </Button>
            )}
          </>
        )}
        {step === 2 &&
          essentials.map((item, index) =>
            item.title.trim() ? (
              <fieldset key={index} className={styles.group}>
                <legend>{item.title}</legend>
                <div className={styles.chips}>
                  {dayBlocks.map((block) => (
                    <label key={block} className={styles.chip}>
                      <input
                        type="radio"
                        name={`block-${index}`}
                        checked={item.block === block}
                        onChange={() => changeEssential(index, { block })}
                      />
                      {blockLabels[block]}
                    </label>
                  ))}
                </div>
                <InputGroup className={styles.spaced}>
                  <InputGroupAddon>
                    <FaClock aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="time"
                    aria-label={`Horário de ${item.title} (opcional)`}
                    value={item.time}
                    onChange={(event) =>
                      changeEssential(index, { time: event.target.value })
                    }
                  />
                </InputGroup>
              </fieldset>
            ) : null
          )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              className={styles.submit}
              onClick={() => {
                setError(null)
                setStep(step - 1)
              }}
            >
              Voltar
            </Button>
          )}
          <Button type="submit" className={styles.submit} disabled={saving}>
            {saving && <Spinner />}
            {step < 2 ? "Continuar" : "Começar"}
          </Button>
        </div>
      </form>
    </div>
  )
}
