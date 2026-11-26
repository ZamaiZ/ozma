"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import {
  FaFingerprint,
  FaPenToSquare,
  FaPlus,
  FaTrashCan,
} from "react-icons/fa6"

import {
  listPasskeysAction,
  removePasskeyAction,
  renamePasskeyAction,
  startPasskeyRegistrationAction,
  verifyPasskeyRegistrationAction,
} from "@/app/actions/auth"
import { Button } from "@/components/ui/button"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import type {
  PasskeyBrowserStatus,
  PasskeyErrorCode,
  PasskeyRegistrationCredential,
  PasskeySummary,
} from "../../application/contracts"
import {
  getPasskeyBrowserMessage,
  getPasskeyErrorMessage,
  getPasskeyInteractionError,
  getPasskeyListErrorMessage,
} from "../auth-feedback"
import {
  createPasskey,
  getPasskeyBrowserStatus,
} from "../../infrastructure/webauthn/passkey-browser"
import styles from "../styles/passkey.module.css"

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Data indisponível"
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

type PasskeyManagerContextValue = { openManager: () => void }

const PasskeyManagerContext = createContext<PasskeyManagerContextValue | null>(
  null
)

export function PasskeyManagerTrigger() {
  const context = useContext(PasskeyManagerContext)
  if (!context) {
    throw new Error(
      "PasskeyManagerTrigger must be rendered inside PasskeyManagerProvider"
    )
  }

  return (
    <Button
      type="button"
      variant="ghost"
      className={styles.accountTrigger}
      onClick={context.openManager}
      aria-haspopup="dialog"
    >
      <FaFingerprint aria-hidden="true" />
      <span>Chaves de acesso</span>
    </Button>
  )
}

export function PasskeyManagerProvider({
  children,
  userId,
  initialPasskeys,
  initialError,
  shouldPrompt,
  allowedOrigins,
}: {
  children: ReactNode
  userId: string
  initialPasskeys: PasskeySummary[]
  initialError: PasskeyErrorCode | null
  shouldPrompt: boolean
  allowedOrigins: string[]
}) {
  const [browserStatus, setBrowserStatus] =
    useState<PasskeyBrowserStatus>("checking")
  const [open, setOpen] = useState(false)
  const [passkeys, setPasskeys] = useState(initialPasskeys)
  const [listError, setListError] = useState<PasskeyErrorCode | null>(
    initialError
  )
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState("")
  const [removingId, setRemovingId] = useState<string | null>(null)

  const dismissedKey = `ozma:passkey-offer-dismissed:${userId}`
  const canDismissOffer = shouldPrompt || initialError !== null
  const showEnrollmentOffer =
    passkeys.length === 0 &&
    listError === null &&
    (shouldPrompt || initialError !== null)

  useEffect(() => {
    setBrowserStatus(getPasskeyBrowserStatus(allowedOrigins))
  }, [allowedOrigins])

  useEffect(() => {
    setPasskeys(initialPasskeys)
  }, [initialPasskeys])

  useEffect(() => {
    setListError(initialError)
  }, [initialError])

  useEffect(() => {
    if (
      browserStatus !== "available" ||
      (!shouldPrompt && initialError === null)
    ) {
      return
    }
    try {
      if (window.localStorage.getItem(dismissedKey) !== "true") setOpen(true)
    } catch {
      setOpen(true)
    }
  }, [browserStatus, dismissedKey, initialError, shouldPrompt])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    void listPasskeysAction()
      .then((result) => {
        if (cancelled) return
        if (result.ok) {
          setPasskeys(result.data)
          setListError(null)
          setIsError(false)
          setFeedback(null)
        } else {
          setListError(result.code)
        }
      })
      .catch(() => {
        if (cancelled) return
        setListError("unavailable")
      })
    return () => {
      cancelled = true
    }
  }, [open])

  function dismissOffer() {
    if (!canDismissOffer) return
    try {
      window.localStorage.setItem(dismissedKey, "true")
    } catch {
      // Dismissal is only a UI preference; passkey security does not depend on it.
    }
  }

  async function handleRegister() {
    if (pending) return
    if (browserStatus !== "available") {
      setFeedback(
        browserStatus === "checking"
          ? "Aguarde enquanto verificamos este navegador."
          : getPasskeyBrowserMessage(browserStatus)
      )
      setIsError(true)
      return
    }
    setPending(true)
    setFeedback(null)

    let challenge: Awaited<ReturnType<typeof startPasskeyRegistrationAction>>
    try {
      challenge = await startPasskeyRegistrationAction()
    } catch {
      setFeedback("Não foi possível iniciar o cadastro. Tente novamente.")
      setIsError(true)
      setPending(false)
      return
    }

    if (!challenge.ok) {
      setFeedback(getPasskeyErrorMessage(challenge.code))
      setIsError(true)
      setPending(false)
      return
    }

    let credential: PasskeyRegistrationCredential
    try {
      credential = await createPasskey(challenge.data.options)
    } catch (error) {
      setFeedback(getPasskeyInteractionError(error, "registration"))
      setIsError(true)
      setPending(false)
      return
    }

    let result: Awaited<ReturnType<typeof verifyPasskeyRegistrationAction>>
    try {
      result = await verifyPasskeyRegistrationAction({
        challengeId: challenge.data.challengeId,
        credential,
      })
    } catch {
      setFeedback("Não foi possível confirmar o cadastro. Tente novamente.")
      setIsError(true)
      setPending(false)
      return
    }
    if (!result.ok) {
      setFeedback(getPasskeyErrorMessage(result.code))
      setIsError(true)
      setPending(false)
      return
    }

    setPasskeys((current) => [
      ...current.filter((passkey) => passkey.id !== result.data.id),
      result.data,
    ])
    setListError(null)
    setFeedback(
      "Chave de acesso cadastrada. Ela já pode ser usada no próximo login."
    )
    setIsError(false)
    setPending(false)
    dismissOffer()
  }

  async function handleRename(passkeyId: string) {
    if (pending) return
    const friendlyName = nameDraft.trim()
    if (!friendlyName) {
      setFeedback("Informe um nome para esta chave.")
      setIsError(true)
      return
    }

    setPending(true)
    setFeedback(null)
    let result: Awaited<ReturnType<typeof renamePasskeyAction>>
    try {
      result = await renamePasskeyAction({ passkeyId, friendlyName })
    } catch {
      setFeedback("Não foi possível renomear esta chave. Tente novamente.")
      setIsError(true)
      setPending(false)
      return
    }
    if (!result.ok) {
      setFeedback(getPasskeyErrorMessage(result.code))
      setIsError(true)
      setPending(false)
      return
    }

    setPasskeys((current) =>
      current.map((passkey) =>
        passkey.id === result.data.id ? result.data : passkey
      )
    )
    setRenamingId(null)
    setNameDraft("")
    setIsError(false)
    setFeedback("Nome da chave atualizado.")
    setPending(false)
  }

  async function handleRemove(passkeyId: string) {
    if (pending) return
    setPending(true)
    setFeedback(null)
    let result: Awaited<ReturnType<typeof removePasskeyAction>>
    try {
      result = await removePasskeyAction(passkeyId)
    } catch {
      setFeedback("Não foi possível remover esta chave. Tente novamente.")
      setIsError(true)
      setPending(false)
      return
    }
    if (!result.ok) {
      setFeedback(getPasskeyErrorMessage(result.code))
      setIsError(true)
      setPending(false)
      return
    }

    setPasskeys((current) =>
      current.filter((passkey) => passkey.id !== passkeyId)
    )
    setRemovingId(null)
    setIsError(false)
    setFeedback("Chave de acesso removida.")
    setPending(false)
  }

  return (
    <PasskeyManagerContext.Provider
      value={{ openManager: () => setOpen(true) }}
    >
      {children}
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) dismissOffer()
        }}
      >
        <DialogContent className={styles.managerDialog}>
          <DialogHeader>
            <DialogTitle>
              {showEnrollmentOffer
                ? "Entre mais rápido na próxima vez"
                : listError && passkeys.length === 0
                  ? "Chaves temporariamente indisponíveis"
                  : "Chaves de acesso"}
            </DialogTitle>
            <DialogDescription>
              {listError
                ? "Não conseguimos consultar as chaves desta conta. Você pode tentar novamente ou continuar sem configurar o acesso por chave."
                : "Cadastre uma chave de acesso para entrar com Face ID, impressão digital, PIN ou outro autenticador disponível no seu dispositivo."}
            </DialogDescription>
          </DialogHeader>

          <div className={styles.passkeyManager}>
            <RevealGroup maxSlots={4}>
              {showEnrollmentOffer && (
                <RevealItem>
                  <div className={styles.managerIntro}>
                    <div className={styles.managerIcon} aria-hidden="true">
                      <FaFingerprint />
                    </div>
                    <p className={styles.managerDescription}>
                      A confirmação fica protegida no autenticador do seu
                      dispositivo. O Ozma guarda os dados públicos da chave para
                      validar seus próximos acessos.
                    </p>
                  </div>
                </RevealItem>
              )}

              {browserStatus !== "checking" &&
                browserStatus !== "available" && (
                  <RevealItem>
                    <p
                      className={styles.managerFeedback}
                      data-error="true"
                      role="status"
                    >
                      {getPasskeyBrowserMessage(browserStatus)}
                    </p>
                  </RevealItem>
                )}

              {passkeys.length > 0 ? (
                <RevealItem>
                  <div
                    className={styles.managerList}
                    role="list"
                    aria-label="Chaves de acesso cadastradas"
                  >
                    {passkeys.map((passkey) => {
                      const name = passkey.friendlyName ?? "Chave de acesso"
                      const isRenaming = renamingId === passkey.id
                      const isRemoving = removingId === passkey.id

                      return (
                        <div
                          className={styles.managerItem}
                          key={passkey.id}
                          role="listitem"
                        >
                          <div>
                            {isRenaming ? (
                              <form
                                onSubmit={(event) => {
                                  event.preventDefault()
                                  void handleRename(passkey.id)
                                }}
                              >
                                <Field>
                                  <FieldLabel
                                    htmlFor={`passkey-name-${passkey.id}`}
                                  >
                                    Nome da chave
                                  </FieldLabel>
                                  <InputGroup>
                                    <InputGroupAddon aria-hidden="true">
                                      <FaFingerprint />
                                    </InputGroupAddon>
                                    <InputGroupInput
                                      id={`passkey-name-${passkey.id}`}
                                      value={nameDraft}
                                      onChange={(event) =>
                                        setNameDraft(event.target.value)
                                      }
                                      maxLength={120}
                                      autoFocus
                                    />
                                  </InputGroup>
                                </Field>
                                <div className={styles.managerConfirm}>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setRenamingId(null)}
                                    disabled={pending}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    type="submit"
                                    size="sm"
                                    disabled={pending}
                                  >
                                    {pending ? (
                                      <Spinner aria-hidden="true" />
                                    ) : null}
                                    Salvar
                                  </Button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <p className={styles.managerItemName}>{name}</p>
                                <p className={styles.managerItemMeta}>
                                  Cadastrada em {formatDate(passkey.createdAt)}
                                  {passkey.lastUsedAt
                                    ? ` · usada em ${formatDate(passkey.lastUsedAt)}`
                                    : ""}
                                </p>
                              </>
                            )}
                          </div>

                          {!isRenaming && (
                            <div className={styles.managerItemActions}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={styles.managerAction}
                                aria-label={`Renomear ${name}`}
                                disabled={pending}
                                onClick={() => {
                                  setRenamingId(passkey.id)
                                  setNameDraft(passkey.friendlyName ?? "")
                                  setRemovingId(null)
                                  setFeedback(null)
                                }}
                              >
                                <FaPenToSquare aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className={styles.managerAction}
                                aria-label={`Remover ${name}`}
                                disabled={pending}
                                onClick={() => {
                                  setRemovingId(isRemoving ? null : passkey.id)
                                  setRenamingId(null)
                                  setFeedback(null)
                                }}
                              >
                                <FaTrashCan aria-hidden="true" />
                              </Button>
                            </div>
                          )}

                          {isRemoving && (
                            <div className={styles.managerConfirm}>
                              <span>Remover esta chave?</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setRemovingId(null)}
                                disabled={pending}
                              >
                                Cancelar
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => void handleRemove(passkey.id)}
                                disabled={pending}
                              >
                                {pending ? (
                                  <Spinner aria-hidden="true" />
                                ) : null}
                                Remover
                              </Button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </RevealItem>
              ) : listError ? (
                <RevealItem>
                  <p
                    className={styles.managerFeedback}
                    data-error="true"
                    role="status"
                    aria-live="polite"
                  >
                    {getPasskeyListErrorMessage(listError)}
                  </p>
                </RevealItem>
              ) : (
                <RevealItem>
                  <p className={styles.managerEmpty}>
                    Nenhuma chave de acesso cadastrada nesta conta.
                  </p>
                </RevealItem>
              )}

              {feedback && (
                <RevealItem>
                  <p
                    className={styles.managerFeedback}
                    data-error={isError || undefined}
                    role="status"
                    aria-live="polite"
                  >
                    {feedback}
                  </p>
                </RevealItem>
              )}

              <RevealItem>
                <div className={styles.managerActions}>
                  <Button
                    type="button"
                    className={styles.managerPrimary}
                    onClick={handleRegister}
                    disabled={pending || browserStatus !== "available"}
                  >
                    {pending ? (
                      <Spinner
                        aria-hidden="true"
                        className="motion-reduce:animate-none"
                      />
                    ) : (
                      <FaPlus aria-hidden="true" />
                    )}
                    <span>
                      {passkeys.length > 0
                        ? "Adicionar outra chave"
                        : "Ativar acesso rápido"}
                    </span>
                  </Button>
                  {canDismissOffer && passkeys.length === 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      className={styles.managerPrimary}
                      onClick={() => setOpen(false)}
                      disabled={pending}
                    >
                      {showEnrollmentOffer ? "Agora não" : "Fechar"}
                    </Button>
                  )}
                </div>
              </RevealItem>
            </RevealGroup>
          </div>
        </DialogContent>
      </Dialog>
    </PasskeyManagerContext.Provider>
  )
}
