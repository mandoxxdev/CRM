# Levantamento: troca do SQLite pelo PostgreSQL (29/12/2026)

> Item 13 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-29_revisao-seguranca-e-pacotes.md`.
> Só levantamento: **nenhum código mudou**. Motivo: na versão 6 o pacote `sqlite3` se declarou sem manutenção
> (B1902, ver B1900 a B1903 em `docs/almoxarifado-novidades-por-etapa.md`), então a migração planejada deixou de ser
> conveniência. Este documento serve para estimar a troca com segurança.

## 0. Como os números foram medidos

Tudo no Git Bash, a partir de `server/`, escopo de produção `index.js routes services` (sem `tests/`, `scripts/`,
`node_modules`). Os números contam **ocorrências do texto** (`grep -o`), comentários incluídos; os marcados *aprox.*
usam regex com margem.

**Armadilha encontrada na própria medição:** `grep -rE 'db\.run(' ... | wc -l` devolveu **0** em todos os padrões. O
`(` sem escape é erro de ERE ("Unmatched ( or \\("), o erro vai para o stderr e o `wc` conta 0. Daí as duas regras usadas:

- chamadas literais com `grep -F` (texto fixo, sem regex);
- todo padrão regex passa antes por um **controle positivo**: a mesma regex roda sobre uma linha de exemplo que *tem*
  de casar. Se o controle der 0, o número não vale. Quatro controles deram 0 na primeira rodada (`printf(`, `substr(`,
  `instr(`, `iif(`: a amostra começava a linha e a regex exige um caractere antes) e foram refeitos com amostra válida.
  Outro falso positivo apareceu do lado oposto: `BOOLEAN` com `-i` casava o `Boolean(` do JavaScript (138); sem `-i`, 0.

Função usada (script de rascunho, fora do repositório):

```bash
cd server; ESCOPO="index.js routes services"
c(){ rot="$1"; fl="$2"; pat="$3"; amostra="$4"
  pos=$(printf '%s\n' "$amostra" | grep $fl -o -E -- "$pat" | wc -l)          # controle positivo, tem de ser >= 1
  tot=$(grep -r --include=*.js $fl -o -E -- "$pat" $ESCOPO | wc -l)
  top=$(grep -r --include=*.js $fl -o -E -- "$pat" $ESCOPO | cut -d: -f1 | sort | uniq -c | sort -rn | head -3)
  echo "$rot ctrl=$pos total=$tot $top"; }
c "INSERT OR IGNORE" -i 'INSERT OR IGNORE' "db.run('insert or ignore into x')"
c "julianday(" -i 'julianday\(' "julianday('now') - julianday(x)"
# chamadas: grep -rF --include=*.js -o 'dbRun(' services/almoxarifado | wc -l
```

Sem acento nos padrões: os SQL do código são ASCII; os arquivos são LF (CRLF quebraria âncoras `$`, evitadas).

## 1. Como o banco é acessado

- **Uma conexão só.** `server/index.js:1274` abre `new sqlite3.Database(dbPath, ...)` (`dbPath` =
  `PERSISTENT_DATA_DIR/database.sqlite`). No callback: `configureSqlite(db)` (PRAGMAs: WAL, `foreign_keys`,
  `busy_timeout`) e `wrapDatabase(db)`, ambos em `server/services/sqliteConcurrency.js`.
- **`wrapDatabase`** troca `db.run/get/all/exec` por versões com retry de `SQLITE_BUSY` e uma **fila global de escrita**
  (`writeChain`): todo `run`/`exec` do processo roda um por vez. Mantém o `this.lastID`/`this.changes` do driver no
  callback. Acrescenta `db.execEmTransacao(corpo)` (`BEGIN IMMEDIATE; corpo; COMMIT;` num `exec`, `ROLLBACK` na mesma vaga).
- **O mesmo objeto `db` é injetado** em todas as rotas (`require('./routes/almoxarifado')(app, db, ...)`) e daí nos
  serviços. É a costura natural para um adaptador.
- **Helpers promisificados**: `services/<modulo>/db.js` com `dbRun/dbGet/dbAll` (almoxarifado, chat, compras, frotas,
  produção, todolist), devolvendo `{ lastID, changes }`; cópias locais em `services/osEspecificacoesDoItem.js` e
  `promisifyDb` em `services/dbRecovery.js`. `db.prepare` aparece 10 vezes no `index.js`; `db.serialize`, 2.
- Fora do escopo de produção: 4 scripts em `server/scripts/` abrem o `sqlite3` direto.

| Onde | Chamadas ao banco | Detalhe |
|---|---:|---|
| `server/index.js` (22.522 linhas) | 743 | `db.run` 344, `db.get` 225, `db.all` 161, `db.prepare` 10, `execEmTransacao` 2, `serialize` 1 |
| `server/routes/` | 291 | `almoxarifado.js` 164, `almoxarifado/extended.js` 48, `compras.js` 35, `compras/fornecedores.js` 9, demais ≤ 8 |
| `server/services/almoxarifado/` | 1.336 | quase tudo via `dbRun/dbGet/dbAll` |
| `server/services/frotas/` | 176 | |
| `server/services/compras/` | 123 | |
| `server/services/industrializacao/` | 102 | |
| `server/services/producao/` | 100 | |
| `server/services/*.js` (núcleo) | 70 | |
| `server/services/chat/` | 58 | |
| `server/services/financeiro/` | 36 | |
| `server/services/todolist/` | 20 | |
| `server/services/operacional/` | 19 | |
| **Total produção** | **≈ 3.075** | 199 tabelas distintas criadas por `CREATE TABLE IF NOT EXISTS` |

Placeholders `?` seguidos de `,` ou `)`: 2.833 ocorrências (*aprox.*). O `pg` usa `$1, $2…` — conversão mecânica no
adaptador, não à mão.

## 2. SQL específico do SQLite

Todos com controle positivo = 1 ou mais. Risco: **A** = muda resultado em silêncio; **M** = quebra com erro visível; **B** = troca mecânica.

| Construção | Ocorr. | Arquivos (top) | Equivalente PG | Risco |
|---|---:|---|---|---|
| `INSERT OR IGNORE` | 41 | almox/`schema.js` 22, `notificationQueueService.js` 5, `index.js` 3 | `ON CONFLICT DO NOTHING` (o SQLite também aceita) | B |
| `INSERT OR REPLACE` | 1 | `index.js` | `ON CONFLICT (...) DO UPDATE` | B |
| `ON CONFLICT` (16 com `DO UPDATE SET`) | 18 | `index.js` 3, `systemPermissions.js` 2 | igual no PG (exige alvo do conflito) | B |
| `datetime(` (80 com `'now'`) | 88 | `index.js` 18, industrializacao/`schema.js` 11, `requisitionReminderService.js` 8 | `now()` / `to_char(...)` se a coluna continuar texto | A |
| `date(` (*aprox.*) | 214 | `index.js` 63, `producaoService.js` 35, `reportService.js` 31 | `::date`, `current_date` | A |
| modificadores `'-30 days'` etc. | 22 | `index.js` 7, `frotasService.js` 5, `diaLocal.js` 3 | `interval '30 days'` | A |
| `'localtime'` | 1 | `diaLocal.js` | `AT TIME ZONE 'America/Sao_Paulo'` | A |
| `strftime(` | 17 | `index.js` 10, `reportService.js` 2 | `to_char` / `extract` | M |
| `julianday(` | 39 | `index.js` 15, `alertRegistry.js` 14, `reportService.js` 4 | `extract(epoch from a-b)/86400` | A |
| `CURRENT_TIMESTAMP` | 650 | `index.js` 198, almox/`schema.js` 81, `stockService.js` 73 | existe; mas no PG é `timestamptz`, não texto UTC | A |
| `IFNULL(` | 4 | `index.js` | `COALESCE` (portável hoje) | B |
| `GROUP_CONCAT(` | 3 | `index.js` 2, `routes/compras.js` 1 | `string_agg` (o SQLite 3.52 do sqlite3 6 também tem) | B |
| `COLLATE NOCASE` | 16 | 12 arquivos (compras, frotas, chat) | `citext` ou índice em `lower()` | A |
| `LIKE` | 49 | `index.js` 14, `buscaSemCaixa.js` 6, `reportService.js` 5 | PG é sensível à caixa: `ILIKE` (+ `unaccent`) | A |
| `GLOB` | 11 | `buscaSemCaixa.js` 5, `pedidoCompraService.js` 3, `materialService.js` 3 | `~` / `ILIKE` com `unaccent` | M |
| `LOWER(` em busca | 41 | 19 arquivos | igual; mas `LOWER` do PG muda letra acentuada (o do SQLite não) | A (para melhor) |
| `lastID` | 226 | `index.js` 45, `stockService.js` 22, `chatService.js` 13 | `RETURNING id` | M |
| `.changes` | 204 | `index.js` 40, `routes/almoxarifado.js` 27, `toolService.js` 16 | `rowCount` | M |
| checagem de `changes` (vencedor do UPDATE condicional) | 161 | | `rowCount` — mesma semântica | B |
| `last_insert_rowid()` / `changes()` em SQL | 2 / 4 | `termoFerramentaService.js` | `RETURNING` / CTE | M |
| `PRAGMA` em string | 38 | `index.js` 14, `sqliteConcurrency.js` 7, almox/`schema.js` 6 | `information_schema`, `pg_catalog` | M |
| `sqlite_master` | 31 | `receiptService.js` 6, almox/`schema.js` 5, `index.js` 5 | `information_schema.tables` | M |
| `ALTER TABLE … ADD COLUMN` | 263 | almox/`schema.js` 148, `index.js` 67, frotas/`schema.js` 32 | `ADD COLUMN IF NOT EXISTS` | M (padrão de migração, ver abaixo) |
| erro `duplicate column` engolido | 37 | `index.js` 31 | some com `IF NOT EXISTS` | M |
| `CREATE TABLE IF NOT EXISTS` | 217 | `index.js` 95, almox/`schema.js` 80 | igual | B |
| `INTEGER PRIMARY KEY` / `AUTOINCREMENT` | 205 / 202 | `index.js`, almox/`schema.js` | `GENERATED BY DEFAULT AS IDENTITY` + `setval` após a carga | M |
| flag `INTEGER DEFAULT 0/1` | 179 | `index.js` 70, almox/`schema.js` 60 | manter `smallint` na 1ª fase (o JS compara `=== 1`) | B se mantido |
| tipo `DATETIME` (é texto no SQLite) | 313 | `index.js` 159, almox/`schema.js` 103 | manter `text` na 1ª fase; `timestamptz` depois | A se convertido |
| `toISOString()` gravado | 47 | `producaoService.js` 8, `index.js` 7 | dois formatos de data no mesmo banco | A |
| tipo `REAL` | 234 | almox/`schema.js` 91, `index.js` 86 | `double precision` (ou `numeric`, que o `pg` devolve como string) | A |
| `rowid` | 1 | almox/`schema.js` | coluna `id` | B |
| `RETURNING` | 66 | `stockService.js` 30, `seriesService.js` 11 | igual | B |
| `json_extract`/`json_*(` | 11 | `index.js` 5, `retidoDoLote.js` 4 | `->>`, `jsonb_*` | M |
| `printf(` | 1 | `reportService.js` | `format`/`lpad` | B |
| `substr(` | 40 | `frotasService.js` 11, `financeiro/painel.js` 7 | existe; falha se a coluna virar `timestamptz` | A |
| `instr(` | 3 | `receiptService.js` | `strpos` | B |
| `CAST(` (4 `AS REAL/NUMERIC`) | 23 | `index.js` 8, `alertRegistry.js` 4 | PG recusa texto inválido (SQLite vira 0) | M |
| `typeof(` | 4 | compras, almox | `pg_typeof` / desnecessário com tipos | M |
| `MAX/MIN` com 2 argumentos (*aprox.*) | 26 | `stockService.js` 9, `retidoDoLote.js` 6 | `GREATEST`/`LEAST` | M |
| `COUNT(` / `SUM(` | 264 / 275 | | PG devolve `bigint`/`numeric`; o `pg` entrega **string** | A |
| `GROUP BY` | 104 | `index.js` 34 | PG recusa coluna "solta" fora do agregado | M |
| códigos `SQLITE_BUSY`/`locked` / `SQLITE_CONSTRAINT`/`UNIQUE constraint failed` | 37 / 18 | | `40001`/`40P01`, `23505` | M |
| `CREATE TRIGGER` (`RAISE(ABORT`) | 3 (2) | almox/`schema.js` | função PL/pgSQL + trigger | M |
| `||` concatenação | não contado | | funciona igual no PG (NULL propaga nos dois) | B |

**Zeros reais** (controle = 1, total = 0): `iif(`, `LIMIT -1`, `ILIKE`, `like ?` minúsculo, tipo `BOOLEAN`, string em
aspas duplas (`= "X"`). Alias camelCase (`AS totalItens`, que o PG baixaria para minúsculas): **1** (`returnService.js`).

**Padrão de migração de schema:** não há migrações versionadas. Cada boot roda `CREATE TABLE IF NOT EXISTS` e, no
callback, `ALTER TABLE ADD COLUMN` engolindo `duplicate column`, às vezes decidindo por `PRAGMA table_info`. No PG isso
precisa virar uma sequência ordenada de migrações (arquivo por versão + tabela de controle), gerada a partir do schema
real de produção, não do código.

## 3. Concorrência: o que muda com transação de verdade

Hoje a atomicidade vem de quatro peças, todas válidas **porque há um processo e um escritor**:

1. **Fila global de escrita** (`writeChain`, `sqliteConcurrency.js`): nenhuma escrita do processo corre ao lado de
   outra. Com pool no PG, escritas passam a rodar em paralelo.
2. **Travas em memória** (premissa C132, PM2 `instances: 1`): `travaPorMaterial.js` (`naTravaDoMaterial` 23 chamadas,
   `comLockDosMateriais` 7, `comLockDoMaterial` 6, `comTravaDaRequisicao` 8) e `travaPorRequisicao.js`
   (`serializarNaRequisicao` 12). Os próprios cabeçalhos já dizem o destino: `SELECT … FOR UPDATE` em ordem crescente ou
   `pg_advisory_xact_lock(material_id)` dentro da transação.
3. **Gravação condicional**: `UPDATE … WHERE … AND status = ?` conferindo `changes` (161 checagens) e `RETURNING` (66).
   No PG (READ COMMITTED) continua correto: o `UPDATE` reavalia o `WHERE` depois de esperar o lock da linha.
4. **Guardas `INSERT … SELECT … WHERE NOT EXISTS`**: 59 `NOT EXISTS` fora de DDL (16 em `INSERT … WHERE (NOT) EXISTS`).
   **Aqui está o maior risco:** no SQLite valem porque só há um escritor; no PG duas transações enxergam "não existe" ao
   mesmo tempo e ambas inserem. Cada uma precisa de índice único + `ON CONFLICT`, ou de trava (advisory/`FOR UPDATE`).

Transações explícitas hoje: `execEmTransacao` (13 usos em 6 arquivos), `BEGIN IMMEDIATE` por `dbRun` em
`quantidadeLegado.js` e `chat/schema.js`, 19 `ROLLBACK`, 1 `SAVEPOINT`. No PG, `BEGIN` num pool é bug (cada comando pode
ir para outra conexão): a transação tem de carregar **um** cliente, e o contexto `AsyncLocalStorage` que a
`travaPorMaterial` já usa é o lugar natural para levá-lo aos `dbRun` de dentro da seção.

Decisão recomendada (reversível): **na troca, manter as travas em memória e `instances: 1`**, e apenas abrir a
transação dentro das seções que já existem. Advisory locks entram numa fase própria, só se houver mais de um processo.
As compensações manuais (estornos e desfazer no meio do motor) ficam **até** a transação cobrir a seção inteira e um
teste de corrida provar; retirá-las junto com a troca mistura dois riscos.

Também em memória e de processo único (não bloqueiam a troca, só o multi-processo): caches (`leituraDeUsuarios`,
`comercialResponsaveisCache`, `cambio`), limite de login, fila de PDF, 4 `setInterval`, socket.io.

## 4. Testes

- 825 arquivos `tests/api/*.api.test.js`, rodados em sequência por `tests/api/run-all.js` (`spawnSync`, um processo por arquivo).
- 670 usam `tests/helpers/testApp.js`: `new sqlite3.Database(':memory:')`, `initSchema` do almoxarifado e **cópias à mão**
  das tabelas do núcleo (`clientes`, `fornecedores`…) que em produção nascem no `index.js`.
- 17 usam `tests/helpers/indexReal.js`: sobe o `index.js` real com `CRM_DATA_DIR` num `mkdtemp` e abre o arquivo `.sqlite` por fora.
- 110 arquivos abrem o `sqlite3` direto; ≈ 9.213 chamadas ao banco em `tests/` (21 arquivos com `sqlite_master`, 45 com
  `PRAGMA`, 39 com `datetime('now')`). Mais 74 testes avulsos em `tests/*.test.js`, entre eles `sqliteConcurrency.test.js`.

Setup PG necessário: um servidor PG local (contêiner ou binário embutido) acessível por `DATABASE_URL`; um banco
**modelo** migrado uma vez por rodada e, por arquivo de teste, `CREATE DATABASE t_x TEMPLATE crm_modelo` / `DROP` (o
`:memory:` some; o template mantém o custo baixo); o `testApp` passa a usar as migrações reais em vez das cópias de tabela;
os testes de corrida com gancho passam a exercitar o PG de verdade. Custo de RAM: um processo PG a mais (centenas de MB).

## 5. Backup, restauração e Docker

- `GET /api/backup` (`index.js:3763`) zipa a pasta de dados com `archiver` 8 (`ZipArchive`), filtrada por
  `services/backupPackage.js`, mais a cópia mais recente `database-*.sqlite` com `-wal`/`-shm`.
- `services/dbRecovery.js` no boot: `PRAGMA integrity_check`, `wal_checkpoint(TRUNCATE)`, cópia de arquivo antes das
  migrações, poda de cópias antigas.
- `Dockerfile` (Coolify, `node:22-alpine`): `VOLUME ["/app/server/data", "/app/server/uploads"]`; o `sqlite3` 6 vem com
  binário pronto. PM2 `instances: 1`.

No PG: o banco sai do volume e vira serviço próprio (contêiner ou gerenciado), configurado por `DATABASE_URL`. O backup do
banco passa a ser `pg_dump -Fc` (precisa do `postgresql-client` na imagem, da mesma versão maior do servidor) e
`pg_restore`; o zip continua para `uploads/` e pode levar o dump. A cópia "antes das migrações" vira um `pg_dump` antes de
aplicar migração. `integrity_check`/`checkpoint` não têm equivalente direto (o PG cuida disso). O teste
`dbRecoveryBackup.api.test.js` e a poda precisam ser refeitos.

**Carga dos dados:** o SQLite aceita texto em coluna `REAL`/`INTEGER` e pode ter linhas órfãs de quando a FK estava
desligada; o PG recusa as duas. Antes da carga: varredura por coluna com `typeof()` e `PRAGMA foreign_key_check` no banco
de produção; depois, `setval` de cada sequência.

## 6. Ordem proposta

Tamanho: **S** até ~10 h, **M** 10–40 h, **L** acima de 40 h. Ordem de grandeza, não estimativa — a estimativa formal sai
pela skill `estimativa-de-tarefas`.

| Fase | O quê | Quebra o SQLite? | Tam. | Risco principal |
|---|---|---|---|---|
| 0 | **Camada de consulta**: um módulo `db` com `query/run/get/all` que devolve `{ rows, lastID, changes }`, usado por todos os `dbRun` e pelo `db` injetado; o SQLite continua embaixo. Trocas portáveis já hoje: `IFNULL`→`COALESCE`, `GROUP_CONCAT`→`string_agg`, `INSERT OR IGNORE/REPLACE`→`ON CONFLICT`, `lastID`→`RETURNING id`. | Não | M | mexer em ~3.000 chamadas: fazer por módulo, com a suíte verde a cada um |
| 1 | **Diagnóstico dos dados** de produção (tipos, órfãos, formatos de data) e **migrações versionadas** geradas do schema real (199 tabelas, mantendo `text` para datas e `smallint` para flags). | Não | M | schema do código diverge do de produção |
| 2 | **Adaptador PG** atrás da mesma camada (`?`→`$n`, `rowCount`, conversão de `bigint`/`numeric` para número, códigos de erro) e reescrita do dialeto: datas (≈ 380 pontos), `LIKE`/`NOCASE`/`GLOB`, `PRAGMA`/`sqlite_master`, `MAX/MIN`, `GROUP BY`, triggers. | Não, se as reescritas forem portáveis ou por dialeto | L | mudança silenciosa de resultado (datas, caixa, número como string) |
| 3 | **Transações e concorrência**: cliente por transação via `AsyncLocalStorage`, `execEmTransacao` e `BEGIN` soltos, guardas `NOT EXISTS` → índice único/trava, fim da fila global de escrita. Travas em memória ficam. | Sim (só no PG) | L | corrida nova que o SQLite escondia |
| 4 | **Testes no PG**: harness com banco modelo, `testApp` sobre as migrações, ~110 arquivos com SQL direto, testes de corrida. | — | L | teste que passa por não exercitar o PG |
| 5 | **Carga, backup, Docker e virada**: script de cópia, `setval`, `pg_dump` no backup e na imagem, ensaio com cópia de produção, SQLite guardado só leitura para voltar. | — | M | perda de dado na virada; volta sem plano |
| 6 (opcional) | Datas para `timestamptz`, flags para `boolean`, advisory locks e mais de um processo, retirada das compensações. | — | M–L | mudança de formato no JSON que o front lê |

Fases 0 e 1 podem começar já, sem risco para o SQLite. Alternativa descartada por ora: criar no PG funções de
compatibilidade (`datetime`, `julianday`, `ifnull`, `instr`, `group_concat`) para não reescrever o SQL — acelera a fase 2,
mas deixa o dialeto do SQLite vivo dentro do PG e reproduz mal os modificadores de data; serve só como ponte pontual.
