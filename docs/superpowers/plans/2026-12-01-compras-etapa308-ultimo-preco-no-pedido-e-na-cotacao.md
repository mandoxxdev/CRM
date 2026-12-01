# Compras Etapa 308 — último preço comprado no pedido e na cotação

> Plano da etapa (01/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_ultimo-preco-no-pedido-e-na-cotacao.md`
> (`29fa9ae7`, 1h30). Numeração unificada: continua da 307 (Compras).

## Por que esta

O comprador digita o **valor unitário** de cada item em todo pedido de compra e toda cotação — é o gesto mais repetido do módulo — e não vê,
nessa hora, por quanto o material foi comprado da última vez. O histórico de preços (Etapa 214) existe, mas mora no cadastro do material
(Compras → Materiais → editar) e atrás da porta de quem **cadastra** material (`portaCompras.leitura` = `ACOES_DO_CADASTRO`): o comprador
comum nem o alcança. Um valor digitado errado (*"1250"* no lugar de *"12,50"*) vira pedido emitido ao fornecedor e custo médio errado no
recebimento. Esta etapa põe o último preço pago abaixo do campo, com um botão para usá-lo e um aviso quando o digitado foge muito dele.

Candidatos medidos e descartados (Fase 0, sobre `978d8103`):
1. **Máscara de CNPJ no modal do grupo** (próxima tarefa do plano da 307) — polimento de ~30 min; o aviso já existe.
2. **D21 da Frota** (status da manutenção validado no servidor) — pequeno, e o módulo ainda não é usado em produção.
3. **D (293) 1 do almoxarifado** — fora por pedido do pacote; e o tema da vírgula (D (299) 2) também.
4. **Pré-carga do pedido por `?cotacao=`** (lista "O que ainda NÃO existe depois da 41") — o *Gerar pedido* da cotação já cobre o caso.

## Fase 0 — medido

- `GET /api/compras/materiais/cadastro/:id/historico-precos` (`server/routes/almoxarifado.js:1224`,
  `services/compras/fornecedoresDoMaterial.js:194`): pedidos **e** cotações do material, sem cancelado/rejeitado de pedido, `LIMIT 100`;
  porta `portaCompras.leitura` (admin do Compras ou do sistema). O formulário do pedido usa `checkModulePermission('compras')` em todas as
  rotas (`server/routes/compras.js:138-516`) — a leitura nova fica nesse portão.
- `client/src/components/compras/PedidoCompraForm.js`: campo `valor-item-<material_id>` (:1178), `soStatus` (:418, pedido com recebimento),
  `id`/`edicao` (:387-390), `fornecedorId`; `useCodigosDoFornecedor` (`codigosDoFornecedor.js`) é o molde do hook (lê por fornecedor, `null`
  enquanto não leu, falha calada).
- `client/src/components/compras/CotacaoForm.js`: `cotacao-valor-item-<material_id>` (:402), `convertida` (:88, travada).
- Status do pedido (`schemas.js:60`): `pendente, aprovado, rejeitado, em_analise, enviado, recebido, cancelado`.
- Os testes das duas telas mockam `api.get` **rejeitando** URL desconhecida — a leitura nova, sem mock, cai no `catch` e a tela fica como antes.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B109 — "último preço" é o de PEDIDO, não o de cotação.** Pedido é o que foi comprado; cotação é oferta (inclusive rejeitada). Entram os
  pedidos que não estão cancelados nem rejeitados (a régua do histórico da 214), com preço maior que zero (pedido sem preço não é preço).
  Inclui pendente e em análise. **Descartado:** só recebidos (pedido aprovado e ainda não entregue é o preço mais atual combinado); incluir
  cotação (a oferta rejeitada não é referência de compra). Reversível: a condição do `WHERE`.
- **B110 — o aviso de preço fora do comum: mais que o dobro ou menos que a metade, só na mesma unidade, sem bloquear.** O limite é uma
  constante da tela. **Descartado:** um percentual pequeno (20%, 30%) — avisaria em todo reajuste normal e o aviso deixaria de ser lido; bloquear
  (preço pode mesmo dobrar). Unidade diferente (último em CX, agora UN) não compara — o rótulo mostra a unidade do último.
- **B111 — rota nova de leitura no portão do pedido, não abrir a do histórico.** `GET /api/compras/pedidos-aux/ultimos-precos` com
  `checkModulePermission('compras')`, como o resto do formulário. **Descartado:** baixar o portão do histórico da 214 (ele mostra também as
  cotações; é decisão separada). Quem abre o formulário do pedido já vê os pedidos com preço na lista da aba — a rota não expõe nada novo.

## Regras de negócio

- **RN-308.01 — qual é o último preço.** Para cada material, a linha de pedido de compra mais recente com `valor_unitario > 0`, de pedido cujo
  status (sem caixa e sem espaço) não é `cancelado` nem `rejeitado`; ordem: data do pedido (`data_pedido`; vazia, em branco ou NULL — o formulário antigo mandava `''` — vale a data de criação no fuso de Brasília, `date(created_at, '-3 hours')`; Fase 2 (2) e (5)) decrescente,
  depois o id do pedido e o da linha decrescentes. `excluir_pedido` tira o pedido em edição (senão o pedido mostraria o próprio preço).
- **RN-308.02 — do mesmo fornecedor.** Com `fornecedor_id`, a mesma régua restrita aos pedidos desse fornecedor vem em `do_fornecedor`.
- **RN-308.03 — o que a tela mostra abaixo do valor unitário** (`data-testid="ultimo-preco-<material_id>"` no pedido,
  `cotacao-ultimo-preco-<material_id>` na cotação), com a referência = `do_fornecedor`, senão `ultimo`:
  - com `do_fornecedor`: *"Último deste fornecedor: R$ 12,50/UN · PC-2026-0012 · 10/11/2026"*;
  - sem ele (ou sem fornecedor escolhido): *"Último: R$ 12,50/UN · FORN X · PC-2026-0012 · 10/11/2026"* (nome fantasia, senão razão social);
  - se há `do_fornecedor` **e** o `ultimo` é de outro fornecedor, segunda linha *"Último de outro fornecedor: R$ 11,00/UN · FORN Y ·
    PC-… · dd/mm/aaaa"*;
  - material nunca comprado (ou a leitura falhou, ou ainda não voltou): nada.
- **RN-308.04 — botão "Usar".** Ao lado do rótulo da referência, `data-testid="usar-ultimo-preco-<material_id>"` (cotação:
  `cotacao-usar-ultimo-preco-…`), `type="button"`, texto *"Usar"*, `title` *"Usar o último preço"*: põe o preço da referência no valor unitário
  da **linha** (só dela, pela chave local). Não aparece quando o valor digitado já é igual à referência (comparação do número cru, não do
  texto arredondado), quando a **unidade da referência é outra** que a do item (Fase 2 (1): *Usar* copiaria o preço da CX numa linha em UN),
  nem no pedido só-status (`teve_recebimento`) nem na cotação convertida.
- **RN-308.05 — aviso de preço fora do comum** (`data-testid="aviso-preco-<material_id>"`, cotação `cotacao-aviso-preco-…`, `role="status"`):
  com valor digitado `v > 0`, referência `r > 0` e **a mesma unidade** (sem caixa e sem espaço) do item e da referência:
  - `v > 2·r` → *"Atenção: R$ 1.250,00 é mais que o dobro do último preço (R$ 12,50). Confira antes de salvar."*
  - `v < r/2` → *"Atenção: R$ 5,00 é menos que a metade do último preço (R$ 12,50). Confira antes de salvar."*
  - exatamente o dobro ou a metade, vazio, zero, unidade diferente, sem referência: nada. Some no pedido só-status e na cotação convertida.
  - **Não bloqueia:** o salvar manda o valor digitado (o aviso não muda o payload).
- **RN-308.06 — quando a tela lê.** Uma leitura por conjunto de materiais das linhas + fornecedor (+ pedido em edição); muda o conjunto (item
  incluído ou removido) ou o fornecedor → lê de novo; a resposta velha que chega depois da nova não vale (`vivo`). Duas linhas do mesmo material
  mostram a mesma referência.
- **RN-308.07 — porta.** Sem login → 401; sem o módulo Compras → 403 do portão; `materiais` ausente ou sem id válido → `200 {}`; mais de 200
  ids distintos → **400** *"No máximo 200 materiais por consulta"*. Ids que não são inteiros positivos são ignorados; `fornecedor_id` e
  `excluir_pedido` inválidos valem como ausentes. Só leitura: nada é gravado.

## Contrato

`GET /api/compras/pedidos-aux/ultimos-precos?materiais=1,2,3&fornecedor_id=5&excluir_pedido=7`
(`authenticateToken`, `checkModulePermission('compras')`; registrada junto de `pedidos-aux/opcoes`)

```json
200 {
  "3": {
    "ultimo":        { "pedido_id": 9, "numero": "PC-2026-0009", "data": "2026-11-10", "fornecedor_id": 4, "fornecedor_nome": "FORN Y",
                       "valor_unitario": 11, "unidade": "UN" },
    "do_fornecedor": { "...mesma forma...": "" }   // null quando não há (ou sem fornecedor_id)
  }
}
```
Material sem compra não aparece na resposta. **Forma da chamada (Fase 2 (3), congelada):** a tela manda
`api.get('/compras/pedidos-aux/ultimos-precos', { params: { materiais: '1,2,3', fornecedor_id, excluir_pedido } })` — `materiais` é **um
texto** com os ids separados por vírgula; repetido (`materiais=1&materiais=2`) ou `materiais[]=…` também é lido (os pedaços são juntados). Erros: 401, 403 (portão), 400 `{ "error": "No máximo 200 materiais por consulta" }`, 500
`{ "error": <mensagem> }`.

Serviço: `server/services/compras/ultimosPrecos.js` (`ultimosPrecos(db, { materiais, fornecedorId, excluirPedido })`, `lerIds`).
Tela: `client/src/components/compras/ultimoPreco.js` (`useUltimosPrecos`, `UltimoPreco` — o rótulo, o botão e o aviso; `avisoDePreco` puro).

## Fluxo até o último gesto (pergunta 4 da Fase 2)

Pedido novo → escolher fornecedor → buscar material → **Adicionar** (lê; aparece o rótulo) → digitar valor (aviso acompanha) ou **Usar**
(valor = referência, aviso some) → trocar o fornecedor (lê de novo, rótulo muda) → **Salvar** → `POST` com o valor digitado (o aviso não muda o
payload; o servidor não sabe do aviso) → a lista. Editar o pedido → `GET /:id` → lê com `excluir_pedido` = o próprio id → **Salvar** `PUT`.
Pedido com recebimento → só rótulo, sem botão nem aviso; o `PATCH` de status não muda. Cotação: mesmo fluxo; a **convertida** lê com
`excluir_pedido` = o pedido que ela gerou (Fase 2 (7): senão mostraria o próprio preço como "último"); **Gerar
pedido** não passa pelo formulário (o preço vem da cotação, como antes).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor: `ultimosPrecos.js` + rota; teste `comprasUltimosPrecos.api.test.js` (RN-308.01, 02, 07; integração: criar pedidos pela rota real e ler) | tronco | feita `3d6ac9d0` (Fase 2 `71be2347`, Fase 5 `40169450`) |
| T2 | Tela: `ultimoPreco.js` + as duas telas; testes `UltimoPreco.test.js` montados pelo `AppRoutes` nas URLs reais do pedido e da cotação (RN-308.03 a 06) | galho (contra o contrato acima) | feita `74535f6c` (Fase 5 `40169450`) |
| T3 | Fechamento | — | feita (commit de fechamento) |

Integração que cruza: o (308i) do servidor cria pedidos pelo `POST /api/compras/pedidos` real (não por `INSERT`) e lê pela rota nova — prova
que o que a tela grava é o que a leitura acha.

## Fase 2 (revisor fresco, as quatro perguntas) — achados incorporados

1. **Alto — *Usar* copiava preço de outra unidade:** o último em CX, o item em UN, sem aviso (unidades diferentes) e com *Usar* oferecido.
   RN-308.04: o botão some quando a unidade da referência é outra.
2. **Alto — `data_pedido = ''` legado:** o `COALESCE` só troca NULL; o pedido antigo ia para o fim e a data saía vazia. RN-308.01 com
   `NULLIF(TRIM(…), '')`. (O histórico da 214 tem a mesma falha — **G19** de `docs/compras-novidades-por-etapa.md`, fora desta etapa;
   o plano chamava de "D (308) 1", régua do almoxarifado — o documento do Compras declara dívida na letra G.)
3. **Alto — forma da chamada não congelada:** texto com vírgulas no `params`; o servidor também lê o array (contrato).
4. **Médio — espaço inquebrável e casas:** o rótulo e o aviso usam `toLocaleString('pt-BR', currency, 2 a 4 casas)` (o preço de 4 casas aparece
   inteiro); os testes trocam U+00A0 por espaço, como o molde; *"igual"* compara o número cru.
5. **Médio — data de criação em UTC:** a reserva usa `date(created_at, '-3 hours')` (Brasília sem horário de verão); a tela formata a data
   partindo o texto, nunca por `new Date`.
6. **Médio — duas linhas do mesmo material:** os `data-testid` seguem o padrão por material (`valor-item-<id>`); o teste usa `querySelectorAll`
   e prova que *Usar* muda só a linha clicada e que o aviso de cada linha é do valor dela.
7. **Baixo — cotação convertida mostrava o próprio pedido:** lê com `excluir_pedido` = o pedido gerado.
8. **Baixo — fornecedor sem nome (excluído):** o rótulo pula o nome (sem *"· null ·"*).
9. **Baixo — mais de 200 materiais:** o 400 cai no `catch` e a tela fica sem rótulo; aceito e declarado (**G18**; o plano chamava de "D (308) 2"), ninguém "conserta" o 400.
10. **Baixo — suítes antigas:** o hook usa `Promise.resolve().then(() => api.get(…))` com `catch`, e resposta em lista vale como "sem dado".
11. **Baixo — quando relê:** a chave é a lista **ordenada e sem repetição** dos ids + fornecedor + pedido; o rótulo some durante a leitura nova
    (como o código do fornecedor) — aceito.

## Execução (2026-12-01)

- **T1** — `3d6ac9d0`. Teste escrito antes (9/9 vermelhos: 404), serviço com `ROW_NUMBER() OVER (PARTITION BY material)` (o SQLite do
  projeto tem janela), rota ao lado de `pedidos-aux/opcoes`. **11 sabotagens** por `perl` com âncora contada (= 1) e `md5sum` antes/depois/
  restaurado por cópia, todas vermelhas no cenário certo (filtro de status, de preço, ordem, desempate, `excluir_pedido`, máximo, status sem
  caixa, nome fantasia, data de criação, `fornecedor_id`, portão do módulo).
- **Fase 2** — `71be2347`: data em branco e fuso (308e2), forma da chamada (308e3); 3 sabotagens vermelhas.
- **T2** — `74535f6c`. **Divergência do processo:** o componente foi escrito antes do teste (o teste passou 9/9 de primeira); a prova é o
  controle positivo — **16 sabotagens**, todas vermelhas (exclusão do próprio pedido e do pedido gerado, travado no pedido e na cotação, os
  dois limites exatos do aviso, unidade no botão e no aviso, "já igual", segunda linha, forma `params` em texto, preferência pelo do
  fornecedor, *Usar* por linha, ordem da chave, aviso travado, o componente desligado).
- Integração que cruza: o servidor cria os pedidos pelo `POST` real e lê pela rota nova (308a–308e4); a tela entra pelas URLs reais
  (`/compras/pedidos/novo`, `/editar/418`, `/compras/cotacoes/nova`, `/editar/771`, e a URL da Reposição no 308s).

## Fase 5 (revisor fresco, adversarial, com sondas executadas) — achados

1. **Médio, reproduzido e corrigido (`40169450`) — pedido aberto pela Reposição:** o *Gerar pedido* da Reposição não manda `unidade` e a
   linha nascia em UN; material em KG perdia o *Usar* e o aviso (unidade diferente) e a coluna mostrava UN (o servidor grava a do cadastro). A
   pré-carga já buscava o material pelo código (NCM e peso) e agora copia também a unidade do cadastro quando a URL não traz. (308s).
2. **Baixo, reproduzido e corrigido — preço legado gravado como texto:** `'12,50'` ou `''` passavam no `> 0` (texto > número no SQLite) e
   viravam *"R$ NaN"*. A consulta exige `typeof` integer/real. (308e4).
3. **Baixo, reproduzido e corrigido — a guarda de resposta velha sem teste:** tirar o `vivo` passava 9/9. (308t).
- Conferido e certo pelo revisor: porta igual à do pedido (nada novo exposto); os 7 status; exclusão do pedido em edição e do gerado pela
  cotação; *Usar* por linha; o aviso não muda o payload; as suítes antigas do pedido e da cotação verdes (89/89 com a nova).
- 3 sabotagens dos consertos, todas vermelhas.

## Próxima tarefa detalhada

Sem item pedido executável na fila do Compras (o **9** espera a compradora). Candidatos sem resposta de negócio, medir antes (Fase 0):
- **G19 — o histórico de preços do material com data em branco** (`services/compras/fornecedoresDoMaterial.js:194`,
  `historicoDePrecos`): trocar `COALESCE(c.data_cotacao, date(c.created_at))` e o do pedido pela expressão `DATA_DO_PEDIDO` de
  `ultimosPrecos.js` (`NULLIF(TRIM(…), '')` + `date(created_at, '-3 hours')`) e, pela Fase 5 desta, filtrar preço gravado como texto.
  Pequeno; sozinho não fecha 45 min — juntar com o próximo.
- **Máscara de CNPJ no modal Editar fornecedor do grupo** (próxima tarefa do plano da 307, ainda aberta).
- **Último preço na tela de recebimento por nota sem pedido?** Não: o recebimento não pergunta preço por regra (o preço é do pedido) — não
  abrir.
- Pontos de atenção: `GET /api/compras/pedidos-aux/ultimos-precos` aceita `materiais` em texto com vírgulas (ou repetido); o hook
  `useUltimosPrecos` lê por chave ordenada de ids + fornecedor + pedido excluído; o limite do aviso é `2·r` / `r/2` em `avisoDePreco`
  (`client/src/components/compras/ultimoPreco.js`).

### Retro

- Rodadas de correção até verde: 2 (Fase 2 no servidor, Fase 5).
- Achados: Fase 2, 11 (3 altos incorporados como regra, 2 médios, o resto declarado); Fase 5, 3 reais e reproduzidos (1 médio, 2 baixos),
  0 ruído.
- Paralelismo: nenhum galho em paralelo de fato (um executor); os dois revisores rodaram enquanto o executor escrevia a tela e a
  documentação.
- Sabotagens: 11 + 3 (servidor), 16 (tela), 3 (Fase 5) — todas vermelhas.
- Defeito que escapou: — (preencher na próxima etapa). Da 307: nenhum conhecido.

## Verificação final (depois do último conserto, `40169450`, cada suíte sozinha — 2026-12-01)

- `npm run test:api` (com `NODE_OPTIONS=--max-old-space-size=4096`): **719/723 arquivos OK** — as 4 que falham são as aceitas, de outra
  frente (`listasNotificacoesPortao` 1, `propostaBilingueTemplate` 1, `propostaModeloPortao` 2, `propostaPdfExigeLogin` 1; conferido no log
  que são exatamente essas); nenhum ENOBUFS.
- `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**.
- Tela: Jest `--maxWorkers=2` **292/292 suítes, 3720/3720 testes**; `build` com `CI=true` **"Compiled successfully."**.
- Etapa: servidor `comprasUltimosPrecos` **12/12**; tela `UltimoPreco` **11/11**.
