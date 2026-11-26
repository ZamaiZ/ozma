# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button";
```

## Supabase local (Ozma e Tavvi)

O Docker Desktop está configurado para iniciar quando esta conta entrar no Windows. Os containers usam a política `unless-stopped` e voltam quando o Docker inicia, desde que o projeto não tenha sido parado manualmente.

| Projeto | Studio | API | Banco | Caixa de e-mail | Analytics |
| --- | --- | --- | --- | --- | --- |
| Ozma | <http://127.0.0.1:45423> | <http://127.0.0.1:45421> | `127.0.0.1:45422` | <http://127.0.0.1:45424> | Desativado |
| Tavvi | <http://127.0.0.1:54323> | <http://127.0.0.1:54321> | `127.0.0.1:54322` | <http://127.0.0.1:54324> | <http://127.0.0.1:54327> |

Para subir ou parar manualmente um projeto, execute os comandos no PowerShell. `stop` preserva os volumes por padrão.

```powershell
# Ozma
Set-Location 'C:\Users\Eduardo Zamai\Documents\ozma'
npx --yes supabase start
npx --yes supabase stop

# Tavvi
Set-Location 'C:\Users\Eduardo Zamai\Documents\tavvi-app'
npx --yes supabase start
npx --yes supabase stop
```

Para iniciar ambos manualmente, execute `npx --yes supabase start` em cada pasta. Não use `--all` para parar um único projeto, nem `--no-backup` se quiser manter os dados locais.

Depois de um `supabase start`, reaplique a política ao Edge Runtime se o CLI tiver recriado esses containers:

```powershell
docker update --restart unless-stopped supabase_edge_runtime_ozma supabase_edge_runtime_tavvi-app
```

No Ozma, as portas `45420–45425` ficam fora da faixa dinâmica TCP do Windows e das faixas excluídas verificadas. O bloco anterior `55420–55425` falhava porque o Windows exclui `55400–55499`.

**Estado conhecido do Tavvi:** Studio, API, banco e Analytics respondem. O container Vector reinicia porque não consegue alcançar `host.docker.internal:2375`; a ingestão de logs pode ficar indisponível. Não habilite a API Docker sem TLS para contornar isso.
