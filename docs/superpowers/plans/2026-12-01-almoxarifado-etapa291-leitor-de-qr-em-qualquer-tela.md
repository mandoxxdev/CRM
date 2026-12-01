# Etapa 291 — Leitor de QR por USB em qualquer tela (item 2 de `leitor-usb.md`)

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_leitor-de-qr-em-qualquer-tela.md` (1h30, `e3cd5d21`). Feature:
> `specs/modulo-almoxarifado/24-mobilidade/leitor-usb.md` (item 2; o item 1, o campo da tela Scanner, é a Etapa 279). Etapa anterior: 290.
> **Só cliente:** nenhuma rota, coluna ou frase do servidor muda.

## Fase 0 — medido antes de prometer (sobre `8808f07a`)

- O leitor USB é um teclado (HID): manda uma tecla por caractere, muito rápido, e um Enter no fim. Fora do campo do Scanner, hoje as teclas
  caem onde estiver o foco; com o foco em lugar nenhum (o `body`), somem — e o Enter final **aperta o botão que estiver com o foco** (depois de
  clicar em "Salvar", o foco fica no botão).
- Ouvintes de `keydown` em `window` hoje: `Layout.js:145` (atalhos com Ctrl e F1), `BuscaGlobal.js:78` (só Esc), `useAtalhoF2.js:40` (F2),
  `FornecedorModal.js:83`, `ModalGrafico.js:231` (setas). **Nenhum reage a letra solta** — mas o `identificarAtalho` (`atalhosTeclado.js:23`)
  não olha o Alt, então o `/` do AltGr (Ctrl+Alt+Q no ABNT2) abriria a Ajuda (Fase 2, achado 8).
- **O leitor já é esperado DENTRO de campos:** "Confirmar endereço lido" da movimentação (`MovimentacoesAlmoxarifado.js:656-657`) e da entrega
  (`RequisicoesList.js:1408`) recebem o link digitado e tiram o código com `extrairCodigoLido`; o campo do Scanner (279) também. Logo, com o
  foco num campo, o ouvinte novo **não pode** agir — nem navegar, nem segurar o Enter (seria quebrar a confirmação do endereço).
- Contrato pronto da 279: `parseQrDestino` (RN-01) e `corrigirCaixaDoLink` (RN-279.04) em `client/src/utils/scannerDestino.js`; os avisos
  `AVISO_CAIXA` em `ScannerAlmoxarifado.js:13-16` (passam para o util, reusados pelos dois).
- Montagem: o ouvinte precisa de `useNavigate` e do usuário da sessão, então mora num componente dentro do `<Router>` e do `AuthProvider` do
  `App.js:696`, montado uma vez.
- `KeyboardEvent.key` já traz o caractere produzido (com Shift e Caps Lock aplicados): o texto da rajada é o que o leitor "digitou", e a
  correção de caixa da 279 vale igual.

## Decisões (reversíveis, letra B)

- **B1693 — foco num campo de digitação** (`input` de texto e afins, `textarea`, `select`, conteúdo editável) → o ouvinte **não faz nada**: o
  texto e o Enter vão para o campo, como hoje. Escolhido porque os campos "Confirmar endereço lido" e o do Scanner **esperam** a leitura ali
  dentro. Descartado: (a) tirar o texto do campo e abrir a etiqueta — mexeria em formulário que a pessoa está preenchendo (estado do React,
  maiúsculas) e quebraria a confirmação do endereço; (b) só avisar ("a leitura caiu num campo") — o aviso apareceria justamente nos campos onde
  ler é o gesto certo; (c) segurar o Enter do campo — o Enter é do formulário.
- **B1694 — fora de campo, mas dentro de um formulário ou com uma janela aberta** → não abre, segura o Enter e avisa (Fase 2, achado 1).
  Descartado: abrir assim mesmo (a tela troca e o formulário em preenchimento se perde) e deixar o Enter passar (apertaria o botão com foco —
  "Adicionar", "Salvar" — com a leitura de um QR).
- **B1695 — régua de 80 ms** entre teclas (a primeira versão do plano dizia 50 ms; Fase 2, achado 7). Descartado 50 ms: leitor Bluetooth ou com
  atraso no Enter pode passar disso, e o aparelho nem foi comprado. Gente não digita 12 teclas seguidas a menos de 80 ms; e quem digitasse um
  link do almoxarifado fora de campo e desse Enter iria para ele de qualquer jeito.

## Regras de negócio

- **RN-291.01 (rajada)** — É leitura do leitor quando chegam **pelo menos 12** caracteres com **no máximo 80 ms** entre uma tecla e a seguinte
  (e entre a última e o Enter), terminando em **Enter**. Shift, Caps Lock, AltGr e as outras teclas modificadoras sozinhas não contam nem
  quebram a rajada; qualquer outra tecla que não é caractere (Tab, setas, Backspace, Esc, tecla morta de acento), atalho com Ctrl ou ⌘ (sem Alt
  — Ctrl+Alt é o AltGr), tecla repetida por segurar (`repeat`, não "a mesma letra duas vezes": `tt` e `//` são teclas distintas) e a composição
  quebram. Uma pausa maior que 80 ms recomeça a contagem pela tecla nova.
- **RN-291.02 (só link)** — A rajada só é tratada se começa por `http` (qualquer caixa). Outra rajada (código de barras de outro sistema) é
  ignorada e o Enter segue normal.
- **RN-291.03 (campo)** — Tecla com o foco num campo de digitação não entra na rajada e zera a que havia; o Enter num campo nunca é tocado
  (B1693).
- **RN-291.04 (abrir)** — Fora de campo, a rajada válida passa pelo **mesmo** tratamento da câmera e do campo do Scanner
  (`destinoDoTextoLido` = `corrigirCaixaDoLink` + `parseQrDestino`; RN-01: só `/almoxarifado` ou `/almoxarifado/...` abre). Abriu com correção →
  o aviso da forma (os textos da 279). O Enter da rajada é **segurado** (`preventDefault` + `stopPropagation` na captura do `window`): não
  aperta o botão com foco nem chega a nenhum outro ouvinte.
- **RN-291.05 (não é etiqueta)** — Rajada `http` que não abre (outro site, `/almoxarifado-admin`, teclado do leitor errado) → nada abre, o Enter
  é segurado (veio do leitor, não da pessoa) e aparece o aviso literal abaixo.
- **RN-291.06 (digitação)** — Enter que não fecha uma rajada válida (digitação de gente, rajada curta, rajada sem `http`) passa intocado.
- **RN-291.07 (um só)** — O ouvinte é montado uma vez e sai ao desmontar (o `StrictMode` monta duas vezes em desenvolvimento: não podem ficar
  dois ouvintes — duas navegações, dois avisos).
- **RN-291.08 (formulário ou janela aberta)** — Fora de campo, mas com o foco **dentro de um `<form>`** ou com uma **janela aberta** na tela
  (`[role="dialog"]`, `[aria-modal="true"]` ou classe com `modal-overlay`) → **não abre**, o Enter é segurado e aparece o aviso literal
  abaixo (B1694).
- **RN-291.09 (só logado)** — Sem usuário na sessão (tela de login), o ouvinte não faz nada: nem abre nem segura tecla.
- **RN-291.10 (as teclas da rajada)** — Fora de campo, a partir do momento em que a rajada já começa por `http`, cada tecla de caractere dela é
  segurada também (`preventDefault` + `stopPropagation`): no Firefox a `/` fora de campo abre a busca rápida da página e roubaria o resto do
  link; e o `/` do AltGr chega com Ctrl e abriria a Ajuda.

## Textos literais (congelados)

- Não é etiqueta (`toast.info`): `O leitor leu um QR que não é etiqueta do almoxarifado (ou o leitor está com o teclado configurado errado) — por segurança, nada foi aberto.`
- Formulário ou janela (`toast.info`): `Leitura do QR não aberta: há um formulário ou uma janela aberta nesta tela. Se a leitura era para um campo, clique nele e leia de novo.`
- Correção de caixa: os dois `AVISO_CAIXA` da 279, sem mudança (`toast.warning`).

## Contrato (congelado)

`client/src/utils/scannerDestino.js`:
- `AVISO_CAIXA` (exportado; sai de `ScannerAlmoxarifado.js`, que passa a importar).
- **nova** `destinoDoTextoLido(texto) → { destino, forma } | null` — `corrigirCaixaDoLink` + `parseQrDestino`, `forma` = `'INVERTIDA' |
  'MAIUSCULAS' | null`. O Scanner passa a usá-la (uma regra só para câmera, campo e ouvinte global).

`client/src/utils/leitorQrGlobal.js` (puro, sem React):
- `LIMITE_ENTRE_TECLAS_MS = 80`, `MINIMO_DE_CARACTERES = 12`.
- `ehCampoDeDigitacao(el) → boolean` — `INPUT` de tipo que aceita texto (tudo menos `button`, `submit`, `reset`, `checkbox`, `radio`, `file`,
  `image`, `range`, `color`, `hidden`), `TEXTAREA`, `SELECT`, conteúdo editável.
- `haFormularioOuJanela(alvo, doc = document) → boolean` (RN-291.08).
- `criarDetectorDeRajada({ agora = Date.now }) → { tecla(evento) → { texto } | { segurar: true } | null, zerar() }` — `{ texto }` só no Enter
  que fecha rajada válida (RN-291.01 a 03); `{ segurar: true }` na tecla de caractere de uma rajada que já começa por `http` (RN-291.10); senão
  `null`.

`client/src/components/LeitorQrGlobal.js`: componente sem tela (`return null`). `useEffect([])` com `window.addEventListener('keydown', fn, true)`
e a saída com o mesmo `true` (sem ele nada sai e o StrictMode deixa dois ouvintes); detector criado **dentro** do efeito; `navigate` e `user`
lidos por `ref` (o `navigate` do React Router muda a cada troca de tela — como dependência, o ouvinte sairia e voltaria a cada navegação). Sem
usuário → retorna antes do detector. `{ segurar }` → `preventDefault` + `stopPropagation`. `{ texto }` → `preventDefault` + `stopPropagation`
sempre; RN-291.08 → aviso; senão `destinoDoTextoLido` → `navigate(destino)` + aviso de caixa, ou o aviso de RN-291.05. Montado no `App.js`
dentro do `<Router>` e do `AuthProvider`.

## Tasks (tronco único — duas peças pequenas, sem paralelo de verdade)

- [x] **T1 (tronco)** `1095e1f8` — `destinoDoTextoLido` + `AVISO_CAIXA` no util; o Scanner usa a função (seus 18 testes continuam verdes).
  Controle: `forma: null` derruba o teste novo e os dois de aviso do Scanner.
- [x] **T2 (tronco)** `f0093080` — `leitorQrGlobal.js` + testes puros (`leitorQrGlobal.test.js`): rajada vale; 80 ms vs 81 ms entre teclas e antes do Enter
  (posição da régua — a pausa no meio também); 11 vs 12 caracteres; pausa recomeça; Shift/AltGr no meio não quebra, `tt` e `//` não quebram; Tab/
  Ctrl/repeat quebram; sem `http` → null; tecla em campo zera; `segurar` a partir do `http`; `ehCampoDeDigitacao` e `haFormularioOuJanela`. **20 cenários.** Controle positivo: 13 sabotagens,
  todas vermelhas (a da pausa no meio, `> LIMITE + 1`, passou verde na primeira rodada — o 50/51 era decidido pelo Enter — e ganhou o cenário
  da pausa de 81 ms entre o `h` e o `t`).
- [x] **T3 (tronco)** `3893bdee` — `LeitorQrGlobal.js` + montagem no `App.js` + teste de integração (`LeitorQrGlobal.test.js`, fake timers, `MemoryRouter`
  com rota `*` que mostra `pathname+search`, `react-toastify` e `useAuth` mockados): rajada no `body` abre e o Enter sai `defaultPrevented`; foco
  num `button` com `onKeyDown` → o `onKeyDown` não recebe o Enter (o `onClick` não serve: o jsdom não clica no Enter — Fase 2), com o controle do
  ouvinte desmontado; rajada lenta (90 ms) → não abre e o Enter passa; rajada num `input` → não abre, Enter intocado, e a metade positiva no
  `body`; Caps Lock → abre corrigido com o aviso; outro site → aviso RN-291.05 sem abrir; foco num `form` / janela aberta → não abre, aviso
  RN-291.08; sem usuário → nada; a `/` da rajada sai `defaultPrevented`; montar/desmontar duas vezes → uma navegação e um aviso só. A
  "integração que cruza galhos": ouvinte real + `corrigirCaixaDoLink` + `parseQrDestino` + o roteador, sem mock entre eles. **12 cenários.** Controle positivo: 7 sabotagens (sem segurar, sem a guarda da
  sessão, saída sem `true`, sem a guarda do formulário, sem o aviso de caixa, sem o aviso de não etiqueta, ouvinte na bolha), todas vermelhas.
  Divergência: o botão recebe as três primeiras teclas (`h`, `t`, `t` — antes de saber que é link); o teste afirma exatamente isso.
- [ ] **T4** — verificação: Jest do client inteiro e `CI=true` build. Servidor intocado → sem `test:api`.
- [ ] **T5** — fechamento (`fechar-etapa`).

## Fase 2 (revisor fresco, 01/12) — 10 achados

1. **Importante, aceito** — foco num checkbox/botão de um formulário (marcou o item e leu a etiqueta para o "Confirmar endereço lido") → a tela
   navegava e o formulário se perdia; o mesmo com uma janela aberta com foco no "Confirmar". **RN-291.08** (B1694).
2. **Importante, aceito** — Firefox: a `/` fora de campo abre a busca rápida e o resto do link vai para ela. **RN-291.10**.
3. **Importante, aceito** — o teste do botão pelo `onClick` não sabe falhar no jsdom. Trocado por `onKeyDown` com controle.
4. **Importante, aceito** — sair do ouvinte sem o `true` deixa dois (StrictMode); `navigate` como dependência reinscreve a cada tela; o teste de
   montar duas vezes tem de contar o aviso. No contrato.
5. **Menor, aceito** — leitor com o teclado errado cai no "não é etiqueta": o texto passou a citar o teclado.
6. **Menor, aceito** — sem usuário, a navegação ia para o login e se perdia. **RN-291.09**.
7. **Menor, aceito** — 50 ms pode ser apertado. Régua de **80 ms** (B1695).
8. **Menor, aceito** — AltGr+Q (`/` no ABNT2) chega com Ctrl e o `identificarAtalho` abre a Ajuda no meio da rajada. Coberto pela RN-291.10 (a
   tecla segurada não chega ao `Layout`); o `identificarAtalho` em si não foi mexido (fora do escopo).
9. **Menor, registrado** — leitor em modo Alt+teclado numérico manda dígitos com Alt: vira texto sem `http`, ignorado.
10. **Menor, registrado** — teclas enfileiradas durante um travamento chegam juntas e parecem rajada; sem `http` não fazem nada.

## Pontos de atenção

- O ouvinte fica na **captura do `window`** para rodar antes do React (que escuta no `#root`) e antes dos atalhos do `Layout` (bolha do `window`).
- Leitor configurado com sufixo **Tab** (em vez de Enter) não abre — requisito de compra já diz "sufixo Enter".
- Não usar `e.timeStamp` (o jsdom não o liga aos fake timers): o relógio é `Date.now`, injetável.
- Janela "sempre montada e só escondida" com `modal-overlay` bloquearia o ouvinte na tela inteira — as janelas do sistema são desenhadas só
  quando abertas (`{aberto && …}`); conferir na Fase 5.
