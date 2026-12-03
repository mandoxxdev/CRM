# Etapa 291 (crm) — Controle de Industrialização por Encomenda

Spec: `specs/modulo-comercial/01-controle-industrializacao/README.md`. Origem: `docs/superpowers/specs/2026-12-03-crm-industrializacao-prompt-original.pdf`.
Pedido: "Faça isso no módulo comercial por favor, me entregue pronto" (03/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-03_controle-de-industrializacao.*`.

## Regras de negócio

| ID | Regra | Cenário |
|---|---|---|
| RN-291.01 | Número de nota, série, número de orçamento e código de produto são **texto** em todo lugar (banco, API, XLSX). | NF `006668` continua `006668`; código `223.561` continua `223.561`. |
| RN-291.02 | Dinheiro em centavos inteiros, quantidade em ×10 000 inteiro. Nada de float no banco. | `1234.56` → 123456; `5.0000` → 50000. |
| RN-291.03 | `chave_acesso` é única: reimportar a mesma nota não duplica. Documento com o mesmo SHA-256 na mesma ordem não reprocessa — avisa "Este arquivo já está nesta ordem." | subir o mesmo XML duas vezes → 1 nota. |
| RN-291.04 | O tipo do arquivo vem do conteúdo: `<nfeProc`/`<NFe` → XML de NF-e; `%PDF` → PDF; JPEG/PNG → imagem; outro → erro "Formato não reconhecido (use XML de NF-e, PDF ou imagem)." | XML renomeado para .pdf é lido como XML. |
| RN-291.05 | Tipo da nota pelo **CFOP** (do item mais frequente): 1201/1202/1410/1411/1503/1553/1660-1662/2201/2202/2410/2411/2503/2553/2660-2662/5201/5202/5410/5411/5413/5503/5553/5556/5660-5662/6201/6202/6410/6411/6413/6503/6553/6556/6660-6662 → `devolucao`; 5901/5902/5924/5925/6901/6902/6924/6925/5949/6949 → `remessa`; resto → `venda`. | nota com CFOP 5556 → devolução, valor negativo na conta. |
| RN-291.06 | Validação: soma dos itens − desconto + IPI + frete (+ outras despesas) = total da nota, tolerância R$ 0,02; qtd × unitário = total do item (tolerância R$ 0,02); chave com 44 dígitos e DV módulo 11 válido; CNPJ do emitente cadastrado no Compras. Falhou → nota `precisa_revisao` com o campo marcado. **O total nunca é recalculado** — fica o do documento. | nota com desconto no rodapé: soma dos itens ≠ total, mas fecha com o desconto → ok. |
| RN-291.07 | Itens são chaveados por nota + **sequência** (o mesmo código pode vir duas vezes). | código 4710 duas vezes na nota → 2 itens. |
| RN-291.08 | XML → confiança 100% e `extraido` (salvo validação falha). PDF com texto sem XML da mesma chave → `precisa_revisao`. PDF escaneado/imagem → IA (se configurada) e **sempre** `precisa_revisao`; sem IA → `precisa_revisao` sem itens, para preencher à mão. Nunca grava nota "lida" em branco. | PDF sem texto e sem chave da IA → documento `precisa_revisao` com o motivo. |
| RN-291.09 | Industrialização por conta e ordem: o texto de `infAdic/infCpl` é guardado e mostrado (onde aparece "por conta e ordem"). | nota contra o cliente com "entregue por conta e ordem a GMP". |
| RN-291.10 | `material_bruto` = Σ total das notas `venda`; `devolucoes` = Σ total das `devolucao` (gravado **negativo**); `material_liquido` = bruto + devoluções. Remessa não entra. | |
| RN-291.11 | `total_pago` = Σ pagamentos (entrada + parcelas). `saldo_a_pagar` = pedido − pago − material líquido; com `material_deduz_do_pedido = 0`, pedido − pago. | |
| RN-291.12 | `total_orcado` = Σ total dos orçamentos; `diferenca` = material líquido − orçado. Positiva não é erro: mostrada por item. | |
| RN-291.13 | Refaturamento não é caso especial: devolução (negativa) e nova venda se anulam na soma, as duas aparecem. | venda 1000, devolução −300, refaturamento 300 → líquido 1000. |
| RN-291.14 | Saldo por item de orçamento = orçado − Σ faturado vinculado (acumulado entre notas; pode ficar negativo). | 260 kg orçados, 520 faturados → saldo −260. |
| RN-291.15 | Apuração ao vivo; "Gerar relatório" grava `ind_apuracao` (versão, snapshot JSON, quem, quando, arquivos) e o relatório sai do snapshot. | subir nota depois não muda a versão 1. |
| RN-291.16 | Vínculo por item: status `automatico` / `sugerido` / `confirmado` / `sem_orcamento`. Ordem: de-para salvo (fornecedor + código → item) → score (dimensões > descrição > quantidade > unitário). Score ≥ 0,75 e um candidato → `automatico`; ≥ 0,45 ou mais de um candidato acima → `sugerido`; abaixo → `sem_orcamento`. Só orçamentos do mesmo fornecedor e da mesma ordem. `sem_orcamento` não bloqueia a apuração. | |
| RN-291.17 | Confirmar ou escolher um vínculo grava o de-para (fornecedor_id + código do produto → orcamento_item_id). | a próxima nota com o mesmo código liga sozinha. |
| RN-291.18 | Valor informado à mão (pedido, pagamentos, deduz) guarda quem e quando. | |
| RN-291.19 | Proposta de várias páginas com o cabeçalho e o total repetidos: os itens acumulam, o total não (vale para a leitura por IA e para o preenchimento manual). | |
| RN-291.20 | Acesso: as rotas usam o portão do Comercial (`exigirComercialNasPropostas`). | usuário sem o Comercial → 403. |

## Contratos de API (prefixo `/api/comercial/industrializacao`, todas com login + portão do Comercial)

Valores em reais e quantidades vão e voltam como **texto decimal** (`"1234.56"`, `"5.0000"`), RN-291.02.

| Método e rota | Corpo | Resposta | Recusas (mensagem literal) |
|---|---|---|---|
| `GET /ordens?cliente_id=&status=` | — | `[{ id, codigo, cliente_id, cliente_nome, descricao, status, data_abertura, valor_pedido, material_liquido, saldo_a_pagar, ultima_movimentacao, pendencias }]` | — |
| `POST /ordens` | `{ cliente_id, descricao, valor_pedido?, material_deduz_do_pedido?, entrada?: { valor, data } }` | 201 `{ id, codigo }` | 400 "Escolha o cliente." / 400 "Cliente não encontrado." / 400 "Valor inválido: use números (ex.: 1234,56)." |
| `GET /ordens/:id` | — | `{ ordem, documentos, notas (com itens), orcamentos (com itens e saldo), pagamentos, apuracao, pendencias, versoes }` | 404 "Ordem não encontrada." |
| `PUT /ordens/:id` | `{ descricao?, status?, valor_pedido?, material_deduz_do_pedido? }` | `{ ok: true }` | 400 valor inválido / 400 "Status inválido." |
| `POST /ordens/:id/pagamentos` | `{ tipo: 'entrada'|'parcela', valor, data, observacao? }` | 201 `{ id }` | 400 "Tipo de pagamento inválido." / valor inválido / 400 "Informe a data do pagamento." |
| `DELETE /ordens/:id/pagamentos/:pid` | — | `{ ok: true }` | 404 "Pagamento não encontrado." |
| `POST /ordens/:id/documentos` (multipart `arquivos[]`, até 100) | — | `{ documentos: [{ id, nome, status, mensagem }] }` | 400 "Envie pelo menos um arquivo." |
| `POST /ordens/:id/documentos/:did/reprocessar` | — | `{ id, status, mensagem }` | 404 |
| `GET /ordens/:id/documentos/:did/arquivo` | — | o arquivo original | 404 |
| `PUT /notas/:nid` | campos do cabeçalho (`numero, serie, tipo, data_emissao, valor_*, fornecedor_id, revisado`) | `{ ok, validacao }` | 400 valor inválido |
| `PUT /notas/:nid/itens/:iid` | campos do item | `{ ok }` | 400 |
| `POST /notas/:nid/itens` / `DELETE /notas/:nid/itens/:iid` | item | 201 / ok | 400 |
| `PUT /itens/:iid/vinculo` | `{ orcamento_item_id | null }` | `{ ok, status }` (grava de-para, RN-291.17) | 400 "Este item de orçamento não é desta ordem." |
| `POST /ordens/:id/orcamentos` | `{ fornecedor_id?, fornecedor_nome?, numero, data_emissao, validade, condicao_pagamento, itens: [{ codigo, descricao, unidade, quantidade, valor_unitario, desconto, valor_total }], valor_ipi?, valor_total? }` | 201 `{ id }` | 400 "Informe o número do orçamento." |
| `PUT /orcamentos/:oid` / `DELETE /orcamentos/:oid` | idem | ok | 404 |
| `POST /ordens/:id/vincular` | — | `{ automaticos, sugeridos, sem_orcamento }` (refaz o automático; não mexe em `confirmado`) | — |
| `POST /ordens/:id/relatorio` | — | 201 `{ versao, xlsx_url, pdf_url }` (snapshot, RN-291.15) | — |
| `GET /ordens/:id/relatorio/:versao.(xlsx|pdf)` | — | o arquivo | 404 |

## Fase 2 — revisão do plano (agente fresco, 03/12/2026): 15 achados, todos incorporados

As RN acima valem com estas correções (o texto delas foi escrito antes da revisão; onde divergir, vale esta seção):

1. **Sinal da devolução:** `valor_total_centavos` é gravado **como veio no documento** (positivo); o sinal sai do `tipo`, só na apuração
   (RN-291.10). A validação compara valores do documento. Item de devolução entra **negativo** no faturado do orçamento; item de
   **remessa** fica fora do vínculo e do faturado. Devolução emitida pelo cliente/GMP: o fornecedor é o **destinatário** da nota.
2. **PDF: nota ou proposta?** PDF com chave de 44 dígitos ou com "DANFE" no texto é nota; o resto é proposta (orçamento). A finalidade
   pode ser trocada na revisão. **Nota não revisada entra na conta** e a apuração avisa "inclui N notas não revisadas" (o relatório leva
   o aviso).
3. **XML substitui a nota lida de PDF com a mesma chave**, preservando os vínculos `confirmado` pela sequência. Nota digitada à mão
   sem chave é deduplicada por CNPJ do emitente + número + série.
4. **Desvincular é decisão:** `PUT /itens/:iid/vinculo {null}` grava `confirmado` com orçamento nulo; o `/vincular` não mexe em
   `confirmado`. Não grava de-para.
5. **De-para entre ordens:** guarda fornecedor + código do produto → código e descrição normalizada do item de orçamento escolhido e é
   resolvido **dentro dos orçamentos da ordem atual**; mais de um destino → `sugerido`; unidade diferente nunca vira `automatico`.
6. **Revisado aceita a divergência:** `revisado=1` grava quem/quando e as divergências aceitas; a validação só volta a reprovar se os
   valores mudarem. Confiança por campo em `confianca` (JSON, 0–1); limite **0,9** (RN-291.21). Correção manual na revisão também guarda
   quem e quando.
7. **Reprocessar nota revisada é recusado:** "Esta nota já foi revisada; reprocessar desfaria as correções."
8. **Valor unitário em texto** com as casas do documento (até 10) — `valor_unitario` TEXT, conta qtd × unitário em BigInt. Fórmula da
   nota: vProd − vDesc + vST + vFCPST + vFrete + vSeg + vOutro + vII + vIPI = vNF (±0,02). Desconto do item de orçamento em **reais**.
9. **CFOP:** venda só por lista explícita (51xx, 54xx, 61xx, 64xx exceto os de devolução/remessa); fora das listas ou empate →
   `indefinido`, revisão, **fora da conta** até alguém escolher o tipo.
10. **Nota em outra ordem:** "Esta nota já está na ordem {codigo}." Rotas `DELETE /notas/:nid` e `DELETE /ordens/:id/documentos/:did`.
    Destinatário diferente do cliente da ordem (CNPJ) vira pendência (pode ser por conta e ordem — só avisa).
11. Rotas novas: `GET /ordens/:id/documentos` (a fila), `GET /itens/:iid/candidatos`. Importação **assíncrona**: `POST /documentos`
    responde 202 com os documentos `na_fila`; o processamento roda em seguida, um por vez. Recusas: "Envie no máximo 100 arquivos por
    vez." / "Arquivo grande demais (máximo 25 MB)." Status da ordem: `aberta`, `em_andamento`, `concluida`, `cancelada`. Status de
    documento: `na_fila`, `processando`, `extraido`, `precisa_revisao`, `erro`.
12. Pedido não informado → saldo `null` e "Informe o valor do pedido" (já na RN-291.11); o relatório leva o aviso.
13. Relatório: link de cada nota com **token assinado** (leitura do arquivo original sem login); seção "Fora do orçado" com o motivo;
    rodapé com versão, data e quem gerou; as três partes (cliente, GMP industrializadora, fornecedores). Snapshot =
    `{ ordem, cliente, apuracao, notas[itens], orcamentos[itens, saldos], pagamentos, fora_do_orcado, avisos, versao, gerado_por, gerado_em }`.
14. Ordem das tasks: T5 (vínculo) é **tronco** e vem antes de T6.
15. Fornecedor por **chave** = `fornecedor_id` ou CNPJ (o que houver); `/vincular` reassocia pelo CNPJ notas e orçamentos sem
    fornecedor que o Compras já cadastrou; trocar o fornecedor da nota limpa os vínculos não confirmados. Seed de exemplo **só** com
    `IND_SEED_EXEMPLO=1`.

## Tasks (tronco → galho)

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | `services/industrializacao/schema.js` — tabelas `ind_*` (criadas na primeira chamada) | tronco | ✅ `193c899` — o seed virou `scripts/seed-industrializacao-exemplo.js --aplicar` (divergência 1) |
| T2 | `numeros.js` (texto↔centavos/milésimos, unitário em BigInt) + `nfeXml.js` + `regrasFiscais.js` (CFOP, chave, DV) | tronco | ✅ `193c899` — `cfop.js` e `chave.js` viraram um arquivo só |
| T3 | `services/industrializacao/apuracao.js` — RN-291.10 a .14, testes dos casos de borda ANTES | tronco | ✅ `193c899` |
| T4 | `services/industrializacao/importacao.js` + `pdfTexto.js` — pipeline por arquivo (hash, tipo, XML/PDF texto/escaneado, validação, fila) | tronco | ✅ `193c899` |
| T5 | `services/industrializacao/vinculo.js` — RN-291.16/.17 | tronco (achado 14) | ✅ `193c899` |
| T6 | `routes/industrializacao.js` + montagem em `index.js` + `servico.js` | tronco | ✅ `193c899` |
| T7 | Telas (`client/src/components/industrializacao/`) + menu + rotas | galho (contra o contrato) | ✅ `35f1824` |
| T8 | `services/industrializacao/relatorio.js` — XLSX + PDF do snapshot | galho | ✅ `193c899` — PDF que falha não derruba a versão (divergência 3) |
| T9 | `services/industrializacao/leituraIA.js` — escaneado/imagem/proposta (fetch na API, só com chave) | galho | ✅ `193c899` (leitor simulado no teste) |
| T10 | Teste de integração pela rota: ordem → XMLs com os casos de borda → orçamento → vínculo → pagamentos → apuração → relatório → link | integração | ✅ `193c899` — 21/21; sabotagem: 8 vermelhos e de volta a 21/21 |

Executado em sequência numa sessão só (nenhum galho em paralelo: as telas dependiam do contrato que as rotas fecharam no mesmo dia).

## Onde a execução divergiu do plano

1. **Seed de exemplo** fora do boot: virou script à mão. Uma ordem fictícia criada no boot (ou com env esquecida ligada) se misturaria com as
   reais em produção.
2. **RN-291.05 e RN-291.10** valem com as correções da Fase 2 (achados 1 e 9), já escritas acima — a spec diz o que estava errado.
3. **Conferência ao vivo (Fase 4), 5 achados corrigidos antes do commit:** (a) PDF do relatório falhando (máquina sem Chrome) derrubava a
   versão inteira → a planilha sai e a tela avisa; (b) item de devolução sem orçamento aparecia positivo em "fora do orçado", como segunda
   compra → sai negativo e marcado; (c) descrição espremida palavra por palavra em tela estreita; (d) abas em duas linhas no celular;
   (e) XML de uma linha só na revisão → recuado. (a) e (b) ganharam teste com controle de sabotagem.
4. **Dois testes de guarda de outra etapa** ficaram vermelhos com trabalho desta semana que já estava no ar (RN-147: a 6ª rota da Lista de
   Preços; RN-154: o SeletorCliente) — réguas atualizadas em `4a18541`, sem mudar código.

## Verificação (03/12/2026)

- `test:api`: **715/725** arquivos na rodada completa. Dos 10 vermelhos, 2 eram réguas desatualizadas por trabalho desta semana
  (`listasNotificacoesPortao`, agora 10/10, e o RN-147 de `propostaModeloPortao`, agora 7/8) — `4a18541`. Os outros 8, nenhum desta etapa:
  só **"Could not find Chrome"** nesta máquina em `lembretesEValidadeDasPropostasNoDiaLocal`, `osModeloContratoPortao`,
  `propostaDocumentoDesconto`, `propostaItensIguais` e no 8º caso de `propostaModeloPortao`; BI-T01 (`propostaBilingueTemplate`) e BI-A06
  (`traducoesProposta`), já vermelhos antes; `propostaPdfExigeLogin` (rota de upload de outra etapa, já vermelho); `propostaItemInvalido`
  RN-143.05 (Chrome num caso e, no outro, vermelho também no commit anterior a esta sessão — conferido numa worktree).
- `test:almoxarifado` ok · `test:validation` 4/4 · `test:safealter` 3/3 · `test:sqlite` 16/16 · client **294 suítes / 3726 testes** ·
  `CI=true react-scripts build` ok.
- Ao vivo (servidor e build do clone, banco de teste): lista, sete abas, relatório v1 (XLSX aberto: 4 abas, identificadores texto, link
  assinado abre sem login e recusa token adulterado), celular.

## Retro (4 números)

- Rodadas de correção até verde: 1 por achado (nenhum teste falhou 3 vezes seguidas).
- Achados: Fase 2 — 15 reais; Fase 4 ao vivo — 5 reais, 0 ruído.
- Paralelismo: 0 galhos em paralelo.
- Defeito que escapou: preencher na próxima etapa.

## Próxima tarefa detalhada

**Conferir o PDF do relatório em produção** (único item 🟡): abrir uma ordem, *Gerar relatório*, baixar o PDF da versão. O que olhar: logo
da GMP, as três partes, a tabela "Fora do orçado" e o rodapé "Apuração versão N · gerada em … · por …" em toda página. Se sair errado, o
HTML está em `relatorio.js` (`gerarHtml`, `rodapePdf`) e o PDF vem de `gerarPdfDeHtml` do `index.js` (mesma fila serial da proposta).

Depois, se a empresa quiser leitura de escaneado e foto: `ANTHROPIC_API_KEY` no servidor (B4). Contrato que ela consome: `leituraIA.js`
devolve `{ finalidade: 'nota'|'proposta'|'outro', nota, proposta, campos_duvidosos }`; tudo o que ela lê vai para a revisão.
