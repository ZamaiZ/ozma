# Corpo em 3D: documento de desenho

Data: 30/12/2026 · Status: aprovado em 30/12/2026

Referências:

- [Treino e mapa muscular](2026-12-29-treino-design.md). Este documento muda três pontos dele: o "modelo 3D que gira no aparelho" deixa de estar fora do escopo (seção 3), a figura passa de imagens para 3D (seções 6 e 8) e entra a fatia **1b · Figura em 3D** antes das Fichas (seção 14). O restante continua valendo.
- Protótipo aprovado em 30/12: <https://claude.ai/artifact/GvvEj81kABP3XWrMBZfDyc> (página privada). Código em `../mockups/corpo-3d/`, fora do git. É descartável: serve de referência, não vai para o app como está.

## 1. Intenção

A figura publicada na fatia 1 foi reprovada no rosto (assustador) e no contorno preto do destaque, e não gira de verdade. Você quer um corpo em 3D, que gire e aproxime no dedo, anatomicamente fiel, todo de músculo (rosto incluído), bonito, leve e sempre disponível sem espera.

## 2. Objetivos

- Girar, aproximar e tocar nos músculos em 3D na tela Músculos.
- Os 42 músculos da lista, superficiais e profundos, frente, lados e costas.
- Rosto coerente com o corpo: só músculo, todos os músculos da face que ficam à vista, olhos e boca fechados, sem sobrancelha nem pele.
- Baixar o modelo uma vez e abrir do aparelho nas vezes seguintes.
- A mesma figura em todo o app: miniaturas e imagem de reserva saem do mesmo modelo.
- Nenhum quilobyte a mais no JavaScript inicial além do mínimo para pedir o download em segundo plano.

## 3. Fora do escopo

Selecionar músculos do rosto (não são de treino); animação de exercício; modelo feminino; editar a anatomia pela interface; 3D nas miniaturas de listas; teste no iPhone. Navegadores sem WebGL2 veem a imagem parada.

## 4. O que seria fracasso

- Rosto estranho, contorno duro no destaque ou músculo no lugar errado.
- Esperar o modelo carregar toda vez que entra na tela.
- Girar travando no seu celular.
- A página parar de rolar quando o dedo passa sobre a figura.
- Ficar sem figura nenhuma quando o 3D falha.
- Miniatura mostrando um corpo diferente do 3D.

## 5. Restrições

- As do desenho do Treino: Chrome no Android, 360 px sem rolagem lateral, temas claro e escuro, contraste AA, movimento reduzido, JavaScript inicial até 180 kB (hoje 177,9 kB).
- Modelo com até 2,5 MB transferidos (o do protótipo tem 2,4 MB).
- Sem biblioteca 3D no app.
- A política de segurança atual do site não muda: o modelo vem do próprio domínio.
- Atlas masculino, licença CC BY-SA.

## 6. Abordagens consideradas

| Abordagem | Troca | Decisão |
| --- | --- | --- |
| **A. Desenho próprio em WebGL2** | Cerca de 300 linhas nossas, em um pedaço carregado sob demanda; controle total do visual | **Escolhida**: o protótipo provou que basta |
| B. `three.js` | Menos código de base, mas cerca de 150 kB a mais para recursos que não usamos | Descartada |
| C. Sequência de imagens girando | Sem exigir 3D, mas sem aproximar livre e mais pesada | Descartada |
| D. Manter as imagens | Leve e pronta; é o que você reprovou | Descartada como tela principal; continua nas miniaturas e como reserva |

## 7. A figura

- **Corpo:** o do protótipo aprovado. Cada músculo é uma peça, com tendões e ossos, e fibras desenhadas na direção de cada músculo.
- **Rosto:** a forma vem da superfície da cabeça do atlas (`Regions of human body100.fbx`). Pálpebras fechadas. Os músculos da face são pintados nas posições do atlas, separados por sulcos. As orelhas ficam em tom de músculo, sem fibras. O alto da cabeça é a aponeurose, em creme.
- **Cores:** **Natural** (músculo avermelhado, tendão e osso em creme) é o padrão; **Neutra** (o tom Névoa atual) é a alternativa. A escolha fica guardada no aparelho. Cada uma tem versão clara e escura.
- **Destaque:** só a cor no músculo, sem contorno.
- **Camadas:** superficial e profunda, com as mesmas regras de hoje sobre o que sai na profunda.

## 8. Geração

Uma ferramenta em `tools/` (evolução de `build-body.ts`) lê três arquivos do atlas que não entram no git:

| Arquivo | Tamanho | Para quê |
| --- | --- | --- |
| `MuscularSystem100.fbx` | 37 MB | músculos |
| `SkeletalSystem100.fbx` | 41 MB | ossos |
| `Regions of human body100.fbx` | 4,4 MB | forma da cabeça |

E grava, tudo da mesma geometria, o que entra no git:

- o modelo 3D, um arquivo compactado com o hash no nome, em `public/img/body3d/`, mais um índice em `src/shared/lib/`;
- as quatro vistas paradas e as miniaturas, em `public/img/body/`, já com o rosto novo, dentro do limite atual de 1 MB.

No protótipo: 457 mil triângulos, 2,4 MB, cerca de 2 minutos para gerar. O `three` continua só como dependência de desenvolvimento.

## 9. No app

### 9.1 Onde

| Lugar | Figura |
| --- | --- |
| Tela Músculos | 3D |
| Prévia no editor de exercício, miniaturas do catálogo e da folha do músculo | imagens (regeneradas) |

A prévia das Fichas, na fatia 2, decide na hora dela; o componente 3D aceita as mesmas informações que a figura de hoje (músculos destacados, níveis, enquadramento, toque).

### 9.2 Gestos

No celular, um dedo na horizontal gira; na vertical, a página rola normalmente. Dois dedos aproximam e movem. Um toque escolhe o músculo e abre a folha na hora (tocar num tendão escolhe o músculo dele). No computador, arrastar gira e inclina, e a roda aproxima. Com a figura em foco, as setas do teclado giram.

Continuam os botões **Corpo todo**, **Virar** e **Camada**, mais a escolha de cores. O selo mostra Frente, Lado ou Costas. Virar e enquadrar são animados; com movimento reduzido, trocam na hora. Com a folha aberta, o músculo é centrado na parte que sobra à vista.

### 9.3 Sempre disponível

- Depois do login, com o app parado, o modelo é baixado em segundo plano se ainda não estiver no aparelho. Com a economia de dados do Android ligada, só baixa ao abrir a tela.
- Fica guardado já montado no IndexedDB, identificado pelo hash. Versão nova substitui a antiga. Sair da conta não apaga (não há dado pessoal nele).
- Enquanto não chega, a tela mostra a imagem parada, na mesma cor escolhida, com o aviso "Preparando o 3D…". Quando chega, troca sozinha.
- Depois de baixado, o modelo não precisa de rede. O app inteiro sem rede continua sendo da fatia 3.

### 9.4 Reserva

Sem WebGL2, com falha no download, no armazenamento ou na placa gráfica, a tela usa a figura de imagens, com os mesmos destaques e toques, e oferece **Tentar de novo** quando faz sentido. Sem IndexedDB, o modelo é baixado a cada sessão.

### 9.5 Peso e bateria

O código do 3D é carregado sob demanda. Só desenha quando algo muda. Ao sair da tela, libera a memória da placa gráfica.

## 10. Cores quando há níveis

Onde a figura mostra níveis (miniaturas, editor e, na fatia 4, o mapa de trabalho), a base é sempre **Neutra**, mesmo com Natural escolhido: os tons de nível não se leem sobre músculo vermelho. O visor 3D já recebe um nível por músculo, não só "destacado ou não".

## 11. Erros, estados e testes

- **Unidade:** leitura do formato do modelo, contas de câmera e enquadramento, gesto virando movimento, toque virando músculo, níveis virando cores, decisão de baixar ou não, escolha entre 3D e reserva. Os testes atuais da figura continuam, porque o ambiente de teste não tem WebGL e cai na reserva.
- **Ativos:** os 42 músculos estão no modelo e nas imagens; o modelo não passa de 2,5 MB.
- **Manual no seu Android:** girar, aproximar, tocar, rolar a página sobre a figura, claro e escuro, Natural e Neutra, voltar do celular com a folha aberta, reabrir sem rede o modelo já baixado.

## 12. Entrega e aceite

Fatia **1b · Figura em 3D**, sem migration, publicável sozinha, antes da fatia 2. Aceite, no seu celular:

- com o modelo já baixado, a tela Músculos mostra o 3D em menos de 1 s;
- girar e aproximar sem travar (30 quadros por segundo ou mais);
- os 42 músculos alcançáveis por toque, grupos e lista;
- miniaturas com o mesmo rosto do 3D.

O desempenho no seu aparelho ainda **não foi medido**. Se ficar abaixo do aceite, a saída é gerar um modelo mais leve, com menos triângulos.

Créditos em Conta e um `LICENSE.txt` junto do modelo: BodyParts3D (DBCLS, CC BY-SA 2.1 JP) e Z-Anatomy (CC BY-SA 4.0). O modelo e as imagens geradas ficam sob CC BY-SA 4.0. O `README.md` passa a citar o terceiro arquivo do atlas.

## 13. Decisões minhas, para conferir

1. Natural como padrão; Neutra como alternativa na própria tela.
2. Base Neutra quando o mapa mostrar níveis (seção 10).
3. Um dedo na vertical rola a página, por isso no celular não há inclinar a figura.
4. Sem o botão "Rosto" do protótipo (aproxima-se com dois dedos) e sem o gesto de dois toques (há o botão Corpo todo).
5. Destaque só com a cor; "filete" e "brilho" saem.
6. Miniaturas e editor continuam em imagem.
7. As divisas entre alguns músculos do rosto (têmpora e mandíbula) ainda ondulam no protótipo; alisar entra como acabamento desta fatia.

## 14. A critério de quem constrói

Nomes de arquivos e componentes, formato interno do modelo, organização dos shaders, decodificar na linha principal ou em worker, curvas e durações das animações, detalhes de CSS.
