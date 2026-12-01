# Estimativa 01/12/2026 — o nome dos tipos no Extrato e no Historico de movimentacoes (D (296) 1) e a virgula nas telas Movimentacoes e Extrato (D (296) 2)

Etapa 297 do almoxarifado. Escolhida pela proxima tarefa detalhada do plano da 296.
Feature `specs/modulo-almoxarifado/21-relatorios-dashboards` (o relatorio) e as telas Movimentacoes e Extrato.

Medido antes (Fase 0, sobre `e65dbe77`):
- **D (296) 1:** o Extrato (`client/src/components/almoxarifado/ExtratoMaterialModal.js`) tem `TIPO_BADGE_EXCECOES` + `tipoBadgeCls` (:19-33, cor
  por prefixo; TRANSFERENCIA na cor do ajuste, DEVOLUCAO na de entrada) e escreve `{m.tipo}` (:301). O relatorio (`reportRegistry.js:178`,
  `{ chave: 'tipo', rotulo: 'Tipo' }`) projeta o codigo; a tela e a planilha projetam pelas mesmas `colunas`. A lista unica de nomes
  (`client/src/components/almoxarifado/tiposDeMovimento.js`, Etapa 296) e ESM do cliente: o servidor nao a importa.
- **D (296) 2:** `MovimentacoesAlmoxarifado.js:874,885,886` e `ExtratoMaterialModal.js:308,318` escrevem quantidade e saldos crus (`${m.saldo_anterior}`);
  `numeroPtBr` (`quantidadeDoMovimento.js`, Etapa 296) ja existe.
- **D (296) 4 (medido, sem codigo):** nao ha tela de celular propria para movimentacoes (o modulo e responsivo: as mesmas telas); os relatorios
  *Consumo por OS* e *Custo por projeto* nao tem coluna Tipo, contam so tipos de saida (sem o AJUSTE que grava o total) e a tela de relatorios ja
  formata numero com virgula (`formatCelula`).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O nome dos tipos no Extrato e no relatorio (tela e planilha) | 45min | Etapa 296 mediu 0,7 h para duas fatias de tela e relatorio | 45min | Etapa 297, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa297-nome-dos-tipos-e-virgula-no-extrato.md` | horas.js, grupo "Etapa 297" | 0,7 h (pacote, rateado 1:1) | 30min | `d83f3884`, `7249adca`, `8ccd831a` |
| 2 | A fracao com virgula nas telas Movimentacoes e Extrato | 45min | idem (fatia de tela) | 45min | idem | idem | (no pacote) | 30min | `2e8af858`, `7249adca`, `8ccd831a` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 297=Etapa 297|nome dos tipos|nome-dos-tipos"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (grupo "Etapa 297", depois do commit de fechamento `8ccd831a`), rateada 1:1 e arredondada para cima: 30min por
item, 1h no total. Estimado 1h30 (o minimo de 45min por item pedido para o pacote), realizado 1h: duas fatias de tela e relatorio que reaproveitaram a
lista e a regua da 296; a espera das suites (~1h do test:api sozinho) nao entra no horas.js. O item 1 cresceu dentro do tempo: o filtro do relatorio
aceitando o nome (revisao do plano). Conclusao para o WhatsApp: `conclusao_2026-12-01_nome-dos-tipos-e-virgula-no-extrato.txt`.
