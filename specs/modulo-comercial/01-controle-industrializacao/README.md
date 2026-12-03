# Controle de Industrialização por Encomenda (Comercial)

> **Status:** 🟡 em construção — Etapa 291 (03/12/2026). Origem: `docs/superpowers/specs/2026-12-03-crm-industrializacao-prompt-original.pdf`
> (prompt do Matheus, 03/12/2026). Plano: `docs/superpowers/plans/2026-12-03-crm-etapa291-controle-de-industrializacao.md`.

## O que é

O cliente compra o material **em nome dele** e manda entregar na GMP (industrialização por conta e ordem). A ordem de industrialização
mostra quanto desse material entrou — amarrado a fornecedor, nota fiscal e orçamento — e quanto o cliente ainda tem a pagar.

Fluxo: criar a ordem (cliente do CRM) → subir em lote XML de NF-e, DANFE em PDF e propostas dos fornecedores → o sistema extrai e grava →
revisão do que ficou duvidoso → cada item de nota amarrado ao item do orçamento → valor do pedido e pagamentos informados à mão →
apuração (material líquido, saldo a pagar) → relatório XLSX + PDF congelado numa versão.

## Decisões desta implementação (o que diverge do prompt e por quê)

| Prompt | Aqui | Por quê |
|---|---|---|
| tabela `fornecedor` própria | a tabela `fornecedores` do **Compras** | CLAUDE.md, "cadastro é do Compras" (12/11/2026): fornecedor é cadastro do Compras. Nota de emitente não cadastrado guarda razão social e CNPJ do XML e aparece na revisão; o cadastro é feito pela porta do Compras (botão leva para Compras → Fornecedores). |
| `decimal(15,2)` / `decimal(15,4)` | inteiros: **centavos** (`*_centavos`) e **décimos de milésimo** (`*_milesimos`, ×10 000) | o SQLite não tem decimal; inteiro é exato e cumpre "nada de float". A API entrega e recebe reais/quantidades como texto decimal ("1234.56"). |
| baixar o XML pela chave | não baixa (SEFAZ exige certificado) | PDF com texto: acha a chave de 44 dígitos; se o XML da mesma chave já foi importado, o PDF vira só o arquivo da nota; senão, lê o texto e vai para a revisão. |
| modelo de visão | API da Anthropic por `fetch` (sem pacote novo), **só com `ANTHROPIC_API_KEY` no servidor** | sem a chave, o escaneado entra em "precisa de revisão" para preencher à mão — nunca nota em branco. |
| tabelas sem prefixo | prefixo `ind_` (`ind_ordem`, `ind_nota_fiscal`…) | `orcamento`, `documento`, `pagamento` e `nota_fiscal` são nomes genéricos demais numa base com 300 tabelas. |

## Checklist

- [ ] Banco (tabelas `ind_*`) e ordem de exemplo
- [ ] Ordem: criar, editar, pagamentos (quem e quando)
- [ ] Importação em lote (hash, tipo pelo conteúdo, status por arquivo)
- [ ] XML de NF-e (determinístico)
- [ ] PDF com texto (chave de acesso; dedupe contra o XML)
- [ ] Validação automática (soma, item, chave com DV, CNPJ cadastrado)
- [ ] Apuração (RN-291.10 a .15) com os casos de borda testados
- [ ] Vínculo item × orçamento (de-para aprendido) e revisão
- [ ] Telas (lista, documentos, revisão, notas, materiais, orçamentos, apuração)
- [ ] Relatório XLSX (4 abas) + PDF a partir do snapshot
- [ ] PDF escaneado / imagem (IA, só com chave configurada)
