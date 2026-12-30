# Ozma

App pessoal de treino e rotina. React + Vite no navegador, Supabase (banco, contas e tempo real) e Vercel.

## Rodar no computador

Precisa de Node 22.18 ou mais novo, pnpm 10 e Docker ligado.

```powershell
pnpm install
```

```powershell
pnpm exec supabase start
```

Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com a saída de `pnpm exec supabase status`.

```powershell
pnpm dev
```

O app abre em http://localhost:5173. A primeira conta criada em `/registro` é a administradora. Os e-mails de teste chegam em http://127.0.0.1:57324.

## Comandos

| Comando | O que faz |
| --- | --- |
| `pnpm test` | testes de domínio e regras de arquitetura |
| `pnpm test:db` | testes do banco (precisa do Supabase local) |
| `pnpm build` | confere os tipos, gera `dist/` e barra se o JavaScript inicial passar de 180 kB |
| `pnpm exec supabase db reset` | recria o banco local pelas migrations |
| `node tools/build-icons.ts` | gera de novo os ícones do app |
| `node tools/build-body.ts` | gera de novo as imagens e o modelo 3D da figura do corpo (veja abaixo) |

## Figura do corpo

A figura sai de três modelos do Z-Anatomy, que não entram no repositório: `MuscularSystem100.fbx` (músculos), `SkeletalSystem100.fbx` (ossos) e `Regions of human body100.fbx` (a forma da cabeça). Baixe-os de [Z-Anatomy](https://github.com/Z-Anatomy/Unity-app_Z-Anatomy) (branch `PC-Version`, pasta `Resources/Models/FBX`) e passe os três caminhos:

```powershell
node --max-old-space-size=8192 tools/build-body.ts C:/caminho/MuscularSystem100.fbx C:/caminho/SkeletalSystem100.fbx "C:/caminho/Regions of human body100.fbx"
```

A ferramenta grava, da mesma geometria, o modelo 3D (`public/img/body3d/`, índice em `src/shared/lib/body3d/index.json`) e as imagens paradas e miniaturas (`public/img/body/`, índice em `src/shared/lib/body/index.json`).

A lista de músculos está em `src/shared/lib/muscles.ts`; a posição de cada um é o número dele no mapa, então mudar a ordem pede gerar de novo. Os créditos e as licenças estão em `public/img/body/LICENSE.txt`, `public/img/body3d/LICENSE.txt` e em **Conta → Créditos**.

## Como o código se organiza

`src/features/<assunto>/` tem quatro camadas, e a dependência só aponta para dentro:

| Camada | O que tem | Pode usar |
| --- | --- | --- |
| `domain` | regras puras; recebe o tempo como parâmetro | `shared/lib` |
| `application` | portas (interfaces) do que o app precisa | `domain` |
| `infrastructure` | as portas implementadas com Supabase | o de cima e pacotes |
| `presentation` | telas | `domain`, `application`, `shared` |

`src/shared/` é o que não sabe nada do assunto; `src/app/` monta tudo. O teste `tests/arch` falha se uma camada importar o que não pode.

## Publicar

Veja [docs/DEPLOY.md](docs/DEPLOY.md). O desenho do produto está em [docs/superpowers/specs](docs/superpowers/specs/).
