"use client"

import { useState, type ComponentProps } from "react"
import { LuEye, LuEyeOff } from "react-icons/lu"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type"> & {
  id: string
  autoComplete: string
}

export function PasswordInput({ className, id, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-password-input">
      <Input
        {...props}
        id={id}
        type={visible ? "text" : "password"}
        className={className}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="auth-password-input__toggle"
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
      </Button>
    </div>
  )
}
