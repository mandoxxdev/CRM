# Controle de Industrialização por Encomenda (Comercial)

> **Status:** 🟡 entregue e testado, falta conferir em produção — Etapa 291 (03/12/2026, `6b84715` a `35f1824`). Para 🟢: abrir o **PDF** do
> relatório em produção (não foi gerado aqui: máquina sem Chrome) e decidir a chave da IA (B4 do documento de novidades).
> Origem: `docs/superpowers/specs/2026-12-03-crm-industrializacao-prompt-original.pdf` (prompt do Matheus, 03/12/2026).
> Plano: `docs/superpowers/plans/2026-12-03-crm-etapa291-controle-de-industrializacao.md`. Uso: `docs/comercial-guia-industrializacao.md`.

## O que é

O cliente compra o material **em nome dele** e manda entregar na GMP (industrialização por conta e ordem). A ordem de industrialização
mostra quanto desse material entrou — amarrado a fornecedor, nota fiscal e orçamento — e quanto o cliente ainda tem a pagar.

Fluxo: criar a ordem (cliente do CRM) → subir em lote XML de NF-e, DANFE em PDF e propostas dos fornecedores → o sistema extrai e grava →
revisão do que ficou duvidoso → cada item de nota amarrado ao item do orçamento → valor do pedido e pagamentos informados à mão →
apuração (material líquido, saldo a pagar) → relatório XLSX + PDF congelado numa versão.

## Decisões desta implementação (o que diverge do prompt e por quê)

| Prompt | Aqui | Por quê |
|---|---|---|
| tabela `fornecedor` própria | a tabela `fornecedores` do **Compras** | CLAUDE.md, "cadastro é do Compras" (12/11/2026). Nota de emitente não cadastrado guarda razão social e CNPJ do documento e avisa; o cadastro é feito no Compras. |
| `decimal(15,2)` / `decimal(15,4)` | inteiros: **centavos** (`*_centavos`) e **décimos de milésimo** (`*_milesimos`, ×10 000); unitário em TEXTO com as casas do documento | o SQLite não tem decimal; inteiro é exato e cumpre "nada de float". A API entrega e recebe reais/quantidades como texto decimal ("1234.56"). |
| baixar o XML pela chave | não baixa (SEFAZ exige certificado) | PDF com texto: acha a chave de 44 dígitos; se o XML da mesma chave já foi importado, o PDF vira só o arquivo da nota; o XML que chega depois substitui a nota lida do PDF. |
| modelo de visão | API da Anthropic por `fetch` (sem pacote novo), **só com `ANTHROPIC_API_KEY` no servidor** | sem a chave, o escaneado fica para lançar à mão — nunca nota em branco. |
| tabelas sem prefixo | prefixo `ind_` (`ind_ordem`, `ind_nota_fiscal`…) | `orcamento`, `documento`, `pagamento` e `nota_fiscal` são nomes genéricos demais numa base com 300 tabelas. |
| seed com ordem de exemplo (no migration) | script **à mão**, `server/scripts/seed-industrializacao-exemplo.js --aplicar` | no boot, a ordem fictícia se misturaria com as reais em produção. |

## Correções desta spec (o que ela dizia e estava errado)

- **Isto dizia** (plano, RN-291.05) "resto → `venda`" para CFOP fora das listas; **estava errado** pela revisão da Fase 2 (achado 9): CFOP
  fora das listas ou empate é `indefinido`, vai para a revisão e fica **fora da conta** até alguém escolher. O código segue a Fase 2.
- **Isto dizia** (plano, RN-291.10) que a devolução é gravada negativa; **estava errado** (achado 1): grava-se o valor do documento
  (positivo) e o sinal sai do tipo, só na apuração.
- **Isto dizia** (plano, tasks T1/T2) arquivos `cfop.js` e `chave.js` e seed no `schema.js`; o código tem `regrasFiscais.js` (CFOP, chave e
  DV juntos) e o seed virou script à mão (decisão acima).

## Checklist

- [x] Banco (tabelas `ind_*`, criadas na primeira chamada) — `193c899`. Ordem de exemplo: script à mão — `193c899` (ver decisões).
- [x] Ordem: criar, editar, pagamentos (quem e quando) — `193c899`
- [x] Importação em lote (hash, tipo pelo conteúdo, fila assíncrona um por vez, status por arquivo) — `193c899`
- [x] XML de NF-e (determinístico, com ST, FCP-ST, seguro, II e local de entrega) — `193c899`
- [x] PDF com texto (chave de acesso; dedupe contra o XML; nota × proposta) — `193c899`
- [x] Validação automática (soma, fórmula do total, item com unitário exato, chave com DV, CNPJ cadastrado) — `193c899`
- [x] Apuração (RN-291.10 a .15) com os casos de borda testados — `193c899`
- [x] Vínculo item × orçamento (de-para aprendido) e revisão — `193c899` (servidor), `35f1824` (telas)
- [x] Telas (lista, documentos, revisão, notas, materiais, orçamentos, apuração) + menu — `35f1824`
- [x] Relatório XLSX (4 abas) + PDF a partir do snapshot; PDF que falha não derruba a versão — `193c899`, `35f1824`
- [x] PDF escaneado / imagem / proposta (IA, só com chave configurada) — `193c899`. **Testado com leitor simulado**; sem chave real aqui.
- [ ] PDF do relatório conferido aberto — **não feito aqui**: a máquina não tem Chrome (os testes de PDF da proposta falham pelo mesmo
      motivo). O código é o mesmo Chromium da proposta; conferir no primeiro uso em produção.

Testes: `server/tests/api/industrializacaoFluxo.api.test.js` (21, pela rota), `industrializacaoApuracao.api.test.js` (9),
`client/src/components/industrializacao/formato.test.js` (5) e `xmlLegivel.test.js` (1).
