# Leitor de QR por USB (leitor que "digita") — item 1 entregue (Etapa 279)

> **Status: 🟡 item 1 ENTREGUE (Etapa 279, 30/11/2026, `13c8534b..`) — a tela Scanner aceita o leitor USB; os itens 2 e 3
> (opcionais) não foram feitos.** Esta linha dizia "🔴 PLANEJADO, nada feito". Pedido do André antes de comprar a impressora de
> etiquetas e o leitor. Plano: `docs/superpowers/plans/2026-11-30-almoxarifado-etapa279-leitor-de-qr-usb.md`. Estimativa: `docs/estimativas/2026-11/estimativa_2026-11-30_leitor-de-qr-usb.txt`.
> Feature-mãe: [README da 24](README.md) (o scanner pela câmera, Etapa 15).

## Por que

O almoxarifado vai comprar um leitor de QR de mesa/pistola. Esses leitores funcionam **como um teclado** (HID): leem o QR,
"digitam" o texto e dão Enter no campo que estiver em foco. Hoje o sistema só lê o QR pela **câmera** (`/almoxarifado/scanner`),
e o leitor USB **não funciona** em nenhuma tela — medido no código em 30/11/2026:

| Onde | O que acontece hoje | Arquivo |
|---|---|---|
| Tela Scanner, com câmera | Não há campo para o leitor digitar: a caixa de colar só aparece quando a câmera falha (`estado === 'erro'`) | `client/src/components/almoxarifado/ScannerAlmoxarifado.js:119-136, 233` |
| Tela Scanner, sem câmera (computador) | A caixa aparece, mas **sem foco**, e o texto **sobe para MAIÚSCULAS** (Etapa 210): o placeholder "Cole aqui o conteúdo do QR (ex.: link da etiqueta)" não casa com a exceção. `HTTP://…/ALMOXARIFADO/MAPA?LOC=5` → o caminho fica `/ALMOXARIFADO/...` e `parseQrDestino` devolve `null` → "Este QR não é uma etiqueta do almoxarifado". Colar à mão tem o mesmo defeito | `client/src/utils/maiusculasNosFormularios.js:38-58`; `client/src/utils/scannerDestino.js:28` |
| Campos de busca (Materiais, Lotes…) | Recebem o endereço inteiro como texto de busca; nenhuma busca reconhece o link da etiqueta | — |

**Correção de spec:** o README da 24 dizia (seção "O que esta feature NÃO é") que "coletores USB/Bluetooth emulam teclado e
funcionariam nos campos de busca". **Estava errado:** os QRs guardam um endereço (`<origem>/almoxarifado/...?material_id=…`),
não o código do material, e nenhuma busca entende esse endereço. O certo é o quadro acima.

## O que o QR guarda (não muda)

Endereço do próprio sistema, 60 a 120 caracteres conforme a origem (`client/src/utils/etiquetasPdf.js:31, 40, 48, 81, 97`):
material, lote, série, localização (Mapa) e retalho. Ler = abrir a tela daquele item (RN-01 da 24: só `/almoxarifado/...`
navega).

## Tarefas planejadas

### 1. Tela Scanner aceita o leitor USB (a que destrava a compra)

> **✅ Entregue na Etapa 279** — `393e37a9` (`corrigirCaixaDoLink`), `a9f6cc4b` (a tela), `f17b50d9` (Fase 5). Tudo o que está abaixo foi feito, com
> uma mudança na decisão das maiúsculas (abaixo, "Decidido"). Falta só o teste com um leitor de verdade (o aparelho não foi
> comprado) — roteiro no guia, seção da 279, passo 7.

- Campo **"Leitor de QR"** sempre visível na tela Scanner (com ou sem câmera), **com foco ao abrir** e de volta ao foco depois
  de cada leitura que não navegou.
- Fora das maiúsculas: `data-sem-maiusculas` no formulário (a saída prevista na própria regra da 210).
- Enter (o leitor manda) = abrir, pela mesma `parseQrDestino` (RN-01 intocada).
- **Decidir no plano:** tolerar caixa no caminho (`/ALMOXARIFADO/...` → `/almoxarifado/...`) para leitor com Caps Lock ou
  configurado errado. Os parâmetros (`material_id`, `loc`, `lote`) também sobem, então só baixar o caminho não basta — medir
  antes de prometer.
- Câmera e leitor convivem: a câmera continua lendo enquanto o campo espera.
- RN nova proposta: **RN-07** o texto do leitor é tratado exatamente como o QR lido pela câmera.
- **Decidido (B1661):** a frase acima ("só baixar o caminho não basta") estava certa, e a medição achou mais: Caps Lock
  **inverte todas** as letras — então o link invertido volta exato invertendo o texto inteiro (valores inclusive); só o leitor
  "tudo maiúsculo" perde a caixa dos valores, e aí o sistema corrige o caminho e os nomes dos parâmetros e deixa o código do
  lote/série/localização como chegou, com aviso. **RN-279.04** no plano.

Testes: o texto digitado em maiúsculas não sobe (controle: sem o `data-sem-maiusculas` o teste cai); Enter com link de
etiqueta navega; texto de fora do almoxarifado é só mostrado; o campo existe com a câmera ligada.

### 2. (Opcional, depois da 1) Ler o QR em qualquer tela

> **Não feito (opcional).** Fora da Etapa 279 por decisão da estimativa: o item 1 já destrava a compra.

Ouvir o teclado na página inteira: uma rajada de teclas muito rápida (leitor) terminando em Enter e começando por
`http` vira navegação, sem precisar abrir o Scanner. Cuidados: não disparar quando a pessoa digita num campo de formulário
(o texto do leitor cairia dentro dele), não roubar o Enter de formulários, e a mesma RN-01.

### 3. (Opcional) Busca de Materiais/Lotes entende o link da etiqueta

Colar ou ler o link no campo de busca abre o item (extrai `material_id`/`lote`/`serie`). Só se a 2 não for feita.

## Requisitos do aparelho (para a compra)

- Leitor **2D (imager)** — o 1D (laser) não lê QR.
- Modo **teclado USB (HID)** com **sufixo Enter** (padrão de fábrica na maioria).
- Configurável para **teclado ABNT2** (pt-BR): com o leiaute errado, `/ : ? & =` saem trocados e o endereço quebra.
- Bluetooth serve se emular teclado (HID); não há integração por porta serial nem app intermediário.
- Câmera do celular continua sendo alternativa sem compra — exige acesso por **https** (o navegador só libera a câmera em
  https ou `localhost`).

## Não está no escopo

- Código de barras 1D (nada no sistema gera 1D).
- Impressão direta na impressora (ZPL/ESC-POS, porta 9100): a etiqueta continua saindo em PDF (`etiquetasPdf.js:192`).
