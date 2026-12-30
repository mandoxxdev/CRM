# 01 — Contas a pagar e a receber: criar, editar e dar baixa

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 372, `24260a72` a `55f21c92`); clique na tela feito na **Etapa 387** (29/12/2026): os 9 passos do
> roteiro da 372 passaram (tabela em `docs/superpowers/plans/2026-12-29-crm-etapa387-clique-na-tela.md`). O que resta é só a resposta às decisões **B1825 a B1831** — nenhuma
> falha de tela ficou aberta.

A conta a pagar só nascia pela nota fiscal; a conta a receber não nascia por lugar nenhum; nada marcava uma conta como paga. Agora as duas listas
têm **Nova Conta**, **Editar**, **Pagar/Receber**, **Desfazer baixa** e **Excluir**.

## Regras

- **RN-F1.01** Criar: descrição, valor e vencimento obrigatórios; fornecedor (ou cliente), categoria e observações opcionais. Nasce sempre
  *pendente*, qualquer que seja o status enviado.
- **RN-F1.02** Valor maior que zero, até duas casas, no máximo R$ 999.999.999,99; vencimento uma data de verdade entre 2000 e 2100.
- **RN-F1.03** Editar: o campo que não veio fica como está; o que veio igual não é validado nem regravado.
- **RN-F1.04** Duas abas: quem abriu a conta antes da mudança do outro é recusado, na edição e na baixa.
- **RN-F1.05** Baixa total: grava o status (*pago*/*recebido*) e a data. O estado é conferido na própria gravação: dois cliques, uma baixa.
  *(Desde a Etapa 378 a baixa é um pagamento — do que falta, quando o valor não vem — e a situação sai da soma; RN-F3.xx em `03-baixa-parcial`.)*
- **RN-F1.06** Data da baixa obrigatória e não futura (hoje = dia de Brasília).
- **RN-F1.07** Com baixa: valor e vencimento não mudam e a conta não é excluída; **Desfazer baixa** devolve a conta a *pendente* e apaga a data.
  *(Desde a Etapa 378: a trava vale com qualquer pagamento, inclusive na parcial, e o **Desfazer baixa** desfaz o último pagamento — RN-F3.08/09.)*
- **RN-F1.08** Conta gerada por nota: valor e fornecedor não mudam; o resto muda. Desde a Etapa 373 a ligação é `contas_pagar.recebimento_id`
  (vale para todas as parcelas); as contas de antes continuam reconhecidas por `recebimentos_material_almoxarifado.contas_pagar_id`.
- **RN-F1.09** Sugestões: só nomes (cadastros ativos e nomes já usados) e categorias já usadas. Não cria cadastro.
- **RN-F1.10** Todas as portas exigem o módulo Financeiro.
- **RN-F1.11** Painel: a conta com baixa conta uma vez, no mês da baixa; sem a data, no do vencimento.
  *(Desde a Etapa 378: cada pagamento conta no mês dele, pelo valor pago de fato; a conta quitada antes da 378 segue esta regra — B1895.)*

## Contrato

`:lista` = `contas-pagar` ou `contas-receber`; a pessoa é `fornecedor` ou `cliente`. Tudo sob `/api/financeiro`.

| Porta | Corpo | Resposta |
|---|---|---|
| `GET /:lista` | `?search&status&periodo` | a lista, com `situacao` |
| `GET /:lista/sugestoes` | | `{ nomes, categorias }` |
| `GET /:lista/:id` | | a conta, com `situacao` e `de_nota` |
| `POST /:lista` | `descricao, valor, data_vencimento` + opcionais | 201 e a conta |
| `PUT /:lista/:id` | os campos que mudam + `updated_at` lido (opcional) | a conta |
| `POST /:lista/:id/baixa` | `data` + `updated_at` lido (opcional) | a conta |
| `POST /:lista/:id/desfazer-baixa` | | a conta |
| `DELETE /:lista/:id` | | `message` |

Recusas: 400 (dado inválido), 403 (sem o módulo), 404 (*"Conta não encontrada. Atualize a lista."*), 409 (estado). As frases estão em
`server/services/financeiro/contas.js` (`M`) e, com o cenário, na seção da Etapa 372 das novidades.

## Checklist

- [x] Painel fora do `index.js`, com a regra do mês da baixa — `24260a72`
- [x] Rotas de criar, editar, baixa, desfazer, excluir e sugestões — `cff82763`
- [x] Formulário, janela Pagar/Receber, Desfazer baixa — `55f21c92`
- [x] Registro na aba **Logs** (tipo *Alteração*, módulo Financeiro) — `cff82763`
- [x] Baixa parcial — **feita na Etapa 378** (`e4603974`, `d2e07d32`), na spec `03-baixa-parcial`. Este item dizia "fora do escopo combinado (B1828)"; a B1828 foi fechada pela B1893
- [ ] Baixa lançada no fluxo de caixa ou no saldo do banco — não lança, de propósito, até a resposta à **B1834** (Etapa 373)
- [ ] Contas repetidas (aluguel de todo mês) e anexo do comprovante — não pedidos
