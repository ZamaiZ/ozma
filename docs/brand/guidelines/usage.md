# Uso no projeto

Os arquivos exportados ficam em `public/brand` e são servidos sob `/brand/`. Preserve os nomes e as variantes do catálogo ao adicionar referências. Para uso em componentes React, importe de `@/components/brand`; `theme="auto"` respeita os overrides `--ozma-brandmark` e `--ozma-wordmark` quando definidos, e usa `--primary` e `--foreground` como fallback do tema Vital.

Use o lockup horizontal em autenticação e cabeçalhos, o brandmark em navegação compacta e a composição vertical em contextos centralizados. Use o wordmark isolado quando o símbolo já estiver presente. Preserve a proporção, a área de proteção e as demais regras em `brand-spec.md`.

O `app/layout.tsx` aponta para os favicons e o ícone Apple oficiais em `public/brand`. O `app/manifest.ts` usa os PNGs escuros de 192 e 512 px; declare `purpose: "any"` e `purpose: "maskable"` em entradas separadas. As variantes light e lime e os exports de alta resolução permanecem disponíveis no catálogo. Não use os PNGs de 4096 px na navegação normal.
