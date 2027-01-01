# Etapa 393 — O relatório Saldo por prateleira e os documentos velhos (2027-01-01)

Itens 5 e 14 da estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_resto-da-semana.md` (Almoxarifado; Frota, Fábrica e Almoxarifado nos
documentos). Executados numa árvore só, em sequência (máquina com pouca memória: sem servidor de desenvolvimento, sem agentes, sem worktree).

**Status:** ✅ as duas tarefas feitas e commitadas; documentação fechada. Nenhum clique na tela (**F (393)**).

## Fase 0 — medido antes de prometer

**A pergunta da Etapa 49** (spec 21: *"um relatório de onde está fisicamente precisaria de saldo por endereço confiável, e a Fase 0 da Etapa 49 não
mediu se `estoque_saldo_almoxarifado.localizacao_id` é mantido em toda movimentação"*). Medido agora, de três jeitos:

1. **O desenho.** `syncMaterialTotals` (stockService) grava `quantidade_atual = Σ linhas de estoque_saldo_almoxarifado` depois de todo gesto do motor
   que mexe no físico, desde que o material tenha ao menos uma linha ("a soma das linhas é a verdade"). O único escritor cru de `quantidade_atual` que
   o comentário da função citava (a conclusão da contagem com `aplicar_ajustes`, em `routes/almoxarifado.js`) **não existe mais**: `grep "SET
   quantidade_atual"` só acha o motor. Fica o legado: o material com físico gravado antes de o motor escrever linhas (zero linhas, ou linha velha).
2. **Pela rota (o teste da etapa, RN-393.03).** Entrada com prateleira, sem destino (para a padrão e, sem padrão, para a linha sem prateleira), com
   lote; saída com e sem origem e com lote; transferência e o estorno dela; ajuste com e sem prateleira; estorno da saída; separação de duas
   prateleiras e a entrega — **depois de cada gesto**, em todo material: soma das prateleiras = físico, nenhuma "Diferença do físico" e as linhas do
   relatório = as de `GET /estoque/:id/saldos`. Tudo bateu.
3. **No banco de desenvolvimento** (`server/data/database.sqlite`, só leitura): 31 materiais ativos; **30 batem**, 1 não (físico 4, linhas 1) — os
   movimentos dele são de 23/06 a 21/07/2026, de antes de o motor gravar linhas. Nenhuma linha negativa; 4 materiais com saldo sem prateleira.

**Conclusão:** o total por material é confiável (a soma fecha pelo desenho); o que o relatório precisa mostrar, e mostra, é (a) o saldo **sem
prateleira** e (b) a **diferença** do legado. Achado ao sondar (commit `bc0622d2`): em material com lote e sem padrão, o **ajuste do saldo total**
não baixa de lote nenhum e deixa a linha sem prateleira **negativa** (A/L1 6 e *Sem prateleira* −3, físico 3) — o total fecha, mas a prateleira tem
menos do que a linha dela. Mostrado (a linha negativa aparece), explicado na nota e declarado (**C (393)**).

**A régua da separação e da entrega:** o "Sai de" das duas telas (`RequisicoesList.js`) lê `GET /estoque/:materialId/saldos`, que chama
`stockService.consultarSaldosPorLocalizacao`. O relatório lê **essa função** (ganhou `{ todos: true }`), não uma consulta própria.

## Regras de negócio (teste `server/tests/api/relatorioSaldoPorPrateleira.api.test.js`)

- **RN-393.01** Chave `saldo-por-prateleira`: uma linha por material ativo × prateleira × lote, das linhas de `consultarSaldosPorLocalizacao`, com
  |saldo| > 0 (a negativa aparece). Colunas *Código, Material, Cliente, Prateleira, Lote, Quantidade, Físico total do material*. Ordem: material
  (nome), prateleira pelo código com número como número (A-2 antes de A-10), a sem prateleira por último, lote (sem lote primeiro).
- **RN-393.02** A linha sem endereço sai com *Prateleira* = **"Sem prateleira"**. **RN-393.02b** (declarado): a *Sem prateleira* negativa do ajuste
  do total em material com lote.
- **RN-393.03** A conferência: `físico − Σ linhas` (`lotService.residualSemLote`, a conta do Saldo por lote); diferente de 0 sai numa linha
  **"Diferença do físico"** (pode ser negativa). As linhas de cada material somam o físico. Material sem linha e sem físico não aparece.
- **RN-393.04** Material inativo fora; material de cliente entra, com o nome do cliente (como o Saldo por lote e os Saldos comprometidos).
- **RN-393.05** Gate `acao: null`, categoria *Estoque*, exportável, sem parâmetros (como o Saldo por lote).
- **RN-393.06** Planilha com o cabeçalho pelas colunas do registro e as mesmas linhas da tela.

## Contrato

- `GET /api/almoxarifado/relatorios/saldo-por-prateleira` e `/export`: array `{ material_codigo, material_nome, cliente, prateleira, lote, quantidade,
  fisico_material }`; sem parâmetros; só o portão do módulo.
- `stockService.consultarSaldosPorLocalizacao(db, materialId, { todos = false } = {})`: com `todos`, as linhas de todos os materiais, sem `WHERE`;
  sem a opção, igual a antes (`GET /estoque/:id/saldos` e o extrato).
- Mensagens literais novas (não são recusa): *"Sem prateleira"*, *"Diferença do físico"* e a nota do registro.

## Tasks (todas `tronco`, em sequência)

- [x] **T1 — a medida e o relatório** (`consultarSaldosPorLocalizacao { todos }`, `relatorioSaldoPorPrateleira`, registro, dispatcher) — `595c7865`.
  Teste novo (6); `relatoriosRegistro` 29 → 30 chaves (cinco contagens e `prateleira` em `COLUNAS_MONTADAS_EM_JS`).
- [x] **T1b — a *Sem prateleira* negativa** (nota + RN-393.02b) — `bc0622d2`.
- [x] **T2 — documentos velhos** (item 14), cada um conferido no código antes:
  - Frota (`specs/modulo-frotas/README.md` A8 e o "Próximo passo" 2): o km muito maior já pergunta (portal 380 `ae2986ee`; gestor 388 `80d6c7c9`,
    `3dd75c16`; `conferirMuitoMaiorQueAtual`) — `e9a338e9`.
  - Fábrica 01 (três itens do checklist: valor por hora ignorado `252417d7`, reabrir 388, B1841 respondida) e Fábrica 03 (o clique, `0822dd62`),
    mais o mapa — `2fa36e78`.
  - Mapa do almoxarifado 02, 06 e 16 (vazias, código gerado, sugestão, leitura; urgência e material de cliente na regra, fila da lane simples;
    lembrete por e-mail) — `6b5aef06`.
- [x] **T3 — documentação** — o commit de fechamento.

**Integração que cruza rotas:** o cenário RN-393.03 passa pelas rotas do motor (`/movimentacoes/v2`, `/movimentacoes/:id/cancelar`), da requisição
(`/separacao`, `/entregar`), do relatório e de `GET /estoque/:id/saldos`, com o portão do módulo e o `requirePermission` reais.

## Divergências do previsto

- **A régua já existia como função**: o plano da 392 mandava ler `estoque_saldo_almoxarifado` direto; o relatório lê `consultarSaldosPorLocalizacao`
  (a da tela), com a opção nova, para não ter duas leituras que possam divergir. Descartado chamá-la material a material (N+1).
- **Colunas a mais que as quatro pedidas** (*Código*, *Cliente*, *Físico total do material*): o molde do Saldo por lote, para a conferência se ler
  na própria planilha (**B1944**).
- **Dois rótulos, não um**: *Sem prateleira* (a linha existe, sem endereço) e *Diferença do físico* (o que as linhas não explicam) — juntar os dois
  esconderia o legado atrás de um saldo que o sistema conhece (**B1944**).
- **A *Sem prateleira* negativa** não estava prevista; achada por sonda depois do primeiro commit (`bc0622d2`).
- Fase 2 (revisor fresco) não feita — máquina com pouca memória, sem agentes. No lugar: a medida pela rota, a paridade com `GET /estoque/:id/saldos`
  e seis sabotagens.

## Verificação (rodada nesta execução, um arquivo por vez)

Servidor: `relatorioSaldoPorPrateleira` 7 (novo), `relatoriosRegistro` 20, `relatoriosJornada` 6, `integracaoRelatoriosSaldos` 6, `relatoriosSaldos` 17,
`relatorioSaldoPorLoteSituacao` 16, `relatorioRemessasAtrasadas` 4, `relatorioRequisicoesAtrasadas` 5, `lotesResumo` 13, `almoxarifadoNasConsultas` 9,
`extratoQualLoteImpedido` 15, `loteMigracaoSaldo` 8, `outraPrateleiraGuarda` 18, `areasEspeciaisIntegracao` 9 — todos sem falha. Tela: não mudou
(`RelatoriosAlmoxarifado` monta a chave pela lista). **A suíte inteira, o Jest e o build não foram rodados nesta execução** (ficam com quem integra).

Sabotagens (perl com âncora contada, cópia no scratchpad, md5 antes/depois/restaurado): sem a linha da diferença (cai o CONTROLE e a planilha); sem a
linha sem prateleira (cai a MEDIDA em *"entrada sem destino e sem padrao: E393-MN soma das prateleiras 0 x fisico 4"*, a ordem e o CONTROLE); o motor
gravando o físico fora da soma das linhas (`syncMaterialTotals` com `+ 1`: cai a MEDIDA em *"ajuste com prateleira: E393-M com Diferenca do
fisico"*); o gate `inventario` (cai a RN-393.05); a ordem sem número (cai a RN-393.01); esconder as linhas negativas (cai só a RN-393.02b). As seis
vermelhas no cenário certo. A rodada TDD: as seis primeiras vermelhas por 404 antes do código.

## Retro

Rodadas até verde: 2 (o estorno da transferência depois do ajuste era recusado pelo próprio motor — *"o destino não tem mais o saldo transferido"* —;
reordenado no teste). Achados de revisão: nenhuma revisão fresca; a sonda achou a *Sem prateleira* negativa. Galhos em paralelo: nenhum. Defeito da
etapa anterior que escapou: nenhum conhecido. Defeito que escapou desta: a preencher na próxima etapa.

## Próxima tarefa detalhada

**Itens 6 e 7 da estimativa (Etapa 394, plano `docs/superpowers/plans/2027-01-01-almoxarifado-etapa394-...md`; prefixos `Segunda rodada:` e
`Planejada sem lote:`).** Feature 05 (separação) continua 🟡; o plano mais novo da frente é
`docs/superpowers/plans/2027-01-01-almoxarifado-etapa391-ultimos-numeros.md` (a lista dele: D (390) 1, D (391) 1 e 2, depois 287/288/365/366/368/369).

1. **D (287) 1 — a Fila na segunda rodada.** A Fila de separação (`GET /api/almoxarifado/fila-separacao`, `saldo_entregavel_na_ordem`)
   ainda usa a conta da Etapa 283; a janela de entrega (`GET /requisicoes/:id`) é conferida pela prévia da própria entrega (`entregarSemTrava` em
   modo `simular`, `requisitionService` ~linha 3783, Etapa 287). Numa **segunda rodada** (parte já entregue, resto separado de novo) os dois números
   podem diferir. **Medir antes**: montar a segunda rodada pela rota (separar → entregar parte → separar de novo, com prateleira bloqueada e sem) e
   comparar Fila × detalhe × o que `PUT /entregar` aceita; só mexer se divergir. Contrato: as duas rotas, **sem campo novo**; a recusa da entrega não
   muda. Atenção ao custo da Fila (D (371) 3): a prévia por item é cara — rodar só no recorte que diverge.
2. **D (369) — a planejada escolhida no "Sai de" e a prateleira inativa.** (3) a janela conta a planejada escolhida como a parte da separação (a conta
   menor); quando a entrega a trata como escolhida inteira, a série de baixo pode não vir apagada (a recusa vem no Confirmar, antes de baixar); (5) a
   prateleira da separação **inativa** não tem teste (a regra é a da bloqueada). Molde: `server/tests/api/entregaNumeroDaJanela369.api.test.js`.
   Contrato: `GET /requisicoes/:id` e `PUT /entregar`, sem campo novo.
3. Pontos de atenção: as duas travas (por requisição → por material, nunca o inverso); a prévia não grava nem pega trava; teste de corrida só com o
   gesto disparado do contexto do teste. Rodar só os arquivos da separação tocados e os vizinhos (`entregaUltimosNumeros391`, `entregaNumeroDaJanela369`,
   `separarDeDuasPrateleiras`, a família `entrega*`), um por vez.
4. Depois: itens 8 a 13 e 15 da mesma estimativa (D (371) 2 fração, D (366) 1-5, D (390) 1, D (370) 2 + D (368), D (371) 3, D (288) 1, o clique).
