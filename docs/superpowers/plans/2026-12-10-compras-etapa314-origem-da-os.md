# Etapa 314 (Compras/Fábrica) — Origem da OS: venda, avulsa ou interna

> **Status:** ✅ entregue em 10/12/2026 — código e testes `8b819133`. Item 7 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (1h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.03b). Letra B: **B121** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Considerar OS originadas de vendas, OS avulsas e OS internas da empresa."* Até aqui só o `proposta_id`
preenchido indicava venda. Continua as Etapas 311 a 313 (o pedido de compra só aceita OS cadastrada, e cadastra a que falta pelo
"+ Nova OS").

## Desenho (o menor reversível)

- **Coluna nova** `ordens_servico.origem TEXT` (`venda` | `avulsa` | `interna`; `NULL` = "não informada", só legado): no `CREATE` e por
  `ALTER` logo depois das `osMigrations` (`server/index.js`). O `UPDATE` do legado roda **no callback do `ALTER`** (com ou sem
  `duplicate column`), nunca antes da coluna existir.
- **A regra num serviço** (`server/services/osOrigem.js`, `origemDoCorpo(corpo, { criando })`): devolve `{ valor }`, `{ manter: true }` ou
  `{ erro }`. As rotas `POST`/`PUT /api/operacional/ordens-servico` empurram `origem` na lista de colunas do detalhe (Etapa 280), então os
  **dois** `INSERT` (o normal e o retry do `no column named`) e o `UPDATE` a recebem sem duplicar SQL. A validação vem antes de ler ou gravar.
- **`normalizarMaiusculas` não pega `origem`** (é código); o serviço tolera caixa e espaços.
- **Telas:** `client/src/utils/origemDaOs.js` (`ORIGENS_OS`, `rotuloOrigemOs`); `OSForm` (select ao lado do tipo; nova = `avulsa`; editar
  OS sem origem → opção *Não informada* com valor `''`), `OrdensServico` (coluna **Origem**), `NovaOsModal` (select, padrão `avulsa`, vai no
  corpo do POST), `OSComercialForm` (uma linha: `origem: 'venda'` no `formDataCompleto` — sem refatorar a área de Propostas).
- **Descartado (B121):** adivinhar avulsa/interna no legado; obrigar a escolher sem padrão; a origem no rótulo do select de OS do pedido
  (`GET /api/compras/aux/ordens-servico` — os testes do Compras montam `ordens_servico` com esquema próprio sem a coluna; o rótulo fica como
  está até pedirem).

## Regras

- **RN-314.01 (valores):** `venda`, `avulsa`, `interna`; `' Interna '` grava `interna`. `GET /:id` e a lista (`SELECT os.*`) devolvem a
  coluna.
- **RN-314.02 (recusa):** fora dos três (texto, número, booleano, lista, objeto) → 400 `Origem da OS inválida: use venda, avulsa ou
  interna.` — no POST nada é criado; no PUT nada muda (nem os outros campos do corpo).
- **RN-314.03 (padrão ao criar):** sem origem (ausente, `null`, `''`): `venda` se veio `proposta_id`, senão `avulsa`. A escolhida vence o
  padrão (proposta + `interna` grava `interna`).
- **RN-314.04 (editar):** `PUT` sem origem (ausente, `null`, `''`, só espaços) não toca a coluna.
- **RN-314.05 (legado):** na subida, `UPDATE ordens_servico SET origem = 'venda' WHERE origem IS NULL AND proposta_id IS NOT NULL` —
  idempotente; sem proposta fica `NULL`; quem já tem origem (mesmo `interna` com proposta) não muda.
- **RN-314.06 (telas):** rótulos `Venda`, `Avulsa`, `Interna (da empresa)`, `Não informada`; a Nova OS da Fábrica e a do pedido começam em
  `Avulsa`; a OS antiga sem origem abre com `Não informada` e o salvar manda `''` (mantém).

## Tasks

- [x] `server/services/osOrigem.js` + `ALTER`/legado + `POST`/`PUT` em `server/index.js` — `8b819133`.
- [x] `server/tests/api/osOrigem.api.test.js` (spawn do `index.js` numa pasta vazia, molde `osGravaFormularioDetalhado`; o legado sobe o
  servidor **de novo**) — 9 cenários — `8b819133`.
- [x] Telas: `origemDaOs.js`, `OSForm`, `OrdensServico`, `NovaOsModal`, `OSComercialForm` — `8b819133`.
- [x] Testes da tela: `Etapa314OrigemDaOs.test.js` (314a a 314f) e o (313a) de `PedidoCompraForm.test.js` (o corpo do POST com `toEqual`
  ganhou `origem: 'avulsa'`) — `8b819133`.
- [x] Documentação: novidades (seção 314, B121, topo), manual do Almoxarifado 14b.2b (campo Origem na janela) e o parágrafo do formulário
  da OS na Fábrica, specs (feature: status, tabela, RN-PC.03b; mapa: linha 25 → itens 8 a 19, linha 29 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Arquivo | Resultado |
|---|---|
| `server/tests/api/osOrigem.api.test.js` | 9/9 |
| `osGravaFormularioDetalhado`, `osEncerradaRotas`, `datasDoPdfDaOsNoDiaLocal` (vizinhos, mesmas rotas) | 13/13, 8/8, 6/6 |
| Jest: `Etapa314OrigemDaOs`, `PedidoCompraForm`, `Etapa171OS`, `Etapa161Fabrica`, `Etapa160Fabrica` (`--maxWorkers=2`) | 5 suítes, 132/132 |
| Jest: `datasDasOsEDasTarefasNoDiaLocal` (monta o `OSForm`) | 13/13 |
| `CI=true npx react-scripts build` | compilou |

O `OSComercialForm` não tem cenário de tela próprio (o envio passa pelo fluxo de itens da proposta); o servidor cobre o mesmo resultado
pelo padrão `proposta_id` → `venda` (RN-314.03, com sabotagem S2).

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| S1: serviço sem a recusa (aceita qualquer texto) | [RN-314.01/.02] unidade, [RN-314.02] POST, [RN-314.04] PUT — 6/9 |
| S2: padrão sempre `avulsa` | [RN-314.03] unidade e rota — 7/9 |
| S3: editar sem origem não mantém | [RN-314.04] unidade e rota — 7/9 |
| S4: sem o `UPDATE` do legado | [RN-314.05] — 8/9 |
| S5: o `POST` não põe a coluna no `INSERT` | [RN-314.01], [RN-314.03], [RN-314.04], [RN-314.05] — 5/9 |
| C1: `OSForm` novo sem padrão (`origem: ''`) | (314a), (314b) — 78/80 |
| C2: `NovaOsModal` não manda `origem` | (314f) e (313a) — 78/80 |
| C3: lista mostra o valor cru | (314e) — 79/80 |
| C4: OS antiga sem origem abre como `avulsa` | (314d) — 79/80 |

md5 depois do restauro (iguais aos de antes das sabotagens): `osOrigem.js` `1aea40c65d33bc07358d4fe08bfce1c1`, `index.js`
`3cab24dba4a3fca6abc3e208416f03bf`, `OSForm.js` `b2d07f88b2b7f906bdcf5400646f4c3e`, `NovaOsModal.js` `006e4004fcfff97981f7292fe0770c2f`,
`OrdensServico.js` `6d8462f72fa0fb92484d637e251a6d6d`.

### Limites conhecidos

- O rótulo do select de OS do pedido de compra não mostra a origem (descartado, B121).
- Sem filtro por origem nas listas e relatórios (ninguém pediu).
- O legado sem proposta fica *Não informada* até alguém editar a OS na Fábrica.

## Próxima tarefa detalhada — item 8 da estimativa: botão "+ Novo material" no pedido (linha 04 da tabela da spec; sem RN própria ainda)

> **Feita na Etapa 315** (`a93f1c65`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa315-novo-material-no-pedido.md`. O
> `MaterialAlmoxarifadoForm` **não** foi embutido: janela curta `NovoMaterialModal`, e o material novo já entra como item (B122).

Pedido do Compras (03/12): cadastrar o material sem sair do pedido de compra, como o "+ Novo fornecedor" e o "+ Nova OS", voltando ao
mesmo rascunho (fornecedor, itens, quantidades e valores preservados) e com o material novo já no item.

- **Formulário existente:** `client/src/components/almoxarifado/MaterialAlmoxarifadoForm.js` usa `useParams`/`useNavigate`, e depois de
  salvar **navega** para `rotas.tela.lista` (~640, `navigate`) sem devolver o registro (`setSavedId` ~632). Para usar numa janela: props
  opcionais `onSalvo(material)` e `onCancelar` que **substituem** a navegação quando vierem (o fluxo das telas Compras → Materiais fica
  igual), e todo `Link`/`navigate` interno tem de funcionar dentro de um `MemoryRouter` (ou ser trocado pelo callback) — senão a janela
  navega o pedido para fora e perde o rascunho. Medir antes se uma janela curta (como a `NovaOsModal`, B120) não é mais barata: o
  formulário é grande.
- **Servidor:** `POST /api/compras/materiais/cadastro` com `portaCompras.escrita('criar_material')` e `MaterialSchema`; obrigatórios
  **Código**, **Nome**, **Família**. Quem não tem a porta de escrita do Compras recebe a recusa dentro da janela, que fica aberta.
- **Molde:** `client/src/components/compras/FornecedorModal.js` (portal no `<body>`, `stopPropagation` no submit, Tab preso, Esc, foco que
  volta) e `NovaOsModal.js` (Etapa 313). Salvo, o material entra no item (a busca de material do pedido, `adicionar-material-<id>`) sem
  mexer no resto do pedido.
- **Testes:** `PedidoCompraForm.test.js` ganha o bloco da Etapa 315 (abrir, salvar → item com o material novo, recusa na janela, Esc);
  se o `MaterialAlmoxarifadoForm` mudar, rodar as suítes dele (`grep -l MaterialAlmoxarifadoForm client/src -r`).
- **Pontos de atenção:** regra "cadastro é do Compras" (CLAUDE.md) — a janela só aparece no Compras e grava pela porta do Compras; o
  material criado pelo pedido não pode nascer pelo Almoxarifado.

## Defeito que escapou (achado na suite completa de 10/12/2026)

O `ALTER TABLE ordens_servico ADD COLUMN origem` rodava solto, fora do callback do `CREATE`: no primeiro boot numa pasta vazia chegava
antes da tabela (aviso "no such table: ordens_servico"), e o `coordenadaGuardadaMigracao.api.test.js` (que exige log limpo no primeiro boot)
caiu 4/6. Corrigido movendo o ALTER e o preenchimento do legado para `garantirOrigemDaOs()`, chamada no callback do `CREATE` (padrao da base).
Depois: `coordenadaGuardadaMigracao` 6/6, `osOrigem` 9/9. A suite rodada pelo agente da etapa nao incluia esse teste (so os arquivos tocados).
