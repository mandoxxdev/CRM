# Estimativa 01/12/2026 — leitor de QR por USB em qualquer tela (item 2 de `leitor-usb.md`)

Etapa 291 (almoxarifado, so cliente). Spec: `specs/modulo-almoxarifado/24-mobilidade/leitor-usb.md`, item 2 ("Ler o QR em qualquer tela"),
ja estimado em 1h30 na lista de 30/11 (`docs/estimativas/2026-11/estimativa_2026-11-30_leitor-de-qr-usb.txt`, item 2).

Medido antes (Fase 0, sobre `8808f07a`, lido no codigo):
- Nenhum ouvinte global que transforme rajada de teclado em navegacao. Ouvintes de `keydown` em `window` hoje: `Layout.js:145`
  (atalhos com Ctrl/F1), `BuscaGlobal.js:78` (so Esc), `useAtalhoF2.js:40`, `FornecedorModal.js:83`, `ModalGrafico.js:231` (setas) — nenhum
  reage a letra solta.
- O leitor ja e ESPERADO dentro de campos: "Confirmar endereco lido" da movimentacao (`MovimentacoesAlmoxarifado.js:656-657`) e da entrega
  (`RequisicoesList.js:1408`) usam `extrairCodigoLido` sobre o link digitado no campo; o campo do Scanner (Etapa 279) tambem. Logo, com o foco num
  campo, o ouvinte novo NAO pode agir.
- Contrato pronto da 279: `parseQrDestino`, `corrigirCaixaDoLink` (`client/src/utils/scannerDestino.js`), `AVISO_CAIXA` (`ScannerAlmoxarifado.js:13-16`).
- Ponto de montagem: dentro do `<Router>` do `App.js:696` (precisa de `useNavigate`).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ler o QR em qualquer tela | 1h30 | fatia de tela com regra ~45 min a 1h; o item 1 (Etapa 279) mediu 0,8 h; este tem ouvinte global, deteccao de rajada e o Enter de botoes | 1h30 | Etapa 291, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa291-leitor-de-qr-em-qualquer-tela.md` | horas.js, grupo "Etapa 291" | 0,3 h | 30min | `e3cd5d21`, `1095e1f8`, `f0093080`, `3893bdee`, `821a7628`, `d0137a64`, `a900d866` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 291=Etapa 291|qualquer-tela"`

## Fechamento (01/12/2026)

Execucao medida 0,3 h pelo horas.js (`--desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 291=Etapa 291|qualquer tela"`, medida depois do commit
de fechamento `a900d866`) -> realizado 30min (minimo da regua). Estimado 1h30, realizado 30min: bem abaixo da regua — o contrato pronto da 279
(a correcao de caixa e a RN-01) cobriu a decisao de destino, e as duas revisoes rodaram em paralelo com o codigo e a documentacao; a espera das
suites (~25 min, sozinhas) nao entra no horas.js. A regua do passo 3 ("fatia de tela com regra ~45 min a 1h") ja cobria isto melhor que o 1h30
herdado da lista de 30/11, que foi mantido por ja ter sido enviado. Conclusao para o WhatsApp: `conclusao_2026-12-01_leitor-de-qr-em-qualquer-tela.txt`.
