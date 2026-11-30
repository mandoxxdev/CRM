# Etapa 279 — Leitor de QR por USB na tela Scanner (item 1 de `leitor-usb.md`)

> Estimativa: `docs/estimativas/2026-11/estimativa_2026-11-30_leitor-de-qr-usb.md` (item 1 = 1h; o item 2, "ler em qualquer tela", **não**
> entra nesta etapa). Feature: `specs/modulo-almoxarifado/24-mobilidade` (o scanner pela câmera da Etapa 15) e o planejamento
> `specs/modulo-almoxarifado/24-mobilidade/leitor-usb.md` (que serve de design: já medido com arquivo:linha). Etapa anterior: 278.
> Só cliente: nenhuma rota, coluna ou frase do servidor muda.

## Fase 0 — medido antes de prometer (sobre `f46b0794`)

O quadro de `leitor-usb.md` confere com o código:

- `ScannerAlmoxarifado.js:123-136` — a caixa de colar (`formColagem`) só é desenhada em `estado === 'erro'` (`:244-265`). Com a câmera ligada
  não há campo nenhum onde o leitor possa digitar.
- A caixa não tem foco ao abrir, e o placeholder "Cole aqui o conteúdo do QR (ex.: link da etiqueta)" não casa com `PLACEHOLDER_FORA`
  (`maiusculasNosFormularios.js:42`) nem o campo tem nome/id em `NOME_FORA` → `campoVaiEmMaiusculas` devolve `true` e o link sobe:
  `http://h/almoxarifado/mapa?loc=5` vira `HTTP://H/ALMOXARIFADO/MAPA?LOC=5`, o `pathname` fica `/ALMOXARIFADO/MAPA` e `parseQrDestino`
  (`scannerDestino.js:28`) devolve `null` → *"Este QR não é uma etiqueta do almoxarifado"*.
- O que os QRs guardam (`etiquetasPdf.js`): `/almoxarifado/materiais?material_id=N`, `/almoxarifado/lotes?material_id=N&aba=LOTES&lote=<cod>`,
  `/almoxarifado/lotes?material_id=N&aba=SERIES&serie=<num>`, `/almoxarifado/sobras?sobra_id=N`, `/almoxarifado/mapa?loc=N&codigo=<cod>`.
- Quem lê os parâmetros (todos por `searchParams.get('<nome minúsculo>')`, sensível a caixa):
  `LotesAlmoxarifado.js:127-138` (`material_id`; `aba === 'SERIES'` exato, senão LOTES; `lote`/`serie` comparados **exatos** com o código da
  linha para o destaque, `:497` e `:751`), `MateriaisAlmoxarifado.js:71` (`material_id`), `SobrasAlmoxarifado.js:164,174` (`sobra_id`; `aba`
  já baixado), `MapaLocalizacoesAlmoxarifado.js:335-358` (`loc`; `codigo` comparado **exato** com o código atual → senão *"Etiqueta
  desatualizada: X → Y. Reimprima."*).

### A medição das maiúsculas (pedida no planejamento)

Dois jeitos de o leitor mandar o link com caixa errada:

1. **Tudo maiúsculo** (leitor configurado para "forçar maiúsculas"): `HTTP://H/ALMOXARIFADO/LOTES?MATERIAL_ID=3&ABA=SERIES&SERIE=SN-1`.
2. **Caixa invertida** (Caps Lock ligado no computador: o leitor manda Shift para as maiúsculas e o Caps inverte):
   `HTTP://H/ALMOXARIFADO/LOTES?MATERIAL_ID=3&ABA=series&SERIE=sn-1`.

Só baixar o caminho **não basta**: os nomes dos parâmetros (`MATERIAL_ID`, `LOC`, `SOBRA_ID`…) também chegam errados e nenhuma tela os acha
(abre a tela certa, mas vazia, sem o item). Baixar os **nomes** resolve `material_id`, `loc` e `sobra_id` (números, sem caixa). O valor de `aba`
é uma palavra fixa do próprio sistema (`LOTES`/`SERIES`; a de Sobras já é comparada baixada) → pode ser devolvido à caixa do gerador
(maiúscula). Os valores `lote`, `serie` e `codigo` são **texto livre** do cadastro: não há como saber a caixa original — mexer neles é
adivinhar.

**Decisão (B1661, reversível — revista na Fase 2, achado 1):** as duas formas se distinguem sem ambiguidade. Num link do sistema a origem, o
caminho e os nomes dos parâmetros são minúsculos; então, se o caminho chega com maiúscula **e sobra alguma minúscula** no texto, é a forma
**invertida** (Caps Lock inverte **todas** as letras) — inverter o texto inteiro devolve o link original **byte a byte**, valores inclusive,
nada adivinhado. Se não sobra minúscula nenhuma, é a forma **tudo maiúsculo**: corrige-se só a **estrutura** (caminho e nomes dos parâmetros
baixam) e os valores ficam como chegaram (o `aba` — LOTES/SERIES — já é maiúsculo na etiqueta; código de lote/série/localização cadastrado em
maiúsculas, o normal desde a Etapa 210, também chega certo). Nas duas, aviso na tela. Descartado: (a) não tolerar (mostrar só "não é
etiqueta"): deixa o operador sem saber o porquê e trava leituras que funcionariam; (b) baixar o texto inteiro: estragaria código de
lote/série/localização em maiúsculas — o destaque e o aviso de etiqueta passariam a falhar no caso comum; (c) só a regra "estrutura" para as
duas formas (a primeira versão do plano): no Caps Lock o Mapa mostraria *"Etiqueta desatualizada: a-01 → A-01. Reimprima."* para etiqueta
certa; (d) mexer em `parseQrDestino`: a RN-01 fica literalmente intocada com a correção numa função à parte, antes dela.

## Regras de negócio

- **RN-07** (nova na feature 24) — O texto que o leitor digita no campo e confirma com Enter recebe **exatamente** o tratamento do QR lido pela
  câmera: a mesma função (`tratarTexto`), a mesma RN-01 (só `/almoxarifado/...` navega; o resto é só exibido), a mesma correção de caixa
  (RN-279.04).
- **RN-279.01** — O campo **"Leitor de QR"** fica sempre visível na tela Scanner: pedindo permissão, lendo, depois de um QR que não é do
  almoxarifado e sem câmera. A câmera e o campo convivem: digitar no campo não desliga a câmera.
- **RN-279.02** — Ao abrir a tela, o campo recebe o foco (o leitor digita nele sem clique). Depois de uma leitura que **não navegou**, o campo é
  limpo e volta a ter o foco. **Exceção:** em aparelho de toque (`(pointer: coarse)`, o celular) o foco **não** é dado sozinho — abriria o
  teclado por cima da câmera; lá o campo continua visível para colar. (Decisão B1662.)
- **RN-279.03** — O texto do campo não sobe para maiúsculas: o formulário leva `data-sem-maiusculas` (a saída da RN-210.02).
- **RN-279.04** — Link http/https com letra maiúscula no caminho (fora das sequências `%XX`): (a) **invertido** — sobra minúscula no texto —
  → o texto inteiro tem a caixa invertida, e só vale se o resultado é http/https com caminho `/almoxarifado` ou `/almoxarifado/...`;
  (b) **tudo maiúsculo** → o caminho baixado tem de ser do módulo; caminho e nomes dos parâmetros baixam, valores ficam. Nos dois, a tela abre e
  aparece o aviso literal da forma. Depois da correção, a RN-01 decide como sempre: `HTTP://H/ALMOXARIFADO-ADMIN/X`, `JAVASCRIPT:...`,
  `FTP://H/ALMOXARIFADO/...` e `HTTPS://EVIL.COM/X` continuam sem navegar. Link já minúsculo passa intocado (byte a byte, como hoje).

## Textos literais (congelados)

- Rótulo do campo: `Leitor de QR`
- Placeholder: `Leia a etiqueta com o leitor ou cole o link do QR`
- Botão: `Abrir` (o mesmo de hoje)
- Dica abaixo do campo: `Leitor USB: é só ler a etiqueta — ele digita aqui e confirma sozinho.`
- Avisos da correção de caixa (`toast.warning`, uma linha só cada no código):
  - invertido: `O leitor mandou o link com as letras invertidas (Caps Lock ligado?) e ele foi corrigido. Desligue o Caps Lock.`
  - tudo maiúsculo: `O leitor mandou o link todo em maiúsculas (Caps Lock ligado ou leitor configurado assim). A tela abriu, mas confira o lote, a série ou o código, que podem não bater.`
- Painel "Câmera indisponível": o fim da frase `, ou cole abaixo o conteúdo do QR.` passa a `, ou use o campo do leitor acima.`
- Painel do QR que não é etiqueta: sem mudança (`Este QR não é uma etiqueta do almoxarifado — por segurança, o conteúdo é só exibido, nunca
  aberto.`).

## Contrato (congelado)

`client/src/utils/scannerDestino.js`:

- `parseQrDestino(texto)` — **intocada**.
- **nova** `corrigirCaixaDoLink(texto) → { link, forma: 'INVERTIDA' | 'MAIUSCULAS' } | null` (RN-279.04). Na forma `MAIUSCULAS` o link é
  `url.origin + caminho baixado + [?query]`, com a query tirada de `url.search` (sem `#`, vazia quando é só `?`), pares separados por `&`
  (vazios descartados), cortados só no **primeiro** `=`, nome baixado, valor intacto e sem decodificar; par sem `=` só baixa. Na forma
  `INVERTIDA` o link é o texto (aparado) com a caixa de cada letra ASCII invertida. Em qualquer outro caso, `null`.

`ScannerAlmoxarifado.js`: `tratarTexto(texto)` passa a fazer `const corrigido = corrigirCaixaDoLink(texto); const destino =
parseQrDestino(corrigido ? corrigido.link : texto);` e, se navegou com `corrigido`, `toast.warning(<aviso da forma>)`. Câmera e campo chamam a
mesma `tratarTexto`. O `<form>` do campo fica **num lugar fixo, acima dos painéis de estado** (fora dos ternários: trocar de estado não recria o
campo — achado 2 da Fase 2). O submit lê o valor do próprio elemento (ref), e o botão **Abrir** não fica desabilitado (com o botão padrão
desabilitado o navegador ignora o Enter — achado 11). O foco volta ao campo também no começo de `iniciarCamera` ("Ler outro", "tente de novo") e
depois do "Copiar" (achado 3). `matchMedia` protegido como em `BotaoInstalarApp.js:46-47` (achado 4).

## Tasks (tronco único — uma tela e uma função; nada paralelizável de verdade)

- [x] **T1 (tronco)** `393e37a9` — `corrigirCaixaDoLink` + testes em `scannerDestino.test.js` (`describe('corrigirCaixaDoLink (RN-279.04)')`): as duas
  formas medidas (tudo maiúsculo e invertida), link minúsculo → `null`, os quatro de fora → `null` mesmo depois de corrigir. Controle positivo:
  sabotar (a) o baixar dos nomes e (b) a subida de `aba` e (c) a guarda do prefixo — cada uma derruba o seu cenário.
- [x] **T2 (tronco)** `a9f6cc4b` (+ Fase 5 `f17b50d9`) — a tela: campo sempre visível, foco (RN-279.02), `data-sem-maiusculas`, Enter → `tratarTexto`, aviso. Teste novo
  `client/src/components/almoxarifado/ScannerAlmoxarifado.test.js` (React 18 `createRoot` + `act`, `MemoryRouter` com rota `*` que mostra o
  `pathname+search` — molde dos testes de `maiusculasNosFormularios.test.js`; `jsqr` e `react-toastify` mockados; câmera por
  `navigator.mediaDevices.getUserMedia` falso e `HTMLMediaElement.prototype.play`):
  - RN-279.01: campo presente com a câmera ligada (`lendo`, stream não parado) e sem câmera (`erro`).
  - RN-279.02: foco ao abrir; com `matchMedia('(pointer: coarse)')` verdadeiro, sem foco (e o campo presente — metade positiva).
  - RN-279.03: com `iniciarMaiusculasNosFormularios` ligado, digitar o link minúsculo deixa o campo minúsculo; no mesmo teste um campo de
    fora do Scanner **sobe** (prova que a regra estava ligada). Controle: tirar `data-sem-maiusculas` derruba.
  - RN-07: link de etiqueta + Enter (submit) → navega para `/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1`; a câmera continua ligada até
    a leitura (convivência).
  - RN-07/RN-01: texto de fora (`https://evil.com/x`) → painel "não é etiqueta", não navega, campo limpo e com foco de novo.
  - RN-279.04: `HTTP://LOCALHOST:3000/ALMOXARIFADO/MAPA?LOC=5&CODIGO=A-01` → navega `/almoxarifado/mapa?loc=5&codigo=A-01` e
    `toast.warning` com o texto literal; link minúsculo → navega **sem** aviso.
- [x] **T3** — verificação: Jest do client inteiro e `CI=true` build. Servidor intocado → sem `test:api`.
- [x] **T4** (o commit de fechamento) — fechamento (`fechar-etapa`): novidades (B1661, B1662, D (279), F (279)), spec 24 (RN-07, checklist), `leitor-usb.md`, mapa,
  guia, manual (seção do Scanner), este plano, conclusão da estimativa.

Sem teste de integração com servidor: a etapa não tem rota. A "integração que cruza galhos" aqui é o teste da tela que passa pelo ouvinte real
das maiúsculas (Etapa 210) + `corrigirCaixaDoLink` + `parseQrDestino` + o roteador — as quatro peças juntas, sem mock entre elas.

## Fase 2 (revisão do plano, revisor fresco, 30/11) — 13 achados, todos tratados

1. **Crítico** — Caps Lock inverte **todas** as letras: a forma invertida volta exata invertendo o texto inteiro; a primeira versão só baixava a
   estrutura e o Mapa diria *"Etiqueta desatualizada: a-01 → A-01. Reimprima."* para etiqueta certa. **Aceito** (B1661 revista, duas formas, dois avisos).
2. **Crítico** — o campo tem de ser um elemento só, fora dos painéis de estado (a permissão da câmera chegando no meio da leitura recriaria o
   campo e perderia foco e texto). **Aceito**: o form fica acima dos painéis; teste "a permissão chegando no meio" com o mesmo elemento.
3. **Importante** — "Ler outro"/"tente de novo"/"Copiar" levam o foco ao botão e o Enter do leitor o apertaria. **Aceito**: foco volta ao campo.
4. **Importante** — `matchMedia` não existe no jsdom. **Aceito** (`typeof === 'function'`); teste sem `matchMedia` → foco.
5. **Importante** — `%2F` no caminho de um link minúsculo seria tomado por maiúscula. **Aceito**: as letras de `%XX` não contam. Na execução o
   controle positivo mostrou que isso **não muda o resultado** (o link minúsculo com `%2F` inverte para caminho maiúsculo, que não é do módulo →
   `null` de qualquer jeito): mantido como proteção, **a suíte não a protege** — declarado.
6. **Importante** — query de `url.search`, corte no primeiro `=`, `&&`, `?` vazio, `#`. **Aceito** no contrato e com teste.
7. **Importante** — subir `aba` valia para qualquer tela. **Resolvido por remoção**: na execução o controle positivo mostrou que subir `aba` é
   **código morto** (na forma tudo maiúsculo o `aba` já chega maiúsculo; na invertida o texto inteiro volta) — tirado.
8. **Menor** — consumidores não listados (`MovimentacoesAlmoxarifado.js:265-267`, `RequisicaoForm.js:34,216`, `MateriaisAlmoxarifado.js:62-63`,
   `MaterialAlmoxarifadoForm.js:169-172`): nenhum QR aponta para eles; registrado aqui.
9. **Menor** — caminho maiúsculo com nomes minúsculos (`http://h/ALMOXARIFADO/mapa?loc=5`) vira "invertido" e sai com `LOC`. Leitor não produz
   isso (Caps inverte tudo); sem teste, registrado.
10. **Menor** — confirmado que o placeholder e o id não tiram o campo das maiúsculas por acaso; `desligar()` no `finally` do teste.
11. **Menor** — o botão desabilitado bloqueia o Enter. **Aceito**: sem `disabled`, a guarda do vazio fica no submit.
12. **Menor** — duas etiquetas lidas rápido: a segunda cai na tela de destino; tablet com leitor fica sem foco automático (um toque resolve).
    Registrado no guia e na B1662.
13. **Menor** — foco automático no computador: sem risco a mais (só nesta tela).

## Pontos de atenção

- `name`/`id` do campo **não** podem casar com `NOME_FORA` (`link`, `url`, `site`…) nem o placeholder com `PLACEHOLDER_FORA` — senão o
  campo já fica fora por acaso e o controle positivo do `data-sem-maiusculas` não derruba nada (prova vazia). Id: `leitor-qr`.
- O leitor não tem como se "desligar": se o campo perder o foco (o operador clicou noutro lugar), a leitura cai onde estiver o foco. A dica
  diz para ler com a tela Scanner aberta; o item 2 do planejamento (ouvir em qualquer tela) é o que resolveria — fica fora (D (279)).
- Teclado do leitor em leiaute errado (não ABNT2) troca `/ : ? & =` — não há o que corrigir no texto; está nos requisitos de compra.

## Fase 5 (revisor fresco, adversarial, 30/11; cenários executados em Jest e por script) — `f17b50d9`

1. **Importante, aceito como limitação** — Caps Lock numa etiqueta cujo endereço não tem maiúscula nenhuma (localização com código minúsculo no
   cadastro antigo, `codigo=a-01`): invertido, chega todo maiúsculo, indistinguível do leitor que força maiúsculas → abre com `codigo=A-01` e o
   Mapa diz *"Etiqueta desatualizada: A-01 → a-01. Reimprima."*. Sem correção possível no texto; registrado em **D (279)** 5 e na B1661.
2. **Menor, corrigido** — no mesmo caso, material e retalho abrem certo mas o aviso do "tudo maiúsculo" não citava o Caps Lock. O texto passou a
   `O leitor mandou o link todo em maiúsculas (Caps Lock ligado ou leitor configurado assim). A tela abriu, mas confira o lote, a série ou o
   código, que podem não bater.`
3. **Importante, corrigido** — nascido desta etapa (o campo agora existe com a permissão da câmera pendente): (a) leitura com a permissão
   pendente → a permissão chegando depois ligava a câmera e trocava o painel por "Lendo…"; (a2) a recusa chegando depois o trocava por "Câmera
   indisponível"; (b) "Ler outro" com o primeiro pedido pendente deixava o primeiro stream ligado ao sair. Conserto: número por pedido de câmera
   (`geracaoRef`), `pararStream` invalida os pendentes e `iniciarCamera` encerra o anterior antes de pedir.
4. **Lacunas de teste, fechadas** — três quebras passavam com os 12 verdes: tirar o foco depois do "Copiar", tirar a guarda do Enter vazio, tirar o
   `preventDefault`. Testes novos para as três + os três da permissão pendente + dois cliques em "Ler outro" (18 no arquivo). Controle positivo
   das 5 sabotagens do conserto: todas derrubam o seu cenário (a do `pararStream` no começo de `iniciarCamera` só caiu com o cenário dos dois
   cliques, escrito para isso).

Não quebrou (tentado pelo revisor): sair do módulo ou trocar de protocolo depois da correção (`/../`, `%2E%2E`, barra invertida, `//EVIL.COM`,
`DATA:`, `JAVASCRIPT:` misto, usuário:senha, `%0A`, `İ`/`K` Unicode); 13 códigos (com `&`, `#`, `+`, espaço, acento, `%`, só dígitos, minúsculo)
nas cinco etiquetas, lidos normal, com Caps Lock e tudo maiúsculo — só o caso 1 falha; Enter vazio; duas leituras seguidas; câmera e leitor ao
mesmo tempo (sem navegar duas vezes); sair da tela com a câmera iniciando.

## Divergências do plano

- A primeira versão da decisão de maiúsculas (só a estrutura, nas duas formas) estava errada — Fase 2, achado 1: B1661 revista antes do código.
- Subir o valor de `aba` (contrato congelado) era **código morto**: o controle positivo não caiu, porque nas duas formas o `aba` já chega certo.
  Tirado na execução (`393e37a9`).
- A proteção das letras de `%XX` (Fase 2, achado 5) ficou **sem prova na suíte**: o caso que ela evitaria já dá `null` pela inversão (um link
  minúsculo com `%2F` inverte para caminho maiúsculo, que não é do módulo). Mantida como forma segura; declarado.
- O aviso do "tudo maiúsculo" mudou de texto na Fase 5 (achado 2); o efeito de foco ao abrir passou para dentro de `iniciarCamera` (um lugar só).

## Próxima tarefa detalhada

**Voltar à fila do almoxarifado: D (278) 2** — o segundo item no automático do mesmo material, com a padrão bloqueada, ainda é recusado depois
de baixar (~1h, motor). A descrição completa, com cenário reproduzido, contrato e pontos de atenção, está na "Próxima tarefa detalhada" do plano
da 278 (`docs/superpowers/plans/2026-11-30-almoxarifado-etapa278-entrega-sai-de-e-automatico-com-padrao-bloqueada.md`) e não mudou: esta etapa
não tocou em entrega nem em servidor.

- **Leitor USB, item 2 (ler em qualquer tela; 1h30 estimado, opcional):** só se o André pedir depois de testar o aparelho. Contrato que ele
  consumiria, pronto e testado: `corrigirCaixaDoLink(texto) → { link, forma } | null` e `parseQrDestino(texto)` em
  `client/src/utils/scannerDestino.js`, e os avisos `AVISO_CAIXA` de `ScannerAlmoxarifado.js` (mover para o util se forem reusados). Pontos de
  atenção: não disparar quando o foco está num campo de formulário (o texto do leitor cai nele), não roubar o Enter de formulários, distinguir
  rajada do leitor (teclas muito rápidas) de digitação, e a mesma RN-01.
- **F (279):** o teste com o leitor de verdade (passo 7 do roteiro da 279 no guia) — quando o aparelho chegar.
- **O que já está pronto e não reabre:** o campo do Scanner, o foco, as maiúsculas, a correção de caixa e a corrida da permissão da câmera.
- Item 24 da estimativa de 23/11 (série e etiqueta obrigatórios) ainda depende de resposta — não comece sem ela.

## Verificação (medida sobre o último conserto, `f17b50d9` — `a39b70df` antes do `git pull --rebase`, que trouxe na frente dele três commits do menu lateral de outra máquina, `ae69ecba..a07da11a`, não incluídos nesta medida; o fechamento só mexe em documentos)

- Jest do client inteiro (`CI=true npx react-scripts test --watchAll=false --maxWorkers=2`): **266/266 suítes, 3467/3467 testes**.
  `ScannerAlmoxarifado.test.js` 18/0, `scannerDestino.test.js` 15/0 (9 antigos + 6 novos).
- `CI=true npx react-scripts build`: **Compiled successfully**.
- Servidor: `git diff --stat f46b0794 HEAD -- server/` vazio — **não mudou**; `test:api` e as outras suítes do servidor **não rodadas** (nada a
  provar ali).
- Nenhum clique no navegador; leitor USB real não testado (F (279)).

## Retro (4 números)

- Rodadas de correção até verde: 2 (a execução do plano; a Fase 5 — corrida da permissão da câmera e três lacunas de teste).
- Achados: Fase 2 — 13 (2 críticos, 5 importantes, 6 menores; 11 aceitos, 2 só registrados), ruído 0; Fase 5 — 4 (1 limitação aceita, 1 texto,
  1 defeito real reproduzido, 1 trio de lacunas provado com sabotagem), ruído 0.
- Paralelismo: a Fase 2 rodou enquanto os testes da T1 eram escritos; a Fase 5 enquanto a documentação era escrita; um tronco só (nada a
  paralelizar de verdade).
- Defeito que escapou: (preencher na etapa seguinte). Da 278: nenhum novo.
