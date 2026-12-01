# Feature 24 — Mobilidade (scanner QR, assinatura de entrega, balcão no celular)

> **Status: 🟢 ENTREGUE (Etapa 15, 2026-08-28, commits `7f74b6c..a82ad43`) — no escopo medido
> que a etapa se propôs (a Fase 4 completa da spec original NÃO é isto; ver "O que esta
> feature NÃO é").**
> Design: `docs/superpowers/specs/2026-08-28-almoxarifado-etapa15-mobilidade-design.md`
> Plano: `docs/superpowers/plans/2026-08-28-almoxarifado-etapa15-mobilidade.md`
> Revisão adversarial (2 lentes): backend Aprovado (1 Minor → pendência 1 abaixo); front
> Needs-fix-round leve — 1 Important (RN-01, prefixo sem barra) + 2 Minor, todos
> reproduzidos e corrigidos em `a82ad43`.
>
> **Etapa 279 (2026-11-30, `13c8534b..`):** a tela Scanner aceita o **leitor de QR por USB** (item 1 de
> [leitor-usb.md](leitor-usb.md)) — campo **Leitor de QR** sempre visível e com foco, fora das maiúsculas, Enter = QR da
> câmera (**RN-07**), link com as letras trocadas (Caps Lock) corrigido. Plano:
> `docs/superpowers/plans/2026-11-30-almoxarifado-etapa279-leitor-de-qr-usb.md`.
>
> **Etapa 291 (2026-12-01, `e3cd5d21..`):** o leitor de QR por USB abre a etiqueta **em qualquer tela** (item 2 de
> [leitor-usb.md](leitor-usb.md)), sem abrir o Scanner, quando o cursor está fora dos campos (**RN-08**). Plano:
> `docs/superpowers/plans/2026-12-01-almoxarifado-etapa291-leitor-de-qr-em-qualquer-tela.md`.

## O que esta feature é

A fatia real da "Fase 4 — Mobilidade e automação" da spec original (seções 5, 13.2 e
1276-1283), medida antes de prometida (2026-08-28):

1. **Scanner de QR pela câmera do celular** — fecha o ciclo das etiquetas da 6c (imprime
   etiqueta → aponta a câmera → cai na tela certa já filtrada). Client-only.
2. **Assinatura digital + responsável pela retirada na entrega de requisição** — o item que a
   spec original pede por extenso ("Registrar responsável pela retirada. Coletar assinatura
   digital.") e que a spec 04 deixou como gancho para a Etapa 15.
3. **Balcão usável no celular** — as tabelas do módulo param de esconder colunas ≥4 no
   mobile (regra antiga de `Almoxarifado.css`); modais utilizáveis em tela pequena.

## O que esta feature NÃO é (decidido no design, com porquê)

- **Código de barras 1D** — nada no sistema gera 1D; ler o que não existe é feature morta.
- **Coletor físico dedicado** — hardware não confirmado; a câmera do celular é o hardware
  assumido. Esta linha dizia também "(coletores USB/Bluetooth emulam teclado e funcionariam nos
  campos de busca)" — **estava errado** (medido em 30/11/2026): o QR guarda um endereço, nenhuma
  busca o entende, e a caixa de colar do Scanner só aparece sem câmera e sobe o texto para
  maiúsculas. **O leitor USB está planejado em [leitor-usb.md](leitor-usb.md)** (🔴, não iniciado). *(Desde a Etapa 279 o
  item 1 dele está entregue: a tela Scanner aceita o leitor USB — 🟡 em leitor-usb.md; ler em qualquer tela continua fora.)*
  *(E desde a Etapa 291 o item 2 também: ler em qualquer tela, com o cursor fora dos campos — a frase "ler em qualquer tela continua fora"
  deixou de valer.)*
- **App nativo / PWA / offline** — sem demanda medida; o CRA responsivo cobre o balcão.
- **Fotografias na saída / endereçamento inteligente** — sem definição de negócio.
- **Flags `requer_assinatura`/`requer_termo` por tipo de material** — continuam mortas; a
  assinatura desta etapa é opcional sempre (RN-02: nunca bloqueia a entrega).

## Regras essenciais (RN — IDs usados nos testes e no manual)

- RN-01 scanner só navega para `/almoxarifado/...`
- RN-02 assinatura nunca bloqueia a entrega
- RN-03 assinatura só em ENTREGUE/PARCIALMENTE_ATENDIDA/ENCERRADA (409 literal)
- RN-04 assinatura append-only e auditada (`ASSINATURA_ENTREGA`)
- RN-05 escrita gateada por `separar_emitir`; leitura junto da requisição
- RN-06 mobile não esconde dado (scroll horizontal)
- RN-07 o texto que o leitor de QR por USB digita no campo **Leitor de QR** e confirma com Enter recebe exatamente o
  tratamento do QR lido pela câmera (a mesma RN-01 e a mesma correção de caixa da RN-279.04) — Etapa 279
- RN-08 em qualquer tela, a leitura do leitor USB (rajada de 12 teclas ou mais, no máximo 80 ms entre elas — até 3 pausas de até 500 ms depois do
  `http` —, começando por `http` e terminando em Enter) com o cursor fora dos campos abre a etiqueta pela mesma regra da RN-07; com o cursor num campo, a leitura fica no
  campo; num formulário ou com uma janela aberta, não abre e avisa — Etapa 291 (RN-291.01 a .11 no plano)

## Checklist (marcar com hash ao concluir)

- [x] Backend: tabela `assinaturas_entrega_almoxarifado` + `deliverySignatureService` +
      `POST /requisicoes/:id/assinatura-entrega` (multipart) + detalhe com
      `assinaturas_entrega` — testes `requisicaoAssinaturaEntrega.api.test.js` (9 cenários,
      matriz de 8 perfis, órfãos) — `fa119c8`
- [x] Scanner: `parseQrDestino` + tela `/almoxarifado/scanner` + item de menu — testes
      `scannerDestino.test.js` — `866d740` (merge `d92d0ae`); prefixo com barra obrigatória
      corrigido no fix round `a82ad43` (achado Important da revisão)
- [x] Front da assinatura: `AssinaturaCanvas` + etapa pós-entrega + botão avulso + exibição
      no detalhe — testes em `RequisicoesList.test.js` — `afff10f` (merge `2c03959`);
      asserts endurecidos e ✕ guardado em `a82ad43`
- [x] CSS mobile: fim do esconde-colunas, `.almox-table` com scroll, modal fullscreen —
      `ad4165d` (cherry-pick; o commit original `3ac777d` nasceu numa worktree com base
      errada e foi revalidado na branch da etapa)
- [x] Integração: jornada entregar→assinar (`requisicaoAssinaturaJornada.api.test.js`,
      motor real, saldo conferido) — `0cf94e1`
- [x] Leitor de QR por USB na tela Scanner (Etapa 279, RN-07 e RN-279.01 a .04): `corrigirCaixaDoLink` + testes em
      `scannerDestino.test.js` — `393e37a9`; campo sempre visível, foco, `data-sem-maiusculas`, Enter = `tratarTexto` +
      `ScannerAlmoxarifado.test.js` (12 cenários, com o ouvinte real das maiúsculas) — `a9f6cc4b`; Fase 5 (a permissão da câmera
      pendente não desfaz a leitura nem deixa a câmera ligada; +6 cenários, 18 no arquivo) — `f17b50d9`; plano `13c8534b`
- [x] Leitor USB em qualquer tela (item 2 de `leitor-usb.md`; Etapa 291, RN-08 e RN-291.01 a .11): `destinoDoTextoLido` e os
      avisos de caixa no util — `1095e1f8`; o detector da rajada + `leitorQrGlobal.test.js` (20 cenários) — `f0093080`; o ouvinte
      `LeitorQrGlobal` no `App.js` + `LeitorQrGlobal.test.js` (12 cenários, ouvinte real + correção de caixa + RN-01 + roteador) —
      `3893bdee`; Fase 5 (o Enter atrasado e a pausa no meio da leitura, RN-291.11; +4 cenários, 36 nos dois arquivos) — `d0137a64`;
      plano `821a7628`. *(Esta linha dizia "não feito, opcional: a estimativa o separou do item 1".)*
- [ ] A busca de Materiais/Lotes entende o link (item 3 de `leitor-usb.md`) — **não feito, dispensável desde a 291** (ler fora dos campos já
      abre o item); fica opcional, só se o uso com o leitor real mostrar leituras com o cursor na busca

## Pendências nomeadas (abertas ao fechar a etapa)

1. **Erro de nível multer vira 500 opaco nas 5 rotas de upload do módulo — e SÓ isso**
   (foto de material, certificado, comprovante de sucata, calibração e a assinatura nova):
   arquivo de tipo errado, >limite ou campo inesperado não chega ao `limparUploadOrfao` da
   rota — o multer barra antes (nada é gravado, **medido por sonda na revisão**: zero órfão,
   zero linha), mas o erro escapa para o handler global de `index.js:22971` e vira
   `{ error: 'Erro interno do servidor' }` com 500 (o `message` real só aparece com
   `NODE_ENV=development`), em vez de 400 com motivo. A rota nova seguiu o padrão da casa DE
   PROPÓSITO; o conserto certo é um error-handler de multer uniforme nas cinco rotas + teste
   de MIME/limite em cada uma.

   **RENOMEADA em 2026-08-28 (Etapa 20, `1b0f0e9..a3f5135`) — a redação anterior chamava as
   cinco de "rotas de upload defeituosas" em bloco, e isso deixou de ser verdade para uma
   delas.** `POST /materiais/:id/foto` **saiu** do conjunto no que era próprio dela: hoje
   responde 404 `Material não encontrado` para material inexistente (antes: 200 mentiroso),
   limpa o arquivo órfão em **toda** saída ≠ 200, apaga a foto anterior só depois do UPDATE e
   em try/catch, e audita a troca. O que a mantém **nesta** pendência é exclusivamente o 500
   opaco do multer, que é comum às cinco e não é da rota — quem ler "a rota de foto está
   quebrada" a partir daqui vai reabrir trabalho já feito.
2. **Scanner e assinatura sem teste em aparelho real** (câmera, toque, HTTPS) — letra F10
   das novidades; roteiro manual no guia.
3. **Flags `requer_assinatura`/`requer_termo` de `tipos_material_almoxarifado` continuam
   mortas** — ligar é decisão de negócio (B26 das novidades).

## Dependências

- Etiquetas QR da 6c (URLs que o scanner lê) — entregue.
- Fluxo de entrega de requisição da Etapa 3 (`PUT /entregar` intocado) — entregue.
- Padrão multipart + `limparUploadOrfao` (Etapas 9/9b) — entregue. **Mudou de lugar na Etapa 20
  (`6cb594e`):** a função saiu do closure de `extended.js` para
  `services/almoxarifado/uploadCleanup.js` e agora recebe o diretório como 2º argumento
  (`limparUploadOrfao(req, dir)`); `extended.js` a importa com o alias `limparUploadOrfaoEm`.
  Quem for mexer nas rotas de upload procura ali, não mais no closure.
