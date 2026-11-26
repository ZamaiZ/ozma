# OZMA — Vital | Especificação de cores para shadcn/ui

**Versão:** 1.0 · **Status:** referência de implementação · **Idioma:** pt-BR

## 1. Objetivo e escopo

Aplicar a identidade Vital ao aplicativo Ozma por meio do sistema semântico nativo de shadcn/ui, com Tailwind CSS v4. A marca une potência (Otzma), corpo e acúmulo (Soma) e desenvolvimento (Akme). O produto começa com treinos e evolui para nutrição, sono, hidratação e saúde.

Esta especificação é normativa para cores e estados visuais, não para redesenho de layout. Preservar a biblioteca, variantes CVA, primitivas Radix/Base UI existentes, acessibilidade, responsividade, animações e comportamento. Não trocar de preset ou reinstalar componentes apenas para tematizar. Não introduzir dependências desnecessárias.

## 2. Princípios

- Verde mineral é a ação principal no claro; lima é a ação principal no escuro. A mesma identidade não exige o mesmo valor de primary em ambos os temas.
- Fundos neutros esverdeados predominam; lima é reservado a destaques e ações. Não pintar todos os cards de verde.
- Texto sobre lima sempre escuro. Branco sobre lima é proibido.
- Usar tokens semânticos; nunca espalhar hex, `green-*`, `lime-*`, `zinc-*`, `bg-white` ou `text-black` nas telas.
- Cores de status e domínios são independentes da marca. Não representar sucesso, erro ou série de gráfico exclusivamente por cor.
- Bordas decorativas suaves; bordas de controles com contraste perceptível. Sem gradientes ou sombras coloridas por padrão.

## 3. Paleta e tokens

Valores HEX completos, em sRGB, válidos diretamente em CSS e Tailwind v4. Não envolver em `hsl()` ou `oklch()`. Mantemos as cores Vital previamente escolhidas; tokens ausentes foram definidos nesta especificação. A cor de input é deliberadamente mais forte que border; a cor de texto muted e a de nutrição no claro foram escurecidas para melhorar contraste.

| Token CSS | Claro | Escuro |
|---|---|---|
| `--background` | `#F5F7F2` | `#101512` |
| `--foreground` | `#142019` | `#E9F2E9` |
| `--card` | `#FFFFFF` | `#1C2520` |
| `--card-foreground` | `#142019` | `#E9F2E9` |
| `--popover` | `#FFFFFF` | `#1C2520` |
| `--popover-foreground` | `#142019` | `#E9F2E9` |
| `--primary` | `#315B40` | `#C5F36B` |
| `--primary-foreground` | `#FFFFFF` | `#101512` |
| `--secondary` | `#DDE7D8` | `#26352C` |
| `--secondary-foreground` | `#244531` | `#E9F2E9` |
| `--muted` | `#EDF1E9` | `#222D26` |
| `--muted-foreground` | `#626F64` | `#9EADA2` |
| `--accent` | `#C5F36B` | `#35492B` |
| `--accent-foreground` | `#142019` | `#E9F2E9` |
| `--destructive` | `#B42335` | `#FF8290` |
| `--destructive-foreground` | `#FFFFFF` | `#101512` |
| `--border` | `#DCE5D8` | `#303D34` |
| `--input` | `#7C8B7D` | `#748679` |
| `--ring` | `#315B40` | `#C5F36B` |
| `--chart-1` | `#557A27` | `#C5F36B` |
| `--chart-2` | `#A65917` | `#FFB86C` |
| `--chart-3` | `#7058BE` | `#A99AFF` |
| `--chart-4` | `#247CA6` | `#65C7F0` |
| `--chart-5` | `#B74958` | `#FF8290` |
| `--sidebar` | `#EDF1E9` | `#101512` |
| `--sidebar-foreground` | `#142019` | `#E9F2E9` |
| `--sidebar-primary` | `#315B40` | `#C5F36B` |
| `--sidebar-primary-foreground` | `#FFFFFF` | `#101512` |
| `--sidebar-accent` | `#DDE7D8` | `#26352C` |
| `--sidebar-accent-foreground` | `#244531` | `#E9F2E9` |
| `--sidebar-border` | `#DCE5D8` | `#303D34` |
| `--sidebar-ring` | `#315B40` | `#C5F36B` |
| `--brand-lime` | `#C5F36B` | `#C5F36B` |
| `--brand-mineral` | `#315B40` | `#315B40` |
| `--success` | `#315B40` | `#9BD28C` |
| `--success-foreground` | `#FFFFFF` | `#101512` |
| `--success-surface` | `#DDE7D8` | `#263B2B` |
| `--success-text` | `#244531` | `#BCE9AF` |
| `--warning` | `#9A570D` | `#FFB86C` |
| `--warning-foreground` | `#FFFFFF` | `#101512` |
| `--warning-surface` | `#FFF0D5` | `#422E1B` |
| `--warning-text` | `#75400B` | `#FFD39B` |
| `--info` | `#176B8A` | `#65C7F0` |
| `--info-foreground` | `#FFFFFF` | `#101512` |
| `--info-surface` | `#E0F1F7` | `#203744` |
| `--info-text` | `#15556D` | `#A1DDF5` |
| `--danger-surface` | `#FCE7E8` | `#46272D` |
| `--danger-text` | `#9C2434` | `#FFB3BC` |
| `--control-surface` | `#FFFFFF` | `#1C2520` |
| `--selected` | `#DDE7D8` | `#35492B` |
| `--selected-foreground` | `#244531` | `#E9F2E9` |

## 4. Implementação

### 4.1 Configuração

No `components.json`, preservar os demais campos e garantir `tailwind.cssVariables: true`, `tailwind.config: ""` (v4), e `tailwind.css` apontando para o arquivo global real, por exemplo `app/globals.css`. Em projeto já inicializado, não alterar `baseColor` ou `style` para tentar aplicar a marca. Em projeto novo, inicializar shadcn pelo CLI e então substituir os tokens gerados. Usar pnpm.

### 4.2 CSS global

Preservar imports existentes (`@import "tailwindcss";`, e, quando instalados, `tw-animate-css` e `shadcn/tailwind.css`). Não duplicar diretivas, blocos `:root`, `.dark`, mapeamentos ou regras base. Mesclar o trecho a seguir ao CSS existente, mantendo tokens de fontes e outras extensões não relacionadas. Se o preset usa tokens adicionais, inventariá-los e mapear semanticamente. Não substituir o arquivo inteiro sem revisão.

```css
/* Preserve os imports gerados pelo CLI, antes destas diretivas. */
@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-brand-lime: var(--brand-lime);
  --color-brand-mineral: var(--brand-mineral);
  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-success-surface: var(--success-surface);
  --color-success-text: var(--success-text);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-warning-surface: var(--warning-surface);
  --color-warning-text: var(--warning-text);
  --color-info: var(--info);
  --color-info-foreground: var(--info-foreground);
  --color-info-surface: var(--info-surface);
  --color-info-text: var(--info-text);
  --color-danger-surface: var(--danger-surface);
  --color-danger-text: var(--danger-text);
  --color-control-surface: var(--control-surface);
  --color-selected: var(--selected);
  --color-selected-foreground: var(--selected-foreground);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --radius-2xl: calc(var(--radius) + 8px);
  --radius-3xl: calc(var(--radius) + 12px);
  --radius-4xl: calc(var(--radius) + 16px);
}

:root {
  color-scheme: light;
  --radius: 0.625rem;
  --background: #F5F7F2;
  --foreground: #142019;
  --card: #FFFFFF;
  --card-foreground: #142019;
  --popover: #FFFFFF;
  --popover-foreground: #142019;
  --primary: #315B40;
  --primary-foreground: #FFFFFF;
  --secondary: #DDE7D8;
  --secondary-foreground: #244531;
  --muted: #EDF1E9;
  --muted-foreground: #626F64;
  --accent: #C5F36B;
  --accent-foreground: #142019;
  --destructive: #B42335;
  --destructive-foreground: #FFFFFF;
  --border: #DCE5D8;
  --input: #7C8B7D;
  --ring: #315B40;
  --chart-1: #557A27;
  --chart-2: #A65917;
  --chart-3: #7058BE;
  --chart-4: #247CA6;
  --chart-5: #B74958;
  --sidebar: #EDF1E9;
  --sidebar-foreground: #142019;
  --sidebar-primary: #315B40;
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: #DDE7D8;
  --sidebar-accent-foreground: #244531;
  --sidebar-border: #DCE5D8;
  --sidebar-ring: #315B40;
  --brand-lime: #C5F36B;
  --brand-mineral: #315B40;
  --success: #315B40;
  --success-foreground: #FFFFFF;
  --success-surface: #DDE7D8;
  --success-text: #244531;
  --warning: #9A570D;
  --warning-foreground: #FFFFFF;
  --warning-surface: #FFF0D5;
  --warning-text: #75400B;
  --info: #176B8A;
  --info-foreground: #FFFFFF;
  --info-surface: #E0F1F7;
  --info-text: #15556D;
  --danger-surface: #FCE7E8;
  --danger-text: #9C2434;
  --control-surface: #FFFFFF;
  --selected: #DDE7D8;
  --selected-foreground: #244531;
}

.dark {
  color-scheme: dark;
  --background: #101512;
  --foreground: #E9F2E9;
  --card: #1C2520;
  --card-foreground: #E9F2E9;
  --popover: #1C2520;
  --popover-foreground: #E9F2E9;
  --primary: #C5F36B;
  --primary-foreground: #101512;
  --secondary: #26352C;
  --secondary-foreground: #E9F2E9;
  --muted: #222D26;
  --muted-foreground: #9EADA2;
  --accent: #35492B;
  --accent-foreground: #E9F2E9;
  --destructive: #FF8290;
  --destructive-foreground: #101512;
  --border: #303D34;
  --input: #748679;
  --ring: #C5F36B;
  --chart-1: #C5F36B;
  --chart-2: #FFB86C;
  --chart-3: #A99AFF;
  --chart-4: #65C7F0;
  --chart-5: #FF8290;
  --sidebar: #101512;
  --sidebar-foreground: #E9F2E9;
  --sidebar-primary: #C5F36B;
  --sidebar-primary-foreground: #101512;
  --sidebar-accent: #26352C;
  --sidebar-accent-foreground: #E9F2E9;
  --sidebar-border: #303D34;
  --sidebar-ring: #C5F36B;
  --brand-lime: #C5F36B;
  --brand-mineral: #315B40;
  --success: #9BD28C;
  --success-foreground: #101512;
  --success-surface: #263B2B;
  --success-text: #BCE9AF;
  --warning: #FFB86C;
  --warning-foreground: #101512;
  --warning-surface: #422E1B;
  --warning-text: #FFD39B;
  --info: #65C7F0;
  --info-foreground: #101512;
  --info-surface: #203744;
  --info-text: #A1DDF5;
  --danger-surface: #46272D;
  --danger-text: #FFB3BC;
  --control-surface: #1C2520;
  --selected: #35492B;
  --selected-foreground: #E9F2E9;
  /* O raio é herdado de :root. */
}

@layer base {
  * { @apply border-border; }
  body { @apply bg-background text-foreground; }
}
```

### 4.3 Tema e persistência (Next.js, se adotado)

Usar `next-themes` se já disponível, ou instalar `pnpm add next-themes` se necessário. Um único provider na raiz. Não combinar toggles manuais de classe com outro gerenciador. Se o projeto não for Next.js, implementar o mesmo contrato `.dark` com o provider existente.

```tsx
// components/theme-provider.tsx
"use client"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import type { ComponentProps } from "react"

export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>
}
```

```tsx
// No layout existente: preservar metadata, fontes e providers.
<html lang="pt-BR" suppressHydrationWarning>
  <body>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </ThemeProvider>
  </body>
</html>
```

O seletor deve oferecer Claro, Escuro e Sistema, com `setTheme('light' | 'dark' | 'system')`. Usar `resolvedTheme` apenas após montagem quando renderizar conteúdo dependente de tema. Preferir CSS para ícones alternativos; evitar flash, divergência de hidratação e persistência duplicada.

## 5. Contratos por componente

As classes abaixo são referências semânticas, não substituições integrais dos componentes. Manter classes estruturais, data attributes, aria, disabled, tamanho, layout e animações do preset instalado. Adaptar seletores de estado à primitiva real (Radix ou Base UI).

| Componente / estado | Aplicação |
|---|---|
| Button default | `bg-primary text-primary-foreground hover:bg-primary/90` |
| Button secondary | `bg-secondary text-secondary-foreground hover:bg-secondary/80` |
| Button outline | `border-input bg-background text-foreground hover:bg-secondary hover:text-secondary-foreground` |
| Button ghost | `hover:bg-secondary hover:text-secondary-foreground` |
| Button link | `text-primary underline-offset-4 hover:underline` |
| Button destructive | `bg-destructive text-destructive-foreground`; revisar presets que fixam texto branco |
| Badge default / secondary | Pares primary / secondary; não usar lima em todas as etiquetas |
| Badge outline | `border-input text-foreground` |
| Card | `bg-card text-card-foreground border-border`; sombra discreta opcional |
| Input, Textarea | `bg-control-surface text-foreground border-input placeholder:text-muted-foreground` |
| Select, Combobox, Native Select | Mesmos tokens de input; menu `bg-popover text-popover-foreground` |
| Checkbox, Radio Group, Switch | Desmarcado `border-input`; marcado `bg-primary text-primary-foreground border-primary`; thumb do switch deve contrastar com track |
| Slider | Track `bg-secondary`; range `bg-primary`; thumb com borda contrastante e foco |
| Progress | Track `bg-secondary`; indicador `bg-primary` |
| Tabs, Toggle, Toggle Group | Lista `bg-muted`; seleção `bg-selected text-selected-foreground`, indicador visível; inativo `text-muted-foreground` |
| Dropdown Menu, Context Menu, Menubar, Command | Popover e foreground correspondentes; item focado `bg-accent text-accent-foreground`; destrutivo `text-danger-text` ou token validado |
| Popover, Hover Card | `bg-popover text-popover-foreground border-border` |
| Tooltip | `bg-foreground text-background` (inversão semântica) |
| Dialog, Alert Dialog, Sheet, Drawer | `bg-background text-foreground border-border`; overlay `bg-black/50` como exceção estrutural do preset |
| Table, Data Table | Cabeçalho muted-foreground, divisórias border, hover muted, seleção selected; manter ordenação e foco |
| Accordion, Collapsible | `text-foreground` e border; hover secondary quando apropriado |
| Navigation Menu, Breadcrumb, Pagination | Inativos muted-foreground; item atual foreground/primary com indicador além da cor |
| Sidebar | Tokens sidebar-*; CTA sidebar-primary; item ativo sidebar-accent com indicador e peso |
| Calendar, Date Picker | Dia selecionado primary/primary-foreground; hoje com contorno, intervalo secondary/secondary-foreground |
| Input OTP | Bordas input, foco ring, erro destructive/danger-text |
| Alert, Toast/Sonner | Tokens de superfície e texto de status da seção 6; respeitar ícones e descrição |
| Skeleton, Spinner | Skeleton muted ou secondary; spinner currentColor; não usar lima em toda a tela |
| Avatar, Separator, Scroll Area | Fallback muted/muted-foreground; separator border; thumb contrastante quando necessário |
| Command empty, Empty, Field | Texto principal foreground, descrição muted-foreground, ação primary |
| Chart | chart-1..5 e tokens semânticos; ver seção 7 |

### 5.1 Estados obrigatórios

- Default: pares de superfície/texto. Hover: preferência por `secondary` em controles neutros; em CTA primary, opacidade moderada apenas após testar contraste composto com fundo real. Pressed: manter feedback visual e sem alterar a semântica.
- Focus-visible: manter comportamento do preset, com `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background` quando aplicável. Não remover outline sem alternativa. Para controles dentro de superfícies diferentes, ajustar offset à superfície real. Não usar somente `ring-ring/50` se o contraste resultante for insuficiente.
- Disabled: manter `disabled:pointer-events-none disabled:opacity-50` ou equivalente acessível do preset. Disabled não deve parecer selecionável; preservar rótulo. Não aplicar a disabled a informações somente leitura.
- Invalid: `aria-invalid:border-destructive` e mensagem explícita `text-danger-text`; manter foco visível. Não depender de vermelho isolado.
- Selected: usar selected/selected-foreground, `aria-selected`, `aria-current`, `aria-pressed` ou data attribute apropriado. Acrescentar indicador, ícone ou peso quando necessário.
- Loading: preservar dimensões e rótulo, spinner com currentColor, aria-busy e prevenção de duplo envio quando aplicável.

### 5.2 Exemplo de ajuste mínimo no CVA existente

```tsx
// Fragmento ilustrativo: mesclar somente classes cromáticas nas variantes existentes.
const colorVariants = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  destructive: "bg-destructive text-destructive-foreground",
  outline: "border-input bg-background text-foreground hover:bg-secondary hover:text-secondary-foreground",
  ghost: "hover:bg-secondary hover:text-secondary-foreground",
  link: "text-primary underline-offset-4 hover:underline",
}
```

Não criar uma segunda biblioteca de componentes para este fim. Ajustar somente variantes que não consomem corretamente os tokens.

## 6. Status e feedback

| Estado | Fundo discreto | Texto/ícone | Fundo sólido | Texto sólido |
|---|---|---|---|---|
| Sucesso | success-surface | success-text | success | success-foreground |
| Atenção | warning-surface | warning-text | warning | warning-foreground |
| Informação | info-surface | info-text | info | info-foreground |
| Erro | danger-surface | danger-text | destructive | destructive-foreground |

Usar status discretos para banners, mensagens de validação e badges; fundos sólidos para situações que requerem ênfase. Avisos clínicos não devem depender apenas da cor. Não interpretar métricas de saúde como diagnósticos.

```tsx
<div role="status" className="rounded-lg bg-success-surface p-3 text-success-text">
  Treino registrado com sucesso.
</div>
```

## 7. Gráficos e domínios

| Domínio | Token | Claro | Escuro |
|---|---|---|---|
| Treinamento | `chart-1` | `#557A27` | `#C5F36B` |
| Nutrição | `chart-2` | `#A65917` | `#FFB86C` |
| Sono e recuperação | `chart-3` | `#7058BE` | `#A99AFF` |
| Hidratação | `chart-4` | `#247CA6` | `#65C7F0` |
| Saúde e biometria | `chart-5` | `#B74958` | `#FF8290` |


Esses tokens representam domínios quando eles estão presentes. Em gráficos de múltiplas séries no mesmo domínio, usar também traços, marcadores, rótulos e legenda; não reutilizar cores com significados incompatíveis. Para gráficos de progresso de um único domínio, usar sua cor ou primary. Não usar cores de chart como texto pequeno sem validar contraste. Eixos e legendas usam muted-foreground; grid decorativo border.

```tsx
import type { ChartConfig } from "@/components/ui/chart"

export const chartConfig = {
  training: { label: "Treino", color: "var(--chart-1)" },
  nutrition: { label: "Nutrição", color: "var(--chart-2)" },
  sleep: { label: "Sono", color: "var(--chart-3)" },
  hydration: { label: "Hidratação", color: "var(--chart-4)" },
  health: { label: "Saúde", color: "var(--chart-5)" },
} satisfies ChartConfig
```

Dentro de `ChartContainer` do shadcn, usar `fill="var(--color-training)"` ou `stroke="var(--color-training)"` conforme a série. Não usar `hsl(var(--chart-1))` pois o token já é HEX completo. Disponibilizar resumo textual ou tabela de dados para gráficos relevantes.

## 8. Acessibilidade e contraste

Meta WCAG 2.2 AA: 4,5:1 para texto normal; 3:1 para texto grande e elementos visuais essenciais de controles. Bordas puramente decorativas não precisam cumprir o contraste de controles. Não confundir contrastes de tokens sólidos com os contrastes efetivos de hover, transparências, overlays e composição.

Auditoria calculada para os pares abaixo (sRGB, luminância relativa WCAG, arredondamento a duas casas):

| Par | Claro | Escuro | Mínimo |
|---|---:|---:|---:|
| background / foreground | 15.57:1 | 16.12:1 | 4.5:1 |
| card / card-foreground | 16.79:1 | 13.74:1 | 4.5:1 |
| popover / popover-foreground | 16.79:1 | 13.74:1 | 4.5:1 |
| primary / primary-foreground | 7.77:1 | 14.42:1 | 4.5:1 |
| secondary / secondary-foreground | 8.37:1 | 11.27:1 | 4.5:1 |
| muted / muted-foreground | 4.62:1 | 6.08:1 | 4.5:1 |
| background / muted-foreground | 4.90:1 | 7.87:1 | 4.5:1 |
| card / muted-foreground | 5.28:1 | 6.71:1 | 4.5:1 |
| accent / accent-foreground | 13.12:1 | 8.57:1 | 4.5:1 |
| destructive / destructive-foreground | 6.50:1 | 7.77:1 | 4.5:1 |
| sidebar / sidebar-foreground | 14.68:1 | 16.12:1 | 4.5:1 |
| sidebar-primary / sidebar-primary-foreground | 7.77:1 | 14.42:1 | 4.5:1 |
| sidebar-accent / sidebar-accent-foreground | 8.37:1 | 11.27:1 | 4.5:1 |
| success / success-foreground | 7.77:1 | 10.54:1 | 4.5:1 |
| success-surface / success-text | 8.37:1 | 8.84:1 | 4.5:1 |
| warning / warning-foreground | 5.61:1 | 10.83:1 | 4.5:1 |
| warning-surface / warning-text | 7.49:1 | 9.18:1 | 4.5:1 |
| info / info-foreground | 5.99:1 | 9.65:1 | 4.5:1 |
| info-surface / info-text | 7.09:1 | 8.38:1 | 4.5:1 |
| danger-surface / danger-text | 6.53:1 | 7.82:1 | 4.5:1 |
| selected / selected-foreground | 8.37:1 | 8.57:1 | 4.5:1 |
| control-surface / foreground | 16.79:1 | 13.74:1 | 4.5:1 |
| control-surface / input | 3.59:1 | 4.07:1 | 3:1 |
| background / ring | 7.21:1 | 14.42:1 | 3:1 |
| card / ring | 7.77:1 | 12.29:1 | 3:1 |


Verificar contraste dos estados reais em navegador, inclusive hover, focus, selected, erro, gráficos, tooltips, controles mobile e portais. Usar axe/Lighthouse como apoio, não como substituto da inspeção manual. A auditoria de pares não certifica conformidade de toda a aplicação.

## 9. Processo de implementação e critérios de aceite

1. Identificar a versão/preset do shadcn, CSS global e provider existentes; registrar componentes e tokens adicionais.
2. Aplicar os tokens globais e preservar imports, fontes e regras não relacionadas. Evitar duplicações.
3. Revisar `components/ui`, layouts e módulos para localizar cores fixas. Buscar, por exemplo, `bg-white`, `text-black`, `text-white`, `green-`, `lime-`, `zinc-`, `dark:`, `#[0-9a-fA-F]{3,8}` e `hsl(var(`. Revisar cada ocorrência; não substituir cegamente imagens, logos, overlays ou cores semânticas legítimas.
4. Corrigir pares incompatíveis (especialmente destructive, outline, placeholders e checkbox/switch). Testar contraste composto de estados.
5. Montar página de showcase de componentes para claro e escuro com estados normais, hover, focus, pressed, disabled, invalid, selected, loading e empty.
6. Testar formulários, dialogs/portais, sidebar, gráficos, toasts e layouts mobile. Tema Sistema acompanha o SO; escolha manual persiste ao recarregar sem flash perceptível.
7. Executar lint, typecheck, build e testes disponíveis; não aceitar regressões de comportamento, layout, responsividade ou acessibilidade.
8. Entregar resumo dos arquivos alterados, decisões adicionais, exceções e verificações realmente executadas.

### Definition of done

- [ ] Tokens centralizados; sem cores de marca hardcoded em telas.
- [ ] Todos os componentes instalados usam pares semânticos coerentes.
- [ ] Claro/escuro/sistema funcionam e persistem.
- [ ] Contrastes dos estados reais avaliados; foco visível por teclado.
- [ ] Gráficos e status distinguíveis sem depender somente de cor.
- [ ] Nenhuma regressão visual ou funcional conhecida; build e testes aprovados.

## 10. Limites e decisões assumidas

- Stack de referência: Tailwind v4 + shadcn/ui; exemplo de provider para Next.js. Nenhum repositório foi fornecido, portanto o preset, componentes instalados e caminhos reais ainda precisam ser confirmados.
- Raio base de 10px é uma proposta para instalações novas; preservar o raio existente se a tarefa for exclusivamente cromática.
- Cores de status, popovers, sidebar, input e foregrounds complementares foram propostas para completar a paleta Vital; não são decisões prévias do usuário.
- O CSS é uma base de integração; não foi compilado nem renderizado em um projeto real. A auditoria acima verifica apenas pares sólidos definidos nesta especificação.

## Referências oficiais

- https://ui.shadcn.com/docs/theming
- https://ui.shadcn.com/docs/tailwind-v4
- https://ui.shadcn.com/docs/components-json
- https://ui.shadcn.com/docs/components/radix/sidebar
- https://ui.shadcn.com/docs/components/base/chart
- https://www.w3.org/TR/WCAG22/
