# 13 — Materiais Pertencentes a Clientes

> **+ Etapa 355 (2026-12-14, `7787892e`; B1765): a nota de pedido com material de cliente que entra livre porque o cliente da OS não bate (B1153/B1154) agora avisa na tela ao processar** — a C430; ver a spec 22, seção "Etapa 355". O status não muda.

> **+ Etapa 235 (2026-11-13, `ec512062`, tela `94a094ef`, Fase 5 `69ce32d3`): a devolução ao cliente de material com série confere e grava o
> lote das séries, e a janela lista as séries (B1535–B1538, C540, C541)** — ver a seção "Etapa 235", no fim. **Esta spec (e o manual) dizia
> que a devolução tinha lote, série e localização de origem "conforme o controle do material": estava errado na tela** — ver a seção. O status
> não muda.

> **+ Etapa 199 (2026-11-05, `eb3a48c3`): a tela Materiais de clientes mostra as quantidades no formato do papel (*12,5*, *1.250,75*, *0,3*; vazio *0*) — C448 resolvido, B1336** — ver a seção "Etapa 199", no fim. O status não muda.

> **+ Etapa 186 (2026-10-22, T1 `225ee70b`, T3 `bc1ca22f`, T5 `9ea04c28`, Fase 5 `f541130a`): o PDF de posição do cliente cabe na folha — cada célula quebra em linhas, nada é cortado; o título com a razão social quebra; a unidade (até *TAMBOR*) sai inteira; quantidades em formato brasileiro e o número nunca quebra (B1230, B1232–B1234, B1236, B1238; resolve a B1220 da 185)** — ver a seção "Etapa 186", no fim. O status não muda.

> **+ Etapa 176 (2026-10-22, `c1c04e1b`..`928f5bd6`): o recebimento informa a OS (opcional) — o material de cliente que entra com OS fica reservado para ela; o dono é conferido (sem pedido, OS de outro cliente ou sem cliente → 400; com pedido, entra livre — B1153; e de novo sob a trava, B1154). O Objetivo abaixo ESTAVA ERRADO ("projeto e documento em toda entrada")** — ver a seção "Etapa 176", no fim. O status não muda.

> **+ Etapa 174 (2026-10-22, `4b8945a1`, Fase 5 `c3655b0f`): a posição por cliente passa a mostrar em *Aplicado em* as entregas por requisição ligadas a uma OS cadastrada; com projeto e OS de clientes diferentes, só o projeto (B1115)** — ver a seção "Etapa 174", no fim. O status não muda.

> **+ Etapa 170 (2026-10-20, `3fb6aa0e`): o *Gerado em* do PDF de posição do cliente no dia de quem gera (B1082)** — ver a seção "Etapa 170", no fim. O status não muda.

> **Status:** 🟢 — **Etapa 8 entregue em 2026-08-12** (`f26b635..5b5eb55`) **+ Etapa 123 (2026-10-16, `c97fe07f`): o dono do material tem de
> estar em Clientes — `POST`/`PUT /materiais` com dono inexistente → 400 (C216 resolvido; a regra mora na spec 01, seção "Etapa 123")** **+ Etapa 106 (2026-10-15, `d6493a7e..0c8ec372`): o estorno do ajuste exige a mesma permissão do ajuste (C211 resolvido)** **+ Etapa 108 (2026-10-15, `cd7d5118..bc415eb6`): trocar o dono de material com histórico exige a mesma permissão (C213 resolvido)** · **Spec original:** seção 17 (fundamental para industrialização GMP)
> **Última atualização:** 2026-11-18 (**Etapa 242** — a janela de devolução ao cliente diz para qual OS (ou projeto) o material está reservado e o livre; a posição ganha `livre` e `reservas` (`d4edb6bc`, `423613d7`, Fase 5 `3f42ece3`). Ver a seção no fim.) Antes: 2026-11-18 (**Etapa 241** — o seletor de lote da devolução ao cliente (e o de Movimentações) mostra o livre do lote; a lista de lotes ganha `livre` e `livre_do_material` (`6e3a496a`, `0cc2141d`). Ver a seção no fim.) Antes: 2026-11-18 (**Etapa 240** — a janela de devolução ao cliente escolhe de onde sai ("Sai de"); a origem escolhida é estrita na rota (`81c9ed15`, `077ca21f`). Ver a seção no fim.) Antes: 2026-11-18 (**Etapa 239** — com lote, a padrão bloqueada não barra a devolução ao cliente; a posição ganha `permite_saldo_negativo`; o aviso da 237 fica só para a devolução sem lote (`e21132d1`, `9e33f948`). Ver a seção no fim.) Antes: 2026-11-13 (**Etapa 237** — com a localização padrão bloqueada, a janela de devolução ao cliente avisa e apaga o Confirmar; a posição ganha `localizacao_padrao_codigo` e `localizacao_padrao_bloqueada` (`ac98e771`, `e50a98ec`). Ver a seção no fim.) Antes: 2026-11-13 (**Etapa 236** — a janela de devolução ao cliente ganha o seletor de lote: material de cliente com controle por lote passa a ser devolvível pela tela (`5f5c1af4`). Ver a seção no fim.) Antes: 2026-10-19 (**Etapa 156** — o seletor **Proprietário** do cadastro diz o motivo quando a lista de clientes volta recusada, e o dono que não está na lista aparece como *"Cliente #7 — fora da lista"* (C366, `75e772cf`). Ver a seção no fim.) Antes: 2026-10-15 (Etapa 108)
>
> Material de cliente deixou de ser ilha e virou **material normal com dono**
> (`materiais_almoxarifado.proprietario_cliente_id`, `NULL` = material nosso): ganha lote, série,
> endereço, extrato, etiqueta e livro de movimentações. O saldo do cliente ficou **fora** de toda
> leitura de estoque próprio (auditoria nomeada de **40 leituras**), a saída só sai com OS/projeto
> do próprio dono (emergencial **não** fura), o ajuste exige a ação dedicada
> `ajustar_material_cliente`, existe o tipo de saída `DEVOLUCAO_CLIENTE` com rota própria, a tela
> `/almoxarifado/materiais-cliente` com PDF de posição, e o selo de propriedade nomeando o cliente
> nas três listagens que misturam.
>
> Design: [`docs/superpowers/specs/2026-08-12-almoxarifado-etapa8-materiais-clientes-design.md`](../../../docs/superpowers/specs/2026-08-12-almoxarifado-etapa8-materiais-clientes-design.md) ·
> plano: [`docs/superpowers/plans/2026-08-12-almoxarifado-etapa8-materiais-clientes.md`](../../../docs/superpowers/plans/2026-08-12-almoxarifado-etapa8-materiais-clientes.md).
> **Materiais em terceiros (feature 14) NÃO fazem parte desta etapa** — viraram **Etapa 8b**.

## Objetivo

Saldo de material de cliente totalmente segregado do próprio, com proprietário em toda entrada, documento na entrada **pelo recebimento**, aplicação em toda saída e posição de estoque por cliente.

> **Correção (Etapa 176): este Objetivo dizia "com proprietário, projeto e documento em toda entrada" — ESTAVA ERRADO, e desde a Etapa 8.**
> **Projeto nunca foi exigido na entrada** (decisão 8 da Etapa 8: o mesmo cliente manda a mesma chapa para dois projetos; o projeto é exigido
> na **saída** — `ownerRules.assertSaidaPermitida`). **O documento é exigido só pelo recebimento** (`receiptService.darEntradaEstoque`: *"…
> exige numero de documento (nota de remessa) para dar entrada"*); a **entrada manual** pelo motor (`ENTRADA_MANUAL`, `POST /movimentacoes/v2`)
> continua sem documento para material de cliente (medido, `materialClienteEntrada.api.test.js:139`; D (176)). A OS na entrada é **opcional**
> (Etapa 176, B1150).

## O que já existe

- ~~`materiais_cliente_almoxarifado` (`schema.js:584`)~~ · ~~Rotas `GET/POST /materiais-cliente` +
  `POST /:id/consumir` (`extended.js:275-286`) via `clientMaterialService.js` (50 L). Teste de
  serviço existe.~~ — **a ilha foi aposentada na Etapa 8, Task 7** (decisão 4 do design). As três
  rotas, o `clientMaterialService.js` e o teste de serviço saíram; a **tabela continua no
  `schema.js`**, marcada como aposentada. Ver a seção "Aposentadoria da ilha" abaixo.
- Tipo de material `Material de cliente` no enum; área "Estoque de materiais de clientes" prevista nos tipos de localização.

## Aposentadoria da ilha (Etapa 8, Task 7)

Material de cliente agora é **material normal com dono**: `materiais_almoxarifado.proprietario_cliente_id`
(`NULL` = material nosso). O que existia em paralelo saiu, porque enquanto vivo era um caminho que
**escapava de todas as guardas** construídas nesta etapa — `consumirMaterialCliente` não validava
cliente nem projeto e não passava pelo motor.

| Antes (ilha) | Agora |
|---|---|
| `GET /almoxarifado/materiais-cliente` | `GET /almoxarifado/estoque?proprietario_cliente_id=N` |
| `POST /almoxarifado/materiais-cliente` | cadastro normal de material com `proprietario_cliente_id` + entrada pelo motor/recebimento |
| `POST /almoxarifado/materiais-cliente/:id/consumir` | saída pelo motor, com a guarda do dono (`ownerRules`) |
| `GET /almoxarifado/relatorios/materiais-cliente` | a chave **voltou** na Task 8 (`6e97715`), agora servida por `clienteEstoqueService.posicaoPorCliente` — **não serve mais dados da tabela aposentada** |

Teste que prende a remoção: `server/tests/api/materialClienteIlhaAposentada.api.test.js`. Depois da
Task 8 ele mudou o que defende: de "a chave sumiu" para **"a chave não serve mais dados da ilha"**
— grava uma linha na tabela aposentada e prova que ela não aparece na resposta. Sem esse par, "a
chave existe" não distinguiria o serviço novo do antigo ressuscitado.

### ⚠️ PENDENTE — confirmar produção antes do deploy desta etapa

A medição de "0 linhas" na tabela cobriu **só** `server/data/database.sqlite` (banco de
desenvolvimento). **Antes de subir a Etapa 8 para produção**, rode no banco de **produção**:

```sql
SELECT COUNT(*) AS total,
       SUM(CASE WHEN ativo = 1 THEN 1 ELSE 0 END) AS ativos
  FROM materiais_cliente_almoxarifado;
```

- **`total = 0`** → nada a fazer. Registre aqui o número e a data e marque esta pendência como
  fechada. A tabela continua no schema mesmo assim (só um `DROP` deliberado a remove, e ele não
  faz parte da Etapa 8).
- **`total > 0`** → **não é motivo para reverter o código desta task**, mas é dado real sem
  migração, e a premissa da decisão 4 do design cai. O que muda:
  1. As rotas de **escrita** ficam removidas de qualquer forma — eram o caminho paralelo sem
     guarda, e é justamente com dado real em jogo que isso vira perigoso.
  2. A **leitura** do dado antigo não volta como rota: use SQL direto na tabela (que continua lá)
     enquanto a migração não acontece. Nada é perdido — nenhuma linha é apagada por esta task.
  3. Entra uma **migração assistida** antes de qualquer `DROP`: cada linha vira um
     `materiais_almoxarifado` com `proprietario_cliente_id` + uma movimentação de entrada
     correspondente. É assistida, não automática: `descricao` é texto livre sem FK, então não há
     como casar com material existente por chave.

**Resposta recebida:** _(ainda em aberto em 2026-08-12 — preencher com o número e a data)_ · O
executor da Task 7 não tem acesso ao banco de produção, e o usuário autorizou execução autônoma; a
task foi entregue com a **tabela preservada** exatamente para que este cenário não tenha custo.
**Nenhuma linha é apagada pela Etapa 8** — a pendência é de confirmação, não de risco de perda.

## Checklist

### Backend
- [x] Consumo só no projeto/cliente proprietário — **enforcement** — `da8ff21` (Task 3):
  `services/almoxarifado/ownerRules.js` (`assertSaidaPermitida`) chamado pelo motor em
  `registrarMovimentacao`, logo depois de `avaliarRegrasVinculo`. Cobre `SAIDA`,
  `SAIDA_PRODUCAO`, `SAIDA_MONTAGEM`, `SAIDA_ASSISTENCIA`, `SUCATA` e `PERDA`. **A saída
  emergencial NÃO fura a guarda** (decisão 6 do design) — é a única exceção deliberada ao padrão
  do módulo, onde `emergencial: true` normalmente bypassa a exigência de vínculo.
- [x] Entrada exige cliente + **documento** — `99c9f28` (Task 5).
  > ### ⚠️ Este item da spec estava ERRADO, e a correção faz parte da entrega
  > O texto original era **"entrada exige cliente + projeto + documento (nota de remessa)"**.
  > **Exigir projeto na entrada está errado:** um mesmo cliente manda a mesma chapa para dois
  > projetos, e prender o projeto na entrada obrigaria a criar **dois materiais idênticos** para o
  > mesmo item físico do mesmo dono. O projeto é exigido na **saída** (item acima), que é onde a
  > aplicação importa e onde a guarda do dono já atua. Decisão 8 do design da Etapa 8.
  > **Registrado aqui em vez de apagado em silêncio**, porque afirmação errada apagada faz o
  > próximo confiar nela de novo — já aconteceu duas vezes neste módulo (a feature 07 afirmava
  > "consumo baixa reserva" quando `reserva_id` era só uma coluna; a feature 12 descrevia como
  > correto o bug que baixava o estoque duas vezes na devolução para sucata).
  >
  > O que foi entregue: `proprietario_cliente_id` no `MaterialShape` (Zod) e nas colunas de
  > `POST`/`PUT /materiais`, e a guarda de `receiptService.darEntradaEstoque` que **recusa a nota
  > inteira** quando um item é de material de cliente e a nota está sem número. Material **nosso**
  > continua entrando sem nota — há controle positivo prendendo essa metade.
- [x] Saída exige aplicação (OS/projeto) — `da8ff21` (Task 3). Vínculo **inexistente** e projeto
  com `cliente_id NULL` (projeto interno) também são recusados: `NULL` não é coringa.
- [x] Ajuste exige autorização especial — `e171eaf` (Task 4): ação nova
  `ajustar_material_cliente` em `ACAO_PERFIS` (só `ADMINISTRADOR`), verificada **dentro do motor**
  porque o AJUSTE chega por **duas** rotas (`POST /movimentacoes` v1 e v2), ambas gateadas pelo
  `movimentar` — um `requirePermission` na v2 deixaria a v1 aberta. Auditoria nomeando o cliente.
  > **⚠️ RESSALVA — pendência real, declarada e não fechada:** a **conferência de inventário**
  > (`server/routes/almoxarifado.js:941`, caminho `aplicar_ajustes`) faz
  > `UPDATE materiais_almoxarifado SET quantidade_atual = ?` **direto, fora do motor** — logo,
  > fora desta permissão. O gate de lá é `ajustar_estoque` (ADMINISTRADOR/GESTOR). **Enquanto isso
  > não for fechado, a conferência de inventário é um caminho real por onde o saldo de material de
  > cliente muda sem `ajustar_material_cliente`.** Confirmado por dois executores independentes
  > (Tasks 1 e 4). Fechar exige reescrever a aplicação de ajustes da conferência para passar pelo
  > motor — é etapa própria, e é a mesma pendência já registrada na feature 03
  > (`PUT /conferencias/:id/concluir` escreve `quantidade_atual` por fora do motor).
  >
  > *(Esta ressalva **está desatualizada** desde a Etapa 10 — a conferência passou a gravar pelo motor
  > `AJUSTE_INVENTARIO`, que entra em `TIPOS_AJUSTE_DONO`, e a rota recusa material de cliente sem a permissão; ver o
  > item **C1** de `docs/almoxarifado-novidades-por-etapa.md` ("RESOLVIDO NA ETAPA 10"). Fica dito na Etapa 106, não
  > apagado.)*
- [x] **Estorno do ajuste exige a mesma autorização especial** — Etapa 106, `d6493a7e` (T1): o estorno de `AJUSTE`
  (com ou sem localização), `AJUSTE_POSITIVO` e `AJUSTE_NEGATIVO` de material com dono exige `ajustar_material_cliente`
  — `ownerRules.assertEstornoDeAjustePermitido`, no motor (`cancelarMovimentacao`), antes de qualquer efeito; 403 com
  literal própria; o estorno que conclui audita `material_cliente`/`ESTORNO_AJUSTE` nomeando o cliente. `AJUSTE_INVENTARIO`
  fora (ninguém o estorna). Os outros estornos de material de cliente ficam com `ajustar_estoque` (B708, declarado). O
  aviso da caixa da Etapa 104 diz "(perfil Administrador do almoxarifado)" no material de cliente — `6ca3f9a0` (T2).
  Testes: `estornoAjusteCliente.api.test.js`, `estornoAjusteClienteIntegracao.api.test.js` (`0c8ec372`), os `[106 …]` de
  `ajusteEnderecoCaixa` e o `[106 RN-09]` do cliente (`fbce0cb0`).
- [x] **Trocar o dono de material com histórico exige a mesma autorização especial** — Etapa 108, `cd7d5118` (T1):
  `PUT /materiais/:id` que muda o dono (comparado com o gravado, nos três sentidos) de material com saldo, retenção ou
  qualquer linha no livro (inclusive cancelada) exige `ajustar_material_cliente` — `ownerRules.assertTrocaDeDonoPermitida`
  na rota, antes de qualquer validação e do `UPDATE` (403 com literal própria; nada gravado); a troca autorizada com
  histórico audita `material_cliente`/`TROCA_DONO` nomeando os dois lados. Sem histórico a troca segue livre. A tela não
  muda (recusa no toast — `3fe407d9`, T2). Testes: `trocaDonoMaterial.api.test.js`, `trocaDonoMaterialIntegracao.api.test.js`
  (`bc415eb6`). Fora (declarado): compromisso pendente não conta como histórico (B714); motivo da troca (B716).
  Fase 5 (`970c0dfb`): o `UPDATE` só grava se o dono ainda é o lido — um salvar concorrente não regrava o dono antigo
  depois de uma troca autorizada (409; B720). Achado anterior: inativar material de cliente com saldo o tira da posição (C217 — **resolvido na Etapa 113**, `082c210a`: inativar com saldo é recusado, e a mensagem do material de cliente manda "Devolver ao cliente").
- [ ] Sobras permanecem vinculadas ao proprietário — **fora do escopo da Etapa 8, declarado**
  (decisão 11 do design): depende da UI de retalhos/sobras, **feature 15**.
- [x] Devolução ao cliente documentada — `27eb9c9` (Task 6): tipo `DEVOLUCAO_CLIENTE` (saída, pelo
  motor — então lote, série e endereço funcionam), criável **só** pela rota dedicada
  `POST /api/almoxarifado/materiais-cliente/devolucoes`, com `documento_devolucao` obrigatório e
  guarda de "só material com dono". **Isento** da regra de OS/projeto: o destino é o próprio
  proprietário. **O e-mail continua fora** — feature 19.
  > Não confundir com a devolução da **Etapa 7** (feature 12): lá o material **volta** para o
  > estoque (entrada); aqui ele **sai** do prédio de volta para quem é dele.
- [x] Integração com o motor de estoque — **decisão de arquitetura tomada** — `582bc04` (Task 1) +
  invariante em `faf20e7` (Task 2). **Material de cliente vira material normal com dono**
  (decisão 2), e o dono mora na linha do **MATERIAL**, não na de saldo (decisão 3). Razão técnica:
  o disponível deriva de `materiais_almoxarifado.quantidade_atual`, um escalar **por material**
  (`stockService.getSaldoDisponivel`) — repartir propriedade dentro do saldo faria esse escalar
  misturar donos e toda guarda de "saldo insuficiente" viraria cirurgia no núcleo do motor. Razão
  semântica: a chapa do Cliente X tem certificado e corrida próprios e **não pode ser trocada**
  pela do Cliente Y. Custo aceito: o catálogo ganha uma linha por cliente do mesmo item físico.
- [~] Custo não se mistura ao estoque próprio — **parcialmente** — `582bc04` (Task 1). Já excluem
  material de cliente: `valorTotalEstoque` do dashboard, `relatorioEstoqueAtual` e
  `GET /relatorio/posicao-estoque`. **Falta:** custo médio e valorização **por cliente** (o PDF de
  posição por cliente traz quantidades, não valor) — feature 21.
  > **Correção de 2026-08-13 (tarefa extra da Etapa 8c):** este item dizia que o dashboard somava
  > `SUM(quantidade_atual * custo_unitario)`. **Não soma mais** — as três leituras passaram a usar
  > `custoSql.valorEstoqueSql`, porque `custo_unitario` puro ignora a média ponderada e a outra
  > família (`COALESCE(custo_medio, custo_unitario, 0)`) valorava a **zero**. A segregação por dono,
  > que é o que este item afirma, **continua intacta** — a mudança foi só na fórmula do valor. Ver
  > [21-relatorios-dashboards](../21-relatorios-dashboards/README.md).
- [~] Relatórios (spec 17) — **parcialmente** — `6e97715`+`5b5eb55` (Task 8). Entregues:
  **recebidos, consumidos, devolvidos e saldo por cliente**, e as **aplicações por OS/projeto**
  (`clienteEstoqueService.posicaoPorCliente`, `GET /materiais-cliente/posicao`, PDF no navegador).
  > **Correção de 2026-08-13 (tarefa extra da Etapa 8c) — este item estava certo no que prometia e
  > errado no que entregava.** As colunas existiam, mas as listas de tipos eram um **espelho
  > copiado** das do motor, e o espelho ficou para trás **duas vezes**: a 8b criou
  > `PERDA_TERCEIRO`/`CONSUMO_TERCEIRO` e a 8c criou `RETORNO_TRANSFORMACAO`, e nenhum dos três
  > chegou aqui. Efeito: peça creditada por transformação aparecia com **saldo e `recebido = 0`**, e
  > chapa consumida/perdida no terceiro **sumia do saldo sem aparecer em `consumido`** — a conta
  > `recebido − consumido − devolvido = saldo` não fechava. As listas agora **derivam** de
  > `services/almoxarifado/movementTypes.js`. `DEVOLUCAO_CLIENTE` continua fora de `consumido`, e
  > continua sendo a **única** exclusão, porque tem coluna própria (`devolvido`).
  **Faltam:** reservados, sobras, perdas e não conformes por cliente — features 15 e 21.
- [ ] E-mails específicos (spec 14.2: gestor do projeto, comercial, engenharia) — **fora do escopo,
  declarado** (decisão 11): **feature 19**.

### Frontend
- [x] Tela de materiais de cliente — `5b5eb55` (Task 8): `/almoxarifado/materiais-cliente`
  ("Materiais de Clientes"), escolhe o cliente → posição consolidada (recebido, consumido,
  devolvido, saldo, saldo disponível) + aplicações por OS/projeto, botão **PDF de posição** (gerado
  no navegador com `jspdf`, zero mudança de servidor) e botão **"Devolver ao cliente"**.
  Code-split em `routes/lazyModules.js`, menu em `Layout.js`.
- [x] Identificação visual de propriedade em todas as listagens que misturam materiais — selo
  `SeloProprietario` nas três listagens classificadas como "misturar é o correto" na auditoria da
  Etapa 8 (catálogo de Materiais, livro de Movimentações, Extrato do item): UI em `4eaba65`, razão
  social do dono vinda do servidor em `359a152` (entre os dois o selo dizia só "Material de
  cliente", sem nomear quem). **Não coberto:** os relatórios que também misturam por decisão
  (materiais bloqueados, materiais-sem-endereço) continuam sem selo — são leituras de relatório,
  não as telas operacionais que a Task 9 delimitou; fica para quem fechar a feature decidir.

## Regras essenciais + testes de API exigidos

Todos entregues na Etapa 8. O arquivo real que cobre cada regra está na última coluna.

| Regra | Teste | Arquivo |
|-------|-------|---------|
| Material de cliente não pode ser consumido em outro cliente/projeto | `consumir material do cliente A em projeto do cliente B falha` | `tests/api/materialClienteGuardaSaida.api.test.js` (17 casos) |
| **Saída emergencial não fura a guarda do dono** (decisão 6) | `saida emergencial nao fura a guarda do dono` | idem |
| Consumo acima do saldo do cliente falha | `consumo acima do saldo falha` — agora pelo motor, é a guarda genérica de saldo | idem |
| Entrada sem cliente+documento falha (**sem projeto**, ver a correção acima) | `entrada de material de cliente sem documento falha` | `tests/api/materialClienteEntrada.api.test.js` (10 casos) |
| Saldo de cliente nunca entra no estoque disponível próprio | `posicao de estoque proprio exclui material de cliente` | `tests/api/materialClienteSegregacao.api.test.js` (14 casos) + helper `tests/helpers/clienteInvariante.js` |
| Ajuste exige autorização especial | ~~`ajuste de material de cliente sem aprovacao falha`~~ → **renomeado** para `ajuste de material de cliente sem permissao falha` | `tests/api/materialClienteAjuste.api.test.js` (10 casos) |
| Devolução ao cliente baixa o saldo e exige documento | `devolucao ao cliente baixa o saldo e exige documento` | `tests/api/materialClienteDevolucao.api.test.js` (8 casos) |
| As rotas da ilha não existem mais | `rotas da ilha nao existem mais` | `tests/api/materialClienteIlhaAposentada.api.test.js` |
| Material de cliente aceita lote e série como qualquer outro | o ganho da unificação, medido | `tests/api/materialClienteSegregacao.api.test.js` |
| A coluna existe, aceita NULL e tem índice | teste de fundação | `tests/api/materialClienteColuna.api.test.js` (4 casos) |
| Posição por cliente (recebido/consumido/devolvido/saldo + aplicações) | controle bilateral: Alfa mostra o de Alfa e esconde o de Beta, e vice-versa | `tests/api/materialClientePosicao.api.test.js` (8 casos) |
| O selo diz **de qual** cliente, nas quatro respostas | controle positivo bilateral em cada uma (material nosso traz `null`) | `tests/api/materialClienteSeloProprietario.api.test.js` (4 casos) |

> **O nome do teste do ajuste mudou de propósito.** `sem aprovacao` descrevia o fluxo de aprovação
> assíncrono (solicita → pendente → alguém aprova → efetiva), que foi **descartado na decisão 7**
> do design: é máquina de estados nova com tela de pendências e notificação, do tamanho de uma
> etapa inteira. O que entrou é **permissão dedicada**, não aprovação — o nome antigo prometeria
> um fluxo que não existe. Fluxo de aprovação continua na **feature 06**.

## A auditoria das leituras (Task 1) — o que ficou decidido

O risco desta etapa não era quebrar: era **não quebrar e o número ficar errado**. Uma leitura
esquecida faz a chapa do cliente contar como nossa em reposição de mínimo, sugestão de compra,
valor total do estoque e posição — falha silenciosa que nenhum teste existente pegaria. Por isso
**40 leituras** de `materiais_almoxarifado` foram nomeadas e classificadas uma a uma (21 em
`services/almoxarifado/*.js` + `routes/almoxarifado/*.js`, 19 em `routes/almoxarifado.js`). A lista
completa está na Task 1 do plano; o que interessa aqui:

**Classe A — filtra `proprietario_cliente_id IS NULL`** (leitura de estoque próprio):
`alertService` × 3, `purchaseService.verificarEstoqueMinimo`, `reportService.relatorioEstoqueAtual`
e `relatorioAbaixoMinimo`, o contador de reposição do `MAPA_LOCALIZACOES_SQL`,
`stockService.consultarEstoque` (com opt-in: `proprietario_cliente_id=N` ou `incluir_clientes=1`),
e as **6 de `routes/almoxarifado.js`** logo abaixo.

**Classe B — leitura de UM material por id, NÃO filtra**: quem pediu aquele material quer aquele
material, seja de quem for. Filtrar em `stockService.getMaterial` inutilizaria o motor inteiro para
material de cliente, que é justamente o ponto da etapa. **Exceção declarada:**
`alertService.verificarAlertaPorMaterialId` é leitura por id (classe B pela forma) mas alerta de
reposição (classe A pela semântica) — **filtra**, e o comentário no código diz por quê, senão um
`IS NULL` numa busca por id parece bug.

**Classe C — misturar É o comportamento correto, NÃO filtra, e o selo é a contrapartida.** Esta
classe **não existia na spec de design** (que previa só A e B) e foi achada ao escrever o plano:
sem ela, três leituras teriam de ser forçadas para A ou B e ficariam erradas nos dois casos. São
conjuntos **físicos** — a chapa do cliente ocupa a prateleira de verdade e é bloqueada de verdade:

| Leitura | Por que não filtra |
|---|---|
| `reportService.relatorioMateriaisBloqueados` | relatório de **qualidade**: material de cliente bloqueado é exatamente o que o almoxarife precisa ver |
| 1º subselect do `MAPA_LOCALIZACOES_SQL` (soma física por localização) | escondê-lo faria o mapa **mentir sobre ocupação** de prateleira |
| `GET /relatorios/materiais-sem-endereco` | endereçar material do cliente é tão necessário quanto endereçar o nosso |
| `GET /materiais`, `GET /movimentacoes`, `GET /materiais/:id/extrato` | são as **telas operacionais**, e o selo (`4eaba65`+`359a152`) é o que evita a confusão |

> O par do `MAPA_LOCALIZACOES_SQL` **discorda de propósito dentro do mesmo SQL**: o subselect de
> ocupação física inclui a chapa do cliente, o de reposição a exclui. Medem coisas diferentes —
> **não "uniformizar"**. Um teste prende os dois lados.

**As 6 leituras que a contagem de 19 da spec de design NÃO cobria.** A spec mandava varrer
`services/almoxarifado/*.js` + `routes/almoxarifado/*.js` — o **subdiretório** —, deixando de fora
`server/routes/almoxarifado.js`, o arquivo de rotas v1. Corrigido em `9d70d8c` (a spec de design
diz que estava errada). As seis, todas classe A, todas filtradas em `582bc04`:
`routes/almoxarifado.js:217` (`totalMateriais`), `:221` (`materiaisCriticos`), `:225`
(`materiaisZerados`), `:229` (**`valorTotalEstoque` — sem o filtro, patrimônio de terceiro
contabilizado como nosso**), `:239` (top 10 de críticos) e `:993`
(`GET /relatorio/posicao-estoque`, **literalmente a rota que o teste exigido nesta spec nomeia**).

**Não coberto pelo selo, decisão declarada:** os relatórios que também misturam (materiais
bloqueados, `materiais-sem-endereco`) continuam **sem selo** — são leituras de relatório, não as
telas operacionais que a Task 9 delimitou. Fica para quem fechar a feature decidir.

## O que a Etapa 8 NÃO cobre

- **Materiais em terceiros** — feature 14, virou **Etapa 8b**.
- **E-mails específicos** — feature 19.
- **Sobras vinculadas ao proprietário** — feature 15.
- **Relatórios de perdas/não conformes/reservados por cliente** e valorização por cliente — feature 21.
- **Aprovação assíncrona de ajuste** — feature 06 (descartado na decisão 7, ver acima).
- **Comprovante de devolução ao cliente em PDF** — o único PDF da etapa é o de **posição por
  cliente**. A decisão 10 do design fala em "os dois PDFs", mas o escopo acordado nomeia só um; a
  devolução em si (tipo `DEVOLUCAO_CLIENTE`) entra, só o documento impresso não.
- **A pendência do `aplicar_ajustes` da conferência de inventário** (ver a ressalva do checklist).

## ~~Furo conhecido — o estorno não confere o dono (C211, achado na Etapa 104)~~ — ✅ resolvido na Etapa 106 (`d6493a7e`)

*(O texto abaixo é o registro da 104, mantido; a correção está no checklist acima.)*


A decisão 7 restringe o **ajuste** de material de cliente a quem tem `ajustar_material_cliente` (Administrador) — no motor,
`ownerRules.assertAjustePermitido`. O **estorno** do ajuste (`POST /api/almoxarifado/movimentacoes/:id/cancelar`, gate
`ajustar_estoque`: Administrador e Gestor) não chama essa regra: medido na Etapa 104 (sonda com e sem localização), o
Gestor recebe 403 ao ajustar e **200** ao estornar o ajuste do Administrador, e o saldo do cliente volta. Anterior à 104
(a etapa não tocou o estorno). Candidata da Etapa 106 — ver a próxima tarefa no plano da Etapa 104. O status 🟢 desta
feature fica, com este furo declarado.

## ~~Furo conhecido — a troca do dono no cadastro contorna o ajuste e o estorno (C213, achado na Etapa 106)~~ — ✅ resolvido na Etapa 108 (`cd7d5118`)

*(O texto abaixo é o registro da 106, mantido; a correção está no checklist acima. A regra continua olhando o dono de
agora — o que mudou é que o dono de material com histórico não muda mais sem `ajustar_material_cliente`.)*

`PUT /api/almoxarifado/materiais/:id` (gate `editar_material`: Administrador, Almoxarife, Engenharia) aceita
`proprietario_cliente_id` no merge genérico, inclusive `null`, em material **com saldo**. Medido (sonda da Etapa 106): o
Almoxarife, **sozinho**, tira o dono (200), ajusta 10 → 50 como material nosso (201) e devolve o dono (200) — o saldo do
cliente mudou sem `ajustar_material_cliente` e sem a auditoria `material_cliente` (a edição do material é auditada como
`ATUALIZACAO`, com o de → para). As guardas das Etapas 8 e 106 olham o dono **de agora**. Candidata da Etapa 108 — ver a
próxima tarefa no plano da Etapa 106.

## Dependências

- 03 (motor — unificação feita) · 06 (aprovação assíncrona de ajuste, descartada nesta etapa) ·
  12 (devolução para o estoque, não confundir com `DEVOLUCAO_CLIENTE`) · 15 (sobras vinculadas) ·
  19 (e-mails) · 21 (relatórios e valorização por cliente).

## Etapa 156 — o Proprietário com a lista de clientes recusada (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa156-repeticao-listas-recusadas-e-prazo-do-mapa.md` (RN-156.02, C366). Só a tela; o servidor não muda.

**O que estava errado:** o cadastro de material trocava a recusa da lista de clientes (o seletor **Proprietário**) por uma lista vazia, calada — a quem perdeu o Comercial, o
Almoxarifado e o Operacional com a tela aberta (o portão das listas, Etapa 154), o seletor só tinha *"—"*, sem dizer por quê.

**Entregue:**

- [x] **O motivo** — `75e772cf`: `MaterialAlmoxarifadoForm` guarda o erro de `/clientes` e desenha a frase sob o **Proprietário**.
- [x] **O dono fora da lista** (Fase 2 I3) — `75e772cf`: na edição de um material do cliente 7 com a lista recusada, o seletor mostrava *"GMP
  (estoque próprio)"* com o estado `"7"` (o submit preservava o dono, a tela mostrava outro) e *GMP* não disparava troca; agora *"Cliente #7 —
  fora da lista"* marcado, e *GMP* manda `null`.
- [x] **Testes** — `MaterialAlmoxarifadoForm.test.js` (71; o teste antigo que rejeitava `/clientes` com `new Error('403')` — sem
  `response`, a falha genérica — passou ao fixture do 403 real).

## Etapa 170 — as datas no dia de Brasília (2026-10-20)

Só exibição — nenhuma rota, consulta, valor gravado ou porta de saldo mudou. Plano:
`docs/superpowers/plans/2026-10-20-almoxarifado-etapa170-as-datas-do-chat-de-compras-e-do-almoxarifado-no-dia-de-brasilia-e-o-limite-dos-logs.md`.

- [x] O *Gerado em* do PDF de posição no dia do computador de quem gera — antes o dia UTC (`{ timeZone: 'UTC' }`: das 21h à meia-noite,
  o de amanhã); `geradoEm` ilegível → hoje (antes *Invalid Date* no papel). O PDF é montado no **navegador** (o fuso do servidor não entra).
  `3fb6aa0e`; do clique ao papel em `9353c1d5`.

## Etapa 174 — a posição por cliente enxerga as entregas por requisição (2026-10-22)

Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa174-entrega-com-os-e-consumo-por-os.md`. Nenhuma linha de
`clienteEstoqueService.posicaoPorCliente` mudou: as **aplicações** (`mv.os_id`/`mv.projeto_id` das saídas de consumo) passam a incluir as
entregas por requisição porque a SAÍDA da entrega agora grava o `os_id` da requisição (feature 22, RN-174.01).

- [x] Material de cliente sem projeto, com a OS cadastrada do **mesmo** cliente: a entrega passa (antes recusava *"…so pode sair com OS ou
  projeto DESSE cliente…"*) e a aplicação aparece na OS — `4b8945a1`.
- [x] **Fase 5 (B1115)** — requisição com projeto do cliente A e OS do cliente B: o projeto vence na regra do dono e a entrega passa; antes, a
  saída gravava a OS de B e a posição do cliente A mostrava *"aplicado na OS de B"* (e o consumo por OS de B somava material de A). Agora a
  saída leva só o projeto; com projeto e OS do mesmo cliente, a aplicação mostra os dois — `c3655b0f` (teste pela rota
  `GET /api/almoxarifado/materiais-cliente/posicao`, nos dois cenários).
- [ ] **Fora:** as entregas antigas não ganham a OS (B1118) — a posição continua mostrando-as só se tinham projeto; requisição que só digita o
  número da OS não leva a OS.

## Etapa 176 — o recebimento informa a OS (material de cliente para industrialização) (2026-10-22)

Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa176-recebimento-com-os.md`. Origem: a resposta do cliente sobre industrialização
(*"um estoque de materiais do cliente que ficam em nosso estoque"*); a pergunta "o material já vem para uma OS?" **aguarda resposta** — por
isso a OS é opcional (B1150). **Não existe porta `ENTRADA_CLIENTE`**: material de cliente entra pelo recebimento normal como `ENTRADA_COMPRA`
(o plano da 174 falava de "entrada de material de cliente" como outra porta — não é).

- [x] **OS opcional no recebimento** (`recebimentos_material_almoxarifado.os_id`, criada no boot) e a régua única
  `reservaDaOs.osDoRecebimento` (com pedido gravado, a OS **viva** do pedido; sem, a própria) — `c1c04e1b` (B1150, B1151).
- [x] **O que entra com a OS fica reservado para ela** nas três portas (nota, inspeção, NC), a requisição da OS converte, a OS que fecha solta —
  a mecânica da 171, agora também para a NF sem pedido — `c1c04e1b`; ponta a ponta até a posição do cliente em `f5c75c68`.
- [x] **Guarda do dono** (`ownerRules.problemasDoDonoComOs`): sem pedido, com a OS aberta, material de cliente com OS de outro cliente →
  400 *"Material ⟨codigo⟩ pertence ao cliente ⟨X⟩, mas a OS ⟨numero⟩ é do cliente ⟨Y⟩"*; OS sem cliente → *"… mas a OS ⟨numero⟩ não tem
  cliente"*; um item ruim recusa a nota inteira; de novo na pré-checagem do processamento (dono trocado no meio) — `c1c04e1b`; restrita ao
  recebimento sem pedido e à OS aberta em `cf451bed` (B1152, B1153 — **a T1 recusava também o pedido, e isso travava o pedido parcialmente
  recebido**).
- [x] **O dono conferido sob a trava** na criação da reserva da OS (`reservarParaOsSobTrava`): não casa → não reserva, material livre —
  `eb82e52b` (B1154; a OS troca de cliente pela rota core — o plano dizia que não, **estava errado**).
- [x] **Posição por cliente** (`/materiais-cliente/posicao`) com a aplicação na OS e a OS que fecha devolvendo ao estoque **do cliente**
  (segregado da posição de estoque próprio) — provado em `f5c75c68`, sem mudar `clienteEstoqueService`.
- [ ] **Fora (D (176)):** a `ENTRADA_MANUAL` com OS não reserva nem confere o dono; *Aplicado em* é bruto (não abate devolução) e não mostra a
  OS da entrada; a troca de cliente da OS depois da reserva criada não a solta.

## Etapa 186 — o PDF de posição do cliente cabe na folha (2026-10-22)

Só desenho do PDF — nenhuma rota, consulta, valor gravado ou porta de saldo mudou. Plano:
`docs/superpowers/plans/2026-10-22-almoxarifado-etapa186-pdfs-de-remessa-e-posicao-dentro-da-folha.md` (`36208ddd`, emendas `3088625f`).

- [x] **Cada célula quebra em linhas, nada é cortado** (`client/src/utils/posicaoClientePdf.js`): antes cortada por contagem (34 letras nos
  itens, 60 nas aplicações) numa linha só — o código de EPI de 17 letras invadia a coluna Material, o nome de 71 letras perdia 37 e o
  projeto de 80 perdia 20. Agora a quebra é por largura medida (`pdfTexto.js` — **B1231**), as duas tabelas passam por uma função só, o item só
  começa na página se a última linha dele fica até 275 (itens) / 280 (aplicações) (**B1233**) e o cabeçalho é repetido em toda página nova
  (**B1234**). O título com a razão social quebra em 182 mm (a de 69 letras, a maior do banco, ia a 233 mm — **B1236**). `225ee70b`,
  `bc1ca22f`; pela tela com a fixture gravada da rota real `9ea04c28`.
- [x] **A unidade sai inteira e o número nunca quebra** (fix-round da Fase 5, `f541130a`): a coluna **Un.** tinha 11 mm e partia *TAMBOR*
  (13,1 mm, unidade do cadastro) em *TAMBO* / *R*; agora colunas dos itens `x = 14, 48, 100, 115, 135, 155, 175` (Un. 14 mm, números 19, 19,
  19 e 21 — **B1232** emendada; as das aplicações ficam `14, 48, 144`). Os números em formato brasileiro, até 4 casas (*0,3*, não
  *0.30000000000000004* quebrado em duas linhas que pareciam dois números; o *Saldo total* também — **B1238** reescrita); número que não
  cabe encolhe a fonte (9 → 6) e só quebra, sem perder nada, acima de *9.999.999.999,9999*.
- A tela **Materiais de clientes** continua mostrando o número como vem do servidor (*12.5*); só o PDF formata (*12,5*). *(Feito na 199 — `eb3a48c3`.)*
- Fora: célula mais alta que uma página ainda passa do rodapé — **D (186)**. Novidades: seção "Etapa 186", **B1230** a **B1238**.

## Etapa 199 — a tela com vírgula (2026-11-05)

Só tela — nenhuma rota, consulta ou valor gravado mudou. Plano:
`docs/superpowers/plans/2026-11-05-almoxarifado-etapa199-virgula-e-espacos-do-termo.md` (`3f5b8690`).

- [x] **Recebido, Consumido, Devolvido, Saldo, a quantidade de cada aplicação e o saldo do rótulo da janela de devolução no formato do
  papel** (`MateriaisClienteAlmoxarifado.js` com `formatarQuantidade` de `utils/pdfTexto.js`, a mesma do PDF — RN-199.01, **B1336**):
  *12,5*, *0,3*, *1.250,75*; vazio → *0*. A cor do selo e o botão **Devolver** continuam pelo número (RN-199.02). `eb3a48c3`.
- Testes `[RN-199.01]` em `MateriaisClienteAlmoxarifado.test.js` (3), com controle positivo; a lacuna "vazio vira travessão" achada na
  revisão e coberta.
- **C448** resolvido. Fora: as outras telas do módulo com o formato delas — **D (199)**. Novidades: seção "Etapa 199", **B1336**.

## Etapa 235 — a devolução ao cliente pelo lote das séries (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa235-devolucao-cliente-lote-das-series.md`. Parte da **D (233) 3** (spec 10).
Sonda da Fase 0: a devolução de `[B1]` (lote L2 **BLOQUEADO**) com o lote em branco → 201, livro `lote_id` NULL, "sem lote" −1; `[A1, B1]`
de lotes diferentes → 201; e a janela, que mandava só quantidade e documento, recebia *"material com controle de serie: informe 1 serie(s)…"*.

> ⚠️ **Estava errado:** o comentário da rota (`extended.js`, desde a Etapa 8) dizia *"a tela da Task 8 oferece seletor de lote e de serie"*,
> e o manual dizia *"Lote / série / localização de origem — conforme o controle do material"*. A janela nunca ofereceu nenhum dos três:
> material de cliente com série ou com controle de lote **não era devolvível pela tela**. Corrigidos (**C540**); a janela lista as séries desde
> esta etapa; lote e localização de origem continuam fora (**D (235)**).

- [x] **RN-235.01 a .04 (B1535)** — `POST /materiais-cliente/devolucoes` declara `lotePelasSeries`: a série de lote bloqueado, reprovado ou
  vencido não sai; séries de um lote só (com o saldo do lote cobrindo) gravam esse lote e o estorno volta a ele; lotes diferentes → 400 da
  saída avulsa — `ec512062`; lote escolhido diferente do da série, "nada saiu" completo — `69ce32d3`.
- [x] **RN-235.05** — não muda: lote escolhido; séries sem lote; material com controle de lote (*exige lote*); material sem série — `ec512062`.
- [x] **RN-235.06 (B1536)** — `GET /materiais-cliente/posicao`: cada item com `controle_serie` e `controle_lote` (0/1, NULL → 0); fixture da
  posição do client regravada — `ec512062`, NULL `69ce32d3`.
- [x] **RN-235.07 a .09 (B1538)** — a janela **Devolver ao cliente**: `#dev-series` (séries `EM_ESTOQUE`, `· lote X`), a de lote impedido apagada
  (`#dev-series-impedidas`), `#dev-series-lote-da-devolucao`, `#dev-series-contador`, a parada antes de enviar (lotes diferentes; marcadas ≠
  quantidade) e `serie_ids` no corpo; material com controle de lote → `#dev-exige-lote` e não envia — `94a094ef`; troca de material,
  resposta atrasada, contador — `69ce32d3`.
- [ ] **Fora (declarado, D (235)):** ~~seletor de lote~~ (**feito na Etapa 236**, abaixo) e localização de origem (*feita na **Etapa 240***); o vencido barra (**B1537**, em aberto); o material reservado para OS é recusado pelo disponível (**C541**, já era); os
  fluxos internos (resto da D (233) 3).

Testes: `devolucaoClienteLoteDasSeries.api.test.js` (12); `MateriaisClienteDevolucaoSeries.test.js` (12; o da `#dev-exige-lote` saiu na 236). Continua 🟢.

## Etapa 236 — o seletor de lote da devolução ao cliente (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa236-devolucao-cliente-seletor-de-lote.md`. **D (235)** 1. Só tela: a rota já aceitava
`lote_id` e a lista `GET /materiais/:id/lotes?com_saldo=1` já trazia `elegivel` (a régua da rota — provado pela integração da T1).

- [x] **RN-236.01 a .04** — material com `controle_lote`: `#dev-lote` com os lotes com saldo (`<codigo> — saldo <n>`, ` — vence DD/MM/AAAA`,
  ` (vencido, liberado)`); o não elegível desabilitado com ` — <situação>: não sai` e `#dev-lotes-impedidos`; um único elegível já vem
  escolhido (**B1539**); lista vazia `#dev-lote-vazio`; falha da busca → toast; resposta atrasada não pinta outro material — `5f5c1af4`.
- [x] **RN-236.05** — sem lote → *"Escolha o lote da devolução"*, sem POST; com lote → `lote_id` numérico no corpo; trocar de material zera o
  lote — `5f5c1af4`.
- [x] **RN-236.06** — lote e série: `#dev-series-escolha-lote` sem lote; com lote, só as séries dele; trocar de lote desmarca (**B1541**) —
  `5f5c1af4`.
- [x] **RN-236.07** — a `#dev-exige-lote` saiu — `5f5c1af4`.
- [x] **RN-236.08** (servidor sem mudança) — lote ATIVO sai dele; bloqueado, reprovado, vencido sem liberação e acima do lote recusados;
  vencido liberado sai; a rota aceita exatamente os `elegivel` da lista — `c31d2472`.
- [ ] **Fora (declarado, D (236)):** localização de origem (*feita na **Etapa 240**, abaixo*) (**B1541**; com a padrão bloqueada a devolução é recusada — **C543**, já era); material com controle de lote e séries **sem lote** (não devolvível pela
  tela); o vencido barra (**B1537**/**B1540**); o saldo do seletor é o do lote, não o livre (**C542**); os fluxos internos (resto da D (233) 3).

Testes: `devolucaoClienteSeletorDeLote.api.test.js` (7); `MateriaisClienteDevolucaoLote.test.js` (15). Continua 🟢.

## Etapa 237 — o aviso da localização padrão bloqueada na devolução ao cliente (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa237-devolucao-cliente-localizacao-bloqueada.md`. Fatia visível da **C543**
(o motor recusa a saída sem origem com a padrão bloqueada — `stockService.js:1565` — e isso não muda).

- [x] **RN-237.01** — `GET /materiais-cliente/posicao`: cada item com `localizacao_padrao_codigo` (null sem padrão) e
  `localizacao_padrao_bloqueada` (booleano; false sem padrão) — `ac98e771`.
- [x] **RN-237.02** — integração: `true` exatamente quando a devolução é recusada com *"Localização ⟨código⟩ está bloqueada"*;
  desbloqueada, 201 — `ac98e771`.
- [x] **RN-237.03** — `#dev-loc-bloqueada` com o código e **Confirmar devolução** desabilitado, sem POST (**B1542**) — `e50a98ec`.
- [x] **RN-237.04** — `false` ou campo ausente: a janela de antes — `e50a98ec`.
- [ ] **Fora (declarado, D (237)):** a recusa do motor continua (origem na janela é a **D (236)** 1) — *resolvida na **Etapa 240** (abaixo)*; o aviso é o da hora da carga da posição.

Testes: `materialClientePosicaoLocalizacaoBloqueada.api.test.js` (4); `MateriaisClienteDevolucaoLocalBloqueado.test.js` (3). Continua 🟢.

## Etapa 239 — com lote, a padrão bloqueada não barra a devolução ao cliente (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa239-saida-lote-prateleira-do-lote.md`. A **C543** no motor (regra na spec 10,
seção "Etapa 239").

- **A Etapa 237 dizia "o motor recusa a saída sem origem com a padrão bloqueada — e isso não muda"; deixou de valer para a saída com lote**
  (e a **RN-237.02**, "`localizacao_padrao_bloqueada` é `true` exatamente quando a devolução é recusada", vale só para a devolução sem lote —
  o teste dela usa material sem lote e continua verde).
- [x] **RN-239.05** — integração pela rota: material de cliente com lote, padrão bloqueada, lote em A → 201 e baixa A; o lote só em X
  bloqueada → 400 *"Localização X está bloqueada"* — `e21132d1`.
- [x] **RN-239.06** — a posição ganha `permite_saldo_negativo` (o efetivo: o do material ou o global); a janela avisa e apaga o Confirmar só
  na devolução sem lote (sem controle de lote; com série, sem as marcadas de um lote só; ou com saldo negativo permitido) — **B1544** —
  `e21132d1` (posição), `9e33f948` (tela).

Testes: `saidaLotePrateleiraDoLote.api.test.js` (14, inclusive a posição); `MateriaisClienteDevolucaoLocalBloqueado.test.js` (6). Continua 🟢.

## Etapa 240 — a devolução ao cliente escolhe de onde sai (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa240-origem-devolucao-cliente.md`. Resolve a **D (236)** 1 (a origem na janela).

- **A rota da devolução já aceitava `localizacao_origem_id`, mas só PREFERIA a origem** (a Etapa 8 a declarou no `DevolucaoClienteSchema`
  sem `origemEstrita`): origem A com 2 e devolução de 3 saía 201, drenava B e o livro gravava "saiu de A". Ninguém mandava origem (a tela não
  tinha o campo), então o defeito não aparecia. Desde a 240 a rota passa `origemEstrita: true` (**B1545**).
- [x] **RN-240.01** — a janela tem o campo **Sai de** (automático = sem origem); com um endereço, o POST leva `localizacao_origem_id` —
  `077ca21f`; pela rota, sem lote com a padrão bloqueada e origem livre → 201 e o livro grava a origem — `81c9ed15`.
- [x] **RN-240.02** — origem estrita: *"O saldo em ⟨código⟩ (2) não cobre a quantidade (3) — a saída tiraria de outros endereços"*, nada sai
  (com e sem lote) — `81c9ed15`; a janela avisa *"Em ⟨código⟩ há só 2: devolva até 2 ou escolha outro endereço."* e apaga o Confirmar —
  `077ca21f`.
- [x] **RN-240.03** — sem origem, o automático de antes — `81c9ed15`.
- [x] **RN-240.04** — origem bloqueada: 400 *"Localização ⟨código⟩ está bloqueada"* — `81c9ed15`; na janela, a opção apagada com
  *" — bloqueada"* e a frase — `077ca21f`.
- [x] **RN-240.05** — `GET /estoque/:materialId/saldos` com `localizacao_bloqueada` — `81c9ed15`.
- [x] **RN-240.06** — os endereços do lote da devolução (**B1546**) — `077ca21f`; o lote das séries só quando o saldo do lote cobre (Fase 5, achado 1) — `fb01d574`.
- [x] **RN-240.07** — o aviso da 237 com o texto novo, e some com um endereço escolhido — `077ca21f`.
- [ ] **Fora (declarado, D (240)):** a série na prateleira escolhida (**C545**); a lista é a da hora em que a janela abriu; o saldo é o
  físico do endereço, não o livre.

Testes: `devolucaoClienteOrigem.api.test.js` (6); `MateriaisClienteDevolucaoOrigem.test.js` (6); `MateriaisClienteDevolucaoLocalBloqueado.test.js`
(6, o literal novo do aviso). Continua 🟢.

## Etapa 241 — o seletor de lote mostra o livre (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa241-livre-no-seletor-de-lote.md`. Resolve a **C542** (o seletor mostrava só o
saldo do lote; com o material reservado para a OS, a recusa vinha ao confirmar).

- [x] **RN-241.01** — `GET /materiais/:id/lotes` com `livre` = max(0, min(saldo do lote, livre do material)) e `livre_do_material`, o livre
  na régua do motor (`livreDeCaixaSql`); saldo negativo permitido → `null` — `6e3a496a`. **Fase 5 (`0989e7e3`):** o plano dizia "saldo
  negativo permitido → null (o motor não limita)" — **estava incompleto**: o negativo é o efetivo (material **ou** global), e com caixa
  separada sem reserva o motor limita a físico − caixa (sem o teto do lote); o teto do lote é o das linhas **positivas** (as do claim).
- [x] **RN-241.02** — na janela de devolução, o rótulo *"L1 — saldo 3 — livre 2"* quando o livre é menor que o saldo — `0cc2141d`.
- [x] **RN-241.03** — a frase *"Livre é o que não está reservado nem retido no material (a reserva é do material, não do lote): de nenhum lote
  sai mais que o livre."* — `0cc2141d`.
- [x] **RN-241.04** — quantidade acima do livre do lote escolhido: *"Do lote L1 estão livres só 2: devolva até 2 ou libere a reserva do
  material."* e o Confirmar apagado (**B1547**) — `0cc2141d`.
- [x] **RN-241.05** — Movimentações, Saída e Perda: o mesmo rótulo; Transferência não — `0cc2141d`.
- [x] **RN-241.06** — integração lista × rota: o livre sai (201), o livre + 1 é recusado pelo disponível — `6e3a496a`.
- [ ] **Fora (declarado, D (241)):** o livre não é "do lote" (**C526**); Devoluções e Sobras com o rótulo de antes (**B1548**); o **Sai de**
  continua com o físico da prateleira.

Testes: `loteLivreNoSeletor.api.test.js` (12); `MateriaisClienteDevolucaoLoteLivre.test.js` (5); `LoteSeletor.test.js` (bloco da 241, 3).
Continua 🟢.

## Etapa 242 — o aviso de material reservado para uma OS (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa242-aviso-reservado-para-os.md`. Resolve a **C541** (o material de cliente que
entra com OS fica reservado para ela; na janela de devolução sem lote nada avisava e a recusa vinha ao confirmar).

- [x] **RN-242.01** — `GET /materiais-cliente/posicao`: cada item com `livre` (a régua do motor — o mesmo `livre_do_material` da lista de
  lotes; a conta foi extraída para `lotService.livreDoMaterialParaSaida`) e `reservas: [{ os, projeto, quantidade }]` (ATIVAS, resto,
  somadas pela OS cadastrada, senão pelo texto, senão pelo projeto) — `d4edb6bc`. **Fase 5 (`3f42ece3`):** o plano não tinha o
  `projeto` — a reserva de projeto sem OS era somada ao "sem OS" (reproduzido por sonda).
- [x] **RN-242.02** — o rótulo *"Quantidade (saldo: 5 UN — livre 2 UN)"* quando o livre é menor que o saldo — `423613d7`.
- [x] **RN-242.03** — *"Reservado: 2 UN para a OS 1234 e 1 UN sem OS. Livre para devolver: 2 UN."* (com o projeto, *"para o projeto
  Ponte"*; com saldo negativo permitido, sem a frase) — `423613d7`, `3f42ece3`.
- [x] **RN-242.04** — acima do livre: *"Estão livres só 2 UN deste material: devolva até 2 ou libere a reserva em Reservas."* (sem reserva,
  sem o "ou libere…") e o Confirmar apagado; com o aviso do lote (241) na tela, este não repete (**B1550**) — `423613d7`.
- [x] **RN-242.05** — integração posição × rota: o livre sai (201), o livre + 1 é recusado com *"Saldo insuficiente. Disponível: {livre} UN"*
  — `d4edb6bc`.
- [ ] **Fora (declarado, D (242)):** liberar a reserva pela janela; a tabela da posição e o PDF; conferir se a OS está aberta; a reserva de
  OS excluída aparece como "sem OS".

Testes: `posicaoClienteReservadoParaOs.api.test.js` (8); `MateriaisClienteDevolucaoReservado.test.js` (12); a fixture
versionada `client/src/utils/__fixtures__/posicaoCliente.rota.json` regravada (`8e84fea8`). Continua 🟢.
