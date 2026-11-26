"use client"

import { useState, type ComponentProps } from "react"
import { FaEye, FaEyeSlash, FaLock } from "react-icons/fa6"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

type PasswordInputProps =
  Omit<ComponentProps<typeof InputGroupInput>, "type"> & {
    id: string
    autoComplete: string
  }

export function PasswordInput({ className, id, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <InputGroup className="auth-input-group">
      <InputGroupAddon
        className="auth-input-group__start"
        aria-hidden="true"
      >
        <FaLock className="auth-input-group__icon" />
      </InputGroupAddon>
      <InputGroupInput
        {...props}
        id={id}
        type={visible ? "text" : "password"}
        className={className}
      />
      <InputGroupAddon
        align="inline-end"
        className="auth-input-group__end"
      >
        <InputGroupButton
          type="button"
          variant="ghost"
          size="icon-sm"
          className="auth-password-input__toggle"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? (
            <FaEyeSlash aria-hidden="true" />
          ) : (
            <FaEye aria-hidden="true" />
          )}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
