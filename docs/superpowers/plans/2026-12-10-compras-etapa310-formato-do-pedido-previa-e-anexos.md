# Compras Etapa 310 — pedido de compra no formato novo, prévia e anexos do material

> Plano e registro da etapa (10/12/2026). Estimativa: itens 1 a 3 de
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (`c8ddca00`). Specs:
> `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.01, RN-PC.02) e `specs/modulo-compras/anexos-do-material/README.md`
> (RN-AM.01 a 05), `80dece41`. Prioridade dada pelo André em 10/12; a Etapa 309 (máscara de CNPJ do grupo) ficou pausada no stash.

## Contratos

- Documento: `gerarHTMLPedidoCompra` (função pura) — mesma entrada; saída em `@page { size: A4 landscape; margin: 12mm }`, colunas na ordem
  NCM, Qtde., Un, Valor Unitário, Valor Total, % IPI, Vl. IPI (`ipi_linha`), Peso Un (kg); `Total ICMS-ST` só com valor ≠ 0; `Local de
  entrega:` antes dos itens (um só); quadro `.total-pedido` no cabeçalho. Rotas sem mudança.
- Prévia: só tela — `GET /api/compras/pedidos/:id/documento` (existe desde a 78). Literal: *"A prévia mostra o pedido salvo. O que ainda não
  foi salvo não aparece."*.
- Anexos do material (novas): `GET|POST /api/compras/materiais/cadastro/:id/anexos`, `GET …/anexos/:anexoId/arquivo`,
  `DELETE …/anexos/:anexoId`. Portão do Compras (`leitura`; `escrita('editar_material')`). `POST` multipart: `arquivo` (obrigatório),
  `descricao` (opcional, 300). Erros: 400 *"Arquivo excede o limite de 50 MB"*, 400 *"Anexo deve ser PDF, imagem, planilha (xlsx) ou
  documento (docx)"*, 400 *"Arquivo é obrigatório"*, 404 *"Anexo não encontrado"* (inclusive anexo de outro material), 404 do pai
  inexistente (o serviço). Almoxarifado: `POST /api/almoxarifado/anexos` com `entidade=material` e `DELETE` de anexo de material → 403
  *"Os anexos do material são incluídos e removidos em Compras → Materiais."* (chave `ALMOX_CADASTRO_MATERIAL=liberado` devolve).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Documento A4 deitada (RN-PC.01) | tronco | feita — `54f8dec1`; 34/34 no `pedidoDocumentoHtml.test.js` (4 novos); controle positivo 4/4 |
| T2 | Prévia (RN-PC.02): `PreviaPedido.js` + botão no formulário e olho na lista | galho | feita — `c52895ab`; 6 cenários; controle positivo 4/4 |
| T3 | Anexos do material (RN-AM.01 a 05): rotas do Compras, recusa no Almoxarifado, seção na tela | tronco+galho | feita — `cf9ea92a`; 6 cenários de rota + 3 de tela; controle positivo 5/5 servidor, 4/4 tela |
| T4 | Fechamento | — | ver o fim |

Divergências do previsto:
- O teste de colunas da OS por item (`comprasPedidoOsPorItem`) contava 11/10 colunas; com a Vl. IPI são 12/11 (corrigido no T1).
- `anexoDocumento.api.test.js` usava o material como entidade de exemplo do mecanismo genérico e passou a ligar a chave de reversão
  (o mecanismo não mudou; a recusa tem teste próprio).
- O teste da foto em `MateriaisCompras.test.js` pegava o primeiro `input[type=file]`; com a seção Anexos, aponta para o de imagem.
- Um cenário de anexo numa requisição (a metade positiva da RN-AM.04) estava protegido por `catch` e não rodava; achado ao rodar sem o
  `catch` (faltavam `solicitante_id` e `solicitante_nome`) e corrigido.

## Próxima tarefa detalhada — item 4 da estimativa: fim da "OS digitada"

> **Feita na Etapa 311** (`422fd0dc`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa311-so-os-cadastrada.md`.

- Tela: `client/src/components/compras/PedidoCompraForm.js:1006-1029` — tirar a opção `__digitar__` ("OS não cadastrada — digitar") e o
  campo *OS digitada*; pedido antigo com `os_texto` mostra o texto só para leitura, com a opção de escolher uma OS cadastrada (que limpa o
  texto ao salvar).
- Servidor: `pedidoCompraService.js:285, 322` — `os_texto` novo passa a ser recusado no `POST`; no `PUT`, manter o gravado é aceito, trocar
  por outro texto não. Literal a definir no plano da etapa. O documento (`linhaOs`) continua imprimindo o texto antigo.
- Testes: `comprasPedidoOsTexto.api.test.js` (13) muda de sentido — a Etapa 192 que o criou está registrada como B no documento de novidades;
  a correção da spec tem de dizer que a OS digitada saiu por pedido do Compras (03/12).
- Depois: item 5 (OS do item só cadastrada, `PedidoCompraForm.js:1212`, `itens_pedido_compra.os_texto`).

## Retro (4 números)

- Rodadas de correção até verde: 2 (colunas da OS por item; foto x anexo no teste da tela).
- Achados de revisão: a revisão adversarial separada não rodou nesta etapa; os controles positivos (17 sabotagens) cobriram as regras.
- Paralelismo: 0 galhos em paralelo (três frentes pequenas, em sequência).
- Defeito que escapou: — (preencher na próxima).

## Verificação final (10/12/2026, medida)

- `npm run test:api`: **723/726** na rodada completa; das 3 falhas, `urlUploadAssinada.api.test.js` era desta etapa (o cenário "os anexos da
  Etapa 32 continuam funcionando" anexava num **material** pelo Almoxarifado — agora 403; passou a anexar numa requisição, 15/15). As outras
  duas **não são desta etapa** e já falhavam pelo que veio de Propostas: `propostaPdfExigeLogin` (rota aberta nova
  `GET /api/uploads/grupos-produtos/:arquivo` no `index.js`, de `f9a0490e`) e `propostaBilingueTemplate` (BI-T01, pt-BR byte a byte).
  Ficam registradas, sem correção aqui (área de Propostas).
- `test:almoxarifado`, `test:validation`, `test:safealter`, `test:sqlite`: verdes (saída 0). `pedidoDocumentoHtml.test.js`: 34/34.
- Tela: `react-scripts test` **295/295 suítes, 3735/3735**; `CI=true react-scripts build`: *Compiled successfully*.
