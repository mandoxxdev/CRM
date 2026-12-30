# 02 — Fluxo de caixa e bancos: criar e editar

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 373, `f26f8a3f` servidor e `fc8f3376` tela); clique na tela feito na **Etapa 387** (29/12/2026): os passos
> 3 a 5 da 373 passaram (lançamento, troca Entrada/Saída, exportação, conta bancária com saldo negativo no painel). O que resta é só a resposta à
> **B1834** (a baixa lança no fluxo de caixa?).

As duas listas existiam, mas **Novo** e **Editar** não abriam formulário e nada gravava nas tabelas `fluxo_caixa` e `bancos`. No menu, os bancos
aparecem como **Conciliação Bancária**; a tela é o cadastro das contas bancárias e do saldo delas, não uma conciliação.

## Regras

- **RN-F2.06** Lançamento: data, descrição, tipo (*entrada* ou *saída*) e valor obrigatórios; categoria e observações opcionais. Valor maior que zero:
  o sinal vem do tipo. A data pode ser futura (B1835).
- **RN-F2.07** Conta bancária: nome e saldo obrigatórios; banco, agência, número da conta e tipo opcionais. O saldo aceita zero e **negativo**.
- **RN-F2.08** Editar e excluir seguem as contas: grava só o que mudou, quem abriu antes da mudança do outro é recusado (409), e criar, alterar e
  excluir ficam na aba **Logs**. A baixa de uma conta não lança no fluxo de caixa nem mexe no saldo (B1834).

## Contrato

Tudo sob `/api/financeiro`, com o módulo Financeiro. `:lista` = `fluxo-caixa` ou `bancos`.

| Porta | Corpo | Resposta |
|---|---|---|
| `GET /fluxo-caixa` | `?periodo` | a lista, a mais nova primeiro |
| `GET /fluxo-caixa/sugestoes` | | `{ categorias }` |
| `GET /bancos` | `?search` | a lista, por nome |
| `GET /:lista/:id` | | o item |
| `POST /:lista` | os campos | 201 e o item |
| `PUT /:lista/:id` | os campos que mudam + `updated_at` lido (opcional) | o item |
| `DELETE /:lista/:id` | | `message` |

Motor: `server/services/financeiro/caixa.js`; a leitura de valor, data e texto é a mesma das contas (`campos.js`).

## Checklist

- [x] Criar, abrir e editar, com registro em Logs; listas fora do `index.js` — `f26f8a3f`
- [x] Formulários e **Exportar Excel** do fluxo de caixa — `fc8f3376`
- [ ] Lançar sozinho ao dar baixa numa conta — aguarda a resposta à **B1834**
- [ ] Saldo do banco calculado pelos lançamentos — fora do escopo: o lançamento não diz de que banco é
- [ ] Conciliação com o extrato — não pedida
