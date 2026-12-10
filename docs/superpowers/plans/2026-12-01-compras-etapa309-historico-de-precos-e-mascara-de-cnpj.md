# Compras Etapa 309 — histórico de preços na ordem certa e máscara de CNPJ na janela do grupo

> Plano da etapa (01/12/2026; parado pelo contrato no mesmo dia e retomado em 10/12/2026). Estimativa: itens 1 e 2 de
> `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md` (`17de0faa`, 45min + 45min). A estimativa de 01/12
> (`bd505601`, so no stash) nunca foi enviada nem empurrada e foi substituida por essa. Numeração unificada: continua da 308 (Compras).

## Por que esta

A "próxima tarefa detalhada" da 308 nomeia os dois candidatos sem resposta de negócio pendente:
1. **G19** — o histórico de preços do material (Etapa 214) põe no fim, sem data, o pedido ou a cotação antigos gravados com data **em
   branco**; a 308 criou para o último preço a régua certa (`DATA_DO_PEDIDO`).
2. **Máscara de CNPJ** na janela *Editar fornecedor* do grupo homologado (próxima tarefa da 307): hoje texto livre; a ficha mascara.

## Fase 0 — medido (sobre `eaab4349`)

- `server/services/compras/fornecedoresDoMaterial.js:194` `historicoDePrecos`: `COALESCE(c.data_cotacao, date(c.created_at))` e
  `COALESCE(p.data_pedido, date(p.created_at))` — só troca NULL. `''` ordena como a menor data (fim da lista, `ORDER BY data DESC`) e a tela
  (`HistoricoDePrecos.js:11`, `dataBR`) mostra "-". `date(created_at)` é o dia em **UTC** (pedido lançado às 22h de Brasília cai no dia
  seguinte). Status comparado com `COALESCE(status, '')` puro: `'Cancelado'` ou `'cancelado '` entram (a 308 usa `LOWER(TRIM(…))`).
  Preço gravado como texto (`'12,50'`) chega à tela como `"12,50"` e `Number('12,50')` → **"R$ NaN"** (`HistoricoDePrecos.js:10`) —
  reproduzido o mesmo achado na Fase 5 da 308 para o último preço.
- `server/services/compras/ultimosPrecos.js:35` `DATA_DO_PEDIDO` = `substr(COALESCE(NULLIF(TRIM(p.data_pedido), ''), date(p.created_at,
  '-3 hours')), 1, 10)` — a régua a compartilhar.
- Teste do histórico: `server/tests/api/historicoDePrecos.api.test.js` (5 cenários, porta real `portaCompras.leitura`).
- `client/src/components/FornecedoresDoGrupo.js:380` (`grupo-editar-cnpj`): `onChange` grava o texto cru; `abrirEdicaoFornecedor` (:95)
  `setEditCnpj(f.cnpj || '')`. A ficha (`compras/FornecedorFicha.js:77,368-369`): `formatarCNPJCompleto` na carga, `formatarCNPJ` ao
  digitar, `inputMode="numeric"`. Funções em `client/src/utils/cnpj.js`.
- Suíte do modal: `client/src/components/FornecedoresDoGrupoAvisos.test.js` (307, monta pelo `AppRoutes`). O (307c) digita `"DE 123"` e
  espera **nenhum** aviso — com a máscara o campo vira `"123"` e, ao sair, avisa: o cenário muda (RN-309.06).

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B112 — o histórico de preços tira a linha com preço gravado como texto que não é número** (`typeof(valor_unitario) = 'text'`; o
  SQLite converte `'12.50'` em número na gravação, então só sobra texto o que não é número, como `'12,50'` ou `''`). **Descartado:** a tela
  mostrar "-" no lugar de "R$ NaN" (a linha ficaria sem preço num quadro que só existe para mostrar preço); tirar também o preço NULL ou
  zero (pedido sem preço fechado é caso real, B (192); hoje aparece "R$ 0,00" e continua — fora do escopo). Reversível: uma condição do
  `WHERE`.
- **B113 — a máscara do grupo é a da ficha, sem diferença**: ao digitar só ficam dígitos (até 14) — **inclusive** quando o campo abriu com
  texto livre antigo (`ISENTO`): a primeira tecla apaga as letras, como na ficha desde a Etapa 34. **Descartado:** só mascarar quando o
  texto não tem letra (a ficha não faz assim e as duas telas divergiriam). O `PUT` passa a levar o CNPJ com a máscara quando o campo foi
  mexido ou quando abriu com 14 dígitos puros — igual à ficha.

## Regras de negócio

- **RN-309.01 — a data do documento no histórico.** Pedido: `data_pedido`; cotação: `data_cotacao`. Vazia, em branco ou NULL → a data de
  criação no dia de Brasília (`date(created_at, '-3 hours')`); só os 10 primeiros caracteres. **Mesma expressão** do último preço
  (código compartilhado: `dataDoDocumentoSql(alias, coluna)` em `ultimosPrecos.js`; `DATA_DO_PEDIDO` passa a ser
  `dataDoDocumentoSql('p', 'data_pedido')`). A ordem continua `data DESC, origem DESC, documento_id DESC, linha_id DESC`.
  Cenário: pedido com `data_pedido = ''` criado `2026-11-20 01:30:00` (UTC) → data `2026-11-19`, entre um pedido de `2026-11-25` e uma
  cotação de `2026-11-10`.
- **RN-309.02 — preço ilegível fora do histórico** (B112): linha com `typeof(valor_unitario) = 'text'` não aparece (cotação e pedido).
  NULL e zero continuam aparecendo.
- **RN-309.03 — status sem caixa e sem espaço** (régua da 308): cotação `cancelado` e pedido `cancelado`/`rejeitado` ficam fora mesmo
  gravados como `'Cancelado'` ou `' rejeitado '`.
- **RN-309.04 — máscara ao digitar** no `grupo-editar-cnpj`: `formatarCNPJ` (só dígitos, no máximo 14, `00.000.000/0000-00` progressiva);
  `inputMode="numeric"`. Digitar `11222333000181` → `11.222.333/0001-81`; colar 15 dígitos → os 14 primeiros, mascarados.
- **RN-309.05 — ao abrir** a janela: `formatarCNPJCompleto` — 14 dígitos (puros ou só com `.`, `/`, `-`) abrem mascarados; qualquer outra
  coisa (`ISENTO`, `11.222`, `11 222 333 0001 81`, `CNPJ 11.222…`) abre **como está**.
- **RN-309.06 — os avisos da 307 continuam** sobre o valor mascarado; o `PUT` leva o texto do campo (`trim`). Com a máscara, letra não
  entra digitando (B113): `"DE 123"` vira `"123"`, e ao sair do campo avisa *"CNPJ inválido. Verifique os dígitos."*. O caso de 15 dígitos
  da RN-307.01 deixa de existir.

## Contrato

Sem rota nova. `GET /api/compras/materiais/cadastro/:id/historico-precos` — mesma forma de resposta (lista de
`{ origem, documento_id, numero, data, status, fornecedor_id, fornecedor_nome, quantidade, unidade, valor_unitario, linha_id }`), mesma porta;
muda só `data` (RN-309.01) e quais linhas entram (RN-309.02/03). `PUT /api/compras/fornecedores/:id` sem mudança no servidor.

## Fluxo até o último gesto

Histórico: Compras → Materiais → editar material → seção Fornecedores → quadro *Histórico de preços* (lê a rota) → filtro por fornecedor
(local) — a data nova é texto `AAAA-MM-DD`, a tela formata partindo o texto (sem `new Date`), nada a mudar na tela.
Grupo: Compras → Fornecedores homologados → grupo → lápis → janela (abre com `formatarCNPJCompleto`) → digitar (máscara + avisos) →
**Salvar** (`PUT` com o texto do campo) → recarrega a lista (`loadData`) → reabrir mostra o gravado (já mascarado).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor: `dataDoDocumentoSql` em `ultimosPrecos.js`; `historicoDePrecos` com a data, o filtro de preço texto e o status sem caixa; testes novos em `historicoDePrecos.api.test.js` (RN-309.01 a 03; integração: pedido e cotação criados pelo `POST` real, data apagada por `UPDATE` como o legado) | tronco | feita (10/12): 8/8 no historico, 12/12 no ultimo preco; controle positivo: 6 sabotagens (data de cotacao e de pedido, preco texto nos dois lados, caixa e espaco do status), cada uma derrubou o cenario da sua RN |
| T2 | Tela: máscara em `FornecedoresDoGrupo.js`; cenários em `FornecedoresDoGrupoAvisos.test.js` (RN-309.04 a 06; 307c atualizado) | galho | **pausada (10/12)** pela prioridade nova do Andre (formato do pedido, previa e anexos, Etapa 310): a mascara e os campos estao no stash "Compras 309 item 2 (mascara CNPJ no grupo) pela metade"; faltam os testes (o 307c muda de sentido, RN-309.06) e o ponto medio 1 da revisao (a busca de fornecedor por CNPJ so com digitos nao acha o gravado com mascara — fazer a busca ignorar a pontuacao, como a de CPF) |
| T3 | Fechamento | — | — |

Integração que cruza: (T1) os documentos nascem pelas rotas reais de cotação e pedido e são lidos pela rota do histórico; o último preço da
308 (`comprasUltimosPrecos.api.test.js`) continua verde com a expressão compartilhada.
