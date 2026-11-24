"use client"

import { useTheme } from "next-themes"
import { FaDesktop, FaMoon, FaSun } from "react-icons/fa6"

import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { InputGroupAddon } from "@/components/ui/input-group"

const themeOptions = [
  { value: "light", label: "Claro", icon: FaSun },
  { value: "dark", label: "Escuro", icon: FaMoon },
  { value: "system", label: "Sistema", icon: FaDesktop },
] as const

export function ThemeSelector() {
  const { theme, setTheme } = useTheme()
  const currentTheme =
    themeOptions.find((option) => option.value === theme) ?? themeOptions[2]
  const CurrentThemeIcon = currentTheme.icon

  return (
    <div className="flex w-44 flex-col gap-1.5 text-sm">
      <label htmlFor="theme-selector" className="font-medium text-foreground">
        Tema
      </label>
      <Combobox
        items={themeOptions.map((option) => option.value)}
        value={currentTheme.value}
        itemToStringLabel={(value) =>
          themeOptions.find((option) => option.value === value)?.label ?? value
        }
        onValueChange={(value) => {
          if (value) setTheme(value)
        }}
      >
        <ComboboxInput
          id="theme-selector"
          aria-label="Tema de exibição"
          showTrigger
          triggerAriaLabel="Abrir opções de tema"
        >
          <InputGroupAddon align="inline-start">
            <CurrentThemeIcon aria-hidden="true" />
          </InputGroupAddon>
        </ComboboxInput>
        <ComboboxContent>
          <ComboboxList>
            {themeOptions.map((option) => {
              const OptionIcon = option.icon

              return (
                <ComboboxItem key={option.value} value={option.value}>
                  <OptionIcon aria-hidden="true" />
                  <span>{option.label}</span>
                </ComboboxItem>
              )
            })}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
