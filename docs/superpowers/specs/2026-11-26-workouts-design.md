# Treinos — design aprovado

## Objetivo

Adicionar uma experiência mobile-first para que qualquer conta autenticada monte e mantenha sua própria biblioteca privada de treinos. A tela de Início permanece separada. A execução, cargas, descanso e histórico ficam fora desta etapa.

## Produto e interface

- O caminho visível é `/workouts`; o rótulo da navegação é “Treinos”. A biblioteca lista fichas próprias; `/workouts/new` cria e `/workouts/[id]` edita.
- O editor é contínuo. No desktop, o catálogo de exercícios fica ao lado da composição; no mobile, abre numa gaveta. A seleção aceita vários exercícios, busca e filtro por grupo muscular, e permite ordenar/remover exercícios.
- Fichas começam sem exercícios ou blocos pré-preenchidos. Cada bloco tem tipo Aquecimento, Execução ou Trabalho, quantidade, faixa de repetições e RIR opcional 0, 1 ou 2. RIR 0 significa falha.
- Salvar exige nome, ao menos um exercício e ao menos um bloco válido por exercício. Séries e repetições são recomendações da ficha.
- O seletor usa exercícios e grupos ativos. Se um exercício de uma ficha for inativado, a ficha continua consultável, mas alterações não podem ser salvas até remover/substituir o exercício. A exclusão permanente do exercício é bloqueada enquanto houver referência.
- Mídias usam miniatura sob demanda; tocar abre a mídia. Não há autoplay.

## Dados, segurança e arquitetura

- A feature `workouts` segue `presentation → application ← infrastructure`; `app/` compõe os adapters e valida as bordas.
- Treinos, itens e blocos são persistidos com RLS por proprietário. O salvamento dos itens aninhados é transacional e a identidade vem de `auth.uid()`.
- Um leitor autenticado próprio retorna exercícios ativos e URLs protegidas para miniaturas/mídias. A API administrativa do catálogo mantém seu requisito de administrador.
- A sidebar e o dock mantêm o formato atual. Diretrizes e arquitetura passam a diferenciar páginas administrativas lineares de experiências de produto, sem abandonar os tokens, componentes, identidade Ozma ou motion compartilhado.

## Restrições

- Não criar nem executar testes, nem executar `git`, `typecheck`, `build` ou `lint`, conforme `AGENTS.md`.
- Usar a documentação local do Next 16.4.6 para APIs de páginas e Route Handlers.

## Referências

- [Naturals Club](https://naturals.club/pt/mobile-app): treino individualizado, vídeos e acompanhamento.
- [Hevy — criação de rotinas](https://help.hevyapp.com/hc/en-us/articles/34953606698903-Build-a-Workout-Program-Create-Organize-Routines): nome, exercícios, séries e faixa de repetições.
- [Hevy — tipos de série](https://help.hevyapp.com/hc/en-us/articles/34896293707927-Set-Types-in-Hevy-Explained-Drop-Sets-Warm-Up-Sets-and-More): aquecimento e trabalho por tipo de série.
