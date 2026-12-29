/**
 * Inspecao de recebimento: decide aprovar/reprovar/parcial e o bloqueio/desbloqueio avulso
 * de material (Etapa 5).
 *
 * `receiptService.js` ja responde por 511 linhas de workflow fiscal de 4 etapas com 11 status.
 * Recebimento e inspecao mudam por razoes diferentes — mesma separacao que `reservationService.js`
 * recebeu na Etapa 4. Tudo aqui passa pelo motor (`stockService.registrarMovimentacao`): nenhuma
 * funcao deste arquivo escreve em `materiais_almoxarifado` por conta propria.
 *
 * Substitui `receiptService.inspecionarItem` (removida), que fazia UPDATE SQL direto somando a
 * MESMA quantidade em `quantidade_bloqueada` E `quantidade_em_inspecao` — bloquear 10 tirava 20
 * do disponivel, sem passar pelo motor, sem movimentacao, sem existir no livro.
 */
const { dbGet, dbRun, dbAll } = require('./db');
const { registrarMovimentacao } = require('./stockService');
// Etapa 17, Task 2 (gancho C4.1). Chamado pelo OBJETO do modulo, NAO desestruturado — de
// proposito, contra o estilo local: o teste de RN-02 monkeypatcha
// `notificationQueueService.dispararAlertaRegistrado` em tempo de execucao para provar que o
// aviso nao derruba o ato, e uma desestruturacao no require capturaria a funcao original antes
// do patch (mesmo precedente de `purchaseService` em receiptService.js:11). Sem ciclo: o require
// de `stockService` acima ja carrega `notificationQueueService` por inteiro.
const notificationQueueService = require('./notificationQueueService');
const alertRegistry = require('./alertRegistry');
// Etapa 27, Task 3. `toleranciaInspecao` e funcao pura (sem db, sem ciclo). `calibracaoVigente`
// vem de `toolService` por require direto — verificado que nao ha ciclo: toolService so carrega
// db/audit/toolStateMachine, e nenhum deles chega aqui. Reusar a consulta em vez de copiar o
// `date(data_validade) >= <hoje de Brasilia>` (Etapa 163; era `date('now')`) foi decisao explicita da Etapa 9b ("nao duplicar esta
// consulta em outro lugar", toolService.js:55): duas definicoes de "calibracao vigente" e como
// ter duas reguas para o mesmo fato.
const { avaliarMedida, paraNumeroFinito } = require('./toleranciaInspecao');
// Etapa 96 (C176): a regra unica de quantidade (namespace — Fase 2, I3).
const Q = require('./quantidade');
const { numeroPtBr } = require('./quantidadeDoMovimento'); // Etapa 301 (RN-301.04..07, B1705): a virgula no texto das recusas
const { calibracaoVigente } = require('./toolService');
const { STATUS_QUE_NAO_MEDE } = require('./toolStateMachine');
// Etapa 43 (T3, RN-07): a regua de "isto e divergencia de verdade" tem dono unico desde a Etapa
// 10b. `EPSILON_DIVERGENCIA` para a derivacao em JS e `divergenciaRealSql` para a mesma derivacao
// dentro do SQL da fila — um `!= 0` aqui documentaria como divergente quem contou CERTO (7e-16 de
// ruido de IEEE-754 em material fracionado).
const { EPSILON_DIVERGENCIA, divergenciaRealSql } = require('./divergencia');
// Etapa 43 (T3, D4/D9): a NC da inspecao reprovada. Require de TOPO porque foi MEDIDO que nao ha
// ciclo (`nonConformityService` so requer db/divergencia/numeroDoc/audit). Pelo OBJETO do modulo,
// NAO desestruturado, pelo mesmo motivo do `notificationQueueService` acima: o teste de
// nao-fatalidade monkeypatcha `abrirNaoConformidadeDeInspecao` em tempo de execucao.
const nonConformityService = require('./nonConformityService');
// Etapa 91 (T2, D1/B419): a trava por material (modulo sem nenhum `require` — sem ciclo). Pelo OBJETO
// do modulo: os testes espiam `trava.comLockDoMaterial`.
const trava = require('./travaPorMaterial');
const motivoMovimentacao = require('./motivoMovimentacao'); // Etapa 345: o motivo do cadastro no bloqueio avulso
// Etapa 134 (C36): a linha da decisao na Auditoria (pelo objeto, como as outras chamadas novas — ver routes/almoxarifado.js).
const audit = require('./audit');
const { condicaoDeBusca } = require('../buscaSemCaixa'); // Etapa 377
const { lerPeriodo, filtroDoPeriodoSql } = require('../periodo');
const diaLocal = require('../diaLocal');

const ENCAMINHAMENTOS = ['DEVOLVER', 'ANALISE_ENGENHARIA', 'SUBSTITUICAO'];

/**
 * Etapa 27 (RN-03 a RN-07, contrato C3): resolve o payload de medidas em linhas prontas para
 * gravar, JA AVALIADAS pela regua da tolerancia.
 *
 * Devolve `null` quando nao ha medidas — e `null` e diferente de `[]` de proposito: sem medidas a
 * `divergencia_dimensional` continua sendo a marcacao MANUAL do payload (RN-03), e um `[]`
 * tratado como "tem medidas" zeraria a flag legitima de quem inspecionou sem medir.
 * `Array.isArray(medidas) && medidas.length > 0` e a guarda exata: `[]` e TRUTHY, entao
 * `if (data.medidas)` estaria errado.
 *
 * ─── POR QUE ESTA FUNCAO NAO ESCREVE NADA, E RODA ANTES DO CLAIM ────────────────────────────
 *
 * Ela so LE e AVALIA. Todas as recusas novas (plano inexistente, plano de outro material,
 * ferramenta inexistente/inativa, ferramenta descalibrada, medida nao numerica) saem daqui, e
 * `decidirInspecao` a chama ANTES da Fase 1 (o claim da linha do item). No lugar "natural" —
 * junto da gravacao das medidas, depois do INSERT da inspecao — cada uma dessas recusas seria um
 * 400 emitido DEPOIS de o saldo ja ter se movido, contra o que o comentario da guarda de
 * fechamento promete ("o saldo nao pode mudar quando isto recusa"). Nada aqui precisa do
 * `inspecao_id`: a derivacao da flag e calculada em memoria neste ponto, e o `inspecao_id` so
 * entra na hora do INSERT.
 *
 * ─── POR QUE NAO CONFIAR EM "NaN REPROVA SOZINHO" ───────────────────────────────────────────
 *
 * `Number('12,4')` (virgula decimal de input pt-BR) e NaN. A intuicao diz que ele reprovaria a
 * caracteristica; a Task 1 MEDIU o contrario: na forma de guardas de rejeicao — a natural quando
 * se quer devolver motivo especifico — nenhuma guarda dispara e a medida sai CONFORME. O defeito
 * nao seria falsa reprovacao, seria falsa APROVACAO com `valor_medido` nulo e a divergencia
 * apagada. Por isso `NAO_NUMERICO` vira 400 explicito aqui, e nada e gravado (RN-07).
 */
async function resolverMedidas(db, materialId, medidas) {
  if (!Array.isArray(medidas) || medidas.length === 0) return null;

  const linhas = [];
  for (const m of medidas) {
    const bruto = m || {};
    const planoId = paraNumeroFinito(bruto.plano_id);
    // Validado por EXISTENCIA, nao por `ativo = 1` — mesma regua que a Task 2 aplicou ao material
    // pai. O alvo e o plano FANTASMA (a FK nao segura: o harness roda com foreign_keys = 0 e
    // producao com 1, entao `plano_id` inexistente passaria no teste e falharia em producao).
    // Exigir ativo travaria a inspecao em andamento porque alguem desativou a caracteristica no
    // meio; e os valores sao congelados de qualquer jeito (RN-05), entao a medida continua
    // significando exatamente o que significava no ato.
    const plano = planoId === null ? null : await dbGet(db,
      'SELECT * FROM planos_inspecao_almoxarifado WHERE id = ?', [planoId]);
    if (!plano) {
      throw Object.assign(
        new Error(`Característica de plano de inspeção não encontrada: ${bruto.plano_id}`),
        { status: 400 });
    }
    if (Number(plano.material_id) !== Number(materialId)) {
      throw Object.assign(
        new Error(`A característica "${plano.caracteristica}" não pertence ao plano de inspeção deste material`),
        { status: 400 });
    }

    // Ferramenta e OPCIONAL (a coluna `medidas...ferramenta_id` e nullable, fixada pela Task 2).
    // Quando vem, vale o padrao do vizinho: `WHERE id = ? AND ativo = 1` e 404 se nao casar —
    // sem isso, `f.exige_calibracao` sobre `undefined` seria TypeError, ou seja 500 numa
    // situacao que e erro do pedido.
    let ferramenta = null;
    const ferramentaId = paraNumeroFinito(bruto.ferramenta_id);
    if (bruto.ferramenta_id !== undefined && bruto.ferramenta_id !== null && bruto.ferramenta_id !== '') {
      ferramenta = ferramentaId === null ? null : await dbGet(db,
        'SELECT * FROM ferramentas_almoxarifado WHERE id = ? AND ativo = 1', [ferramentaId]);
      if (!ferramenta) {
        throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
      }
      // Etapa 177 Fase 5 (B1146): instrumento BAIXADO (inservivel, descartado) nao mede — nem com calibracao vigente.
      // Etapa 286 (B1676, RN-286.01): PERDIDA, AVARIADA, EM_MANUTENCAO e BLOQUEADA tambem nao — a medida fica congelada como
      // prova (RN-05), e uma medida com instrumento avariado nao se desfaz. A situacao vem ANTES da calibracao (RN-286.04).
      const rotuloQueNaoMede = Object.prototype.hasOwnProperty.call(STATUS_QUE_NAO_MEDE, ferramenta.status)
        ? STATUS_QUE_NAO_MEDE[ferramenta.status] : null;
      if (rotuloQueNaoMede) {
        throw Object.assign(
          new Error(`Ferramenta ${rotuloQueNaoMede} não pode ser usada em medição (${ferramenta.nome})`),
          { status: 400 });
      }
      // RN-04: instrumento vencido NAO MEDE. Mensagem literal do vizinho (toolService.js:70),
      // que cobre "vencida" e "nunca calibrada" com a mesma frase de proposito: `calibracaoVigente`
      // devolve a linha vigente ou `undefined`, entao na recusa nao existe data para prometer.
      // Descartado apenas avisar: medida feita com paquimetro descalibrado nao e dado, e ruido
      // com aparencia de dado — e ficaria gravada como se fosse prova.
      if (ferramenta.exige_calibracao && !(await calibracaoVigente(db, ferramenta.id))) {
        throw Object.assign(
          new Error(`Ferramenta com calibração vencida ou sem calibração registrada (${ferramenta.nome})`),
          { status: 400 });
      }
    }

    const aval = avaliarMedida({
      nominal: plano.valor_nominal,
      desvioInf: plano.desvio_inferior,
      desvioSup: plano.desvio_superior,
      medido: bruto.valor_medido,
    });
    if (aval.motivo === 'NAO_NUMERICO') {
      throw Object.assign(
        new Error(`Valor medido inválido para "${plano.caracteristica}": informe um número (use ponto decimal)`),
        { status: 400 });
    }
    if (aval.motivo === 'FAIXA_INVALIDA') {
      // Plano com faixa invertida ou nominal nulo: o CRUD barra isso com 400, mas dado gravado
      // antes da validacao — ou escrita direta no banco — chega aqui. Recusar e melhor que gravar
      // "nao conforme" por causa de um cadastro quebrado, o que ligaria a divergencia sem medida.
      throw Object.assign(
        new Error(`Plano de inspeção inválido para "${plano.caracteristica}": verifique o valor nominal e os desvios`),
        { status: 400 });
    }

    linhas.push({
      plano_id: plano.id,
      // RN-05: os valores do plano sao COPIADOS, nunca referenciados. Editar o plano depois nao
      // pode reescrever inspecao antiga — mesma razao da RN-05 da Etapa 26 (renomear categoria
      // nao reclassifica o acervo). `ferramenta_nome` e congelado pelo mesmo motivo.
      caracteristica: plano.caracteristica,
      unidade: plano.unidade || null,
      valor_nominal: plano.valor_nominal,
      desvio_inferior: plano.desvio_inferior,
      desvio_superior: plano.desvio_superior,
      valor_medido: paraNumeroFinito(bruto.valor_medido),
      conforme: aval.conforme ? 1 : 0,
      ferramenta_id: ferramenta ? ferramenta.id : null,
      ferramenta_nome: ferramenta ? ferramenta.nome : null,
    });
  }
  return linhas;
}

/**
 * `retido` vem de `recebimentos_material_itens_almoxarifado.quantidade_em_inspecao` — o quanto
 * ESTE item especifico reteve (Task 3 grava isso em darEntradaEstoque), nao mais inferido de
 * quantidade_recebida/esperada. quantidade_em_inspecao do MATERIAL e um pool compartilhado entre
 * itens de recebimentos diferentes; a coluna por item e a fonte de verdade de quanto cada
 * decisao pode reivindicar, e o que a fila de pendentes filtra.
 *
 * A decisao reivindica o saldo em DUAS fases, sem transacao (padrao do modulo — atomicidade via
 * UPDATE condicional no proprio WHERE):
 *   Fase 1 — reivindica o retido do ITEM (recurso especifico desta decisao).
 *   Fase 2 — reivindica o saldo do MATERIAL via o tipo DECISAO_INSPECAO (baixa o retido inteiro
 *            de quantidade_em_inspecao e soma a parte reprovada em quantidade_bloqueada no MESMO
 *            UPDATE). Se falhar, compensa a Fase 1 (mesmo precedente do consumo de reserva em
 *            stockService.js:361-367 — um passo posterior que falha tem de devolver o que o
 *            passo anterior reivindicou).
 * As duas fases evitam a janela que existia com LIBERACAO_INSPECAO + REPROVACAO_INSPECAO como
 * chamadas independentes: uma decisao concorrente para o MESMO item nao pode mais "passar" só
 * porque o pool do material ainda tinha saldo de OUTRO item retido.
 */
async function decidirInspecao(db, user, itemId, data = {}) {
  const item = await dbGet(db,
    'SELECT * FROM recebimentos_material_itens_almoxarifado WHERE id = ?', [itemId]);
  if (!item) throw Object.assign(new Error('Item não encontrado'), { status: 404 });

  // Etapa 96 (C176, Fase 2 M4): o retido arredondado — e o numero que o claim do item, o livro (DECISAO_INSPECAO) e o
  // material passam a dizer. O claim do item compara com folga (o legado torto guarda 0.9999999999999999 e o retido e 1).
  const retido = Q.qtd(item.quantidade_em_inspecao || 0) || 0;
  // Item sem retido (nunca reteve, ou ja foi decidido antes): recusa ANTES de qualquer efeito —
  // sem isto, 0/0 passava a guarda de fechamento e gravava uma inspecao vazia sobre nada.
  if (retido <= 0) {
    throw Object.assign(new Error('Item não possui quantidade em inspeção retida'), { status: 400 });
  }

  const aprovada = Number(data.quantidade_aprovada || 0);
  const reprovada = Number(data.quantidade_reprovada || 0);

  // Quantidade nao numerica tem de recusar ANTES da guarda de fechamento (achado do review
  // final): `Number('dez')` e NaN, e TODA comparacao com NaN e false — inclusive
  // `Math.abs(NaN - retido) > 1e-6`. Ou seja, a guarda de fechamento abaixo NAO recusa NaN: ela
  // deixava passar, o retido inteiro ia para o disponivel e a inspecao era gravada com
  // quantidade_aprovada NULL. Negativo tambem entra aqui: `-10 + 110 === 100` fecharia a conta.
  if (!Number.isFinite(aprovada) || !Number.isFinite(reprovada) || aprovada < 0 || reprovada < 0) {
    throw Object.assign(
      new Error('As quantidades aprovada e reprovada têm de ser números, sem valor negativo') /* Etapa 382 (B1919): citava as colunas */,
      { status: 400 });
  }

  // Fechar a conta e obrigatorio: se aprovado + reprovado nao bater com o retido, sobra saldo
  // preso em quarentena que ninguem mais vai olhar — a reserva zumbi da Etapa 4 em outra roupa.
  // Validado ANTES de qualquer INSERT/movimentacao — o saldo nao pode mudar quando isto recusa.
  // Epsilon porque quantidade e REAL: em material fracionado (kg, m, L) `10.2 + 0.3 === 10.5` e
  // false em IEEE-754 (da 10.499999999999998) — igualdade estrita travaria aprovacao parcial
  // valida com um erro que pareceria aleatorio.
  if (Math.abs((aprovada + reprovada) - retido) > 1e-6) {
    throw Object.assign(
      new Error(`Aprovado + reprovado (${numeroPtBr(Q.qtd(aprovada + reprovada))}) tem de fechar com o retido (${numeroPtBr(retido)})`),
      { status: 400 });
  }
  if (data.encaminhamento && !ENCAMINHAMENTOS.includes(data.encaminhamento)) {
    throw Object.assign(new Error(`Encaminhamento inválido: ${data.encaminhamento}`), { status: 400 });
  }

  // Etapa 27 (RN-03, contrato C3) — AQUI, e nao la embaixo junto do INSERT das medidas. Este e o
  // ultimo ponto do fluxo em que uma recusa ainda nao custou saldo: resolver os planos, avaliar
  // pela regua e checar a calibracao roda ANTES do claim da Fase 1, pelo mesmo motivo que a guarda
  // de fechamento acima roda antes. Depois desta linha, recusar significa deixar o item com o
  // retido baixado e nenhuma inspecao gravada.
  const medidasResolvidas = await resolverMedidas(db, item.material_id, data.medidas);
  // A DERIVACAO VENCE A MARCACAO MANUAL quando ha medidas (RN-03): a flag deixa de ser opiniao de
  // quem inspecionou e passa a ser o que o numero diz. Descartado manter as duas fontes lado a
  // lado — a manual venceria por ser a que a tela mostra, e o modulo teria duas verdades para o
  // mesmo fato. Sem medidas, `medidasResolvidas` e null e tudo segue como antes desta etapa.
  const divergenciaDimensional = medidasResolvidas
    ? (medidasResolvidas.some((m) => !m.conforme) ? 1 : 0)
    : (data.divergencia_dimensional ? 1 : 0);

  // Etapa 43 (RN-07 / D3) — `divergencia_quantidade` passa a ser DERIVADA do item, e o payload e
  // IGNORADO. Ate aqui era `data.divergencia_quantidade ? 1 : 0`: uma coluna que a spec descrevia
  // como FATO e que era so um checkbox, ao lado de `conforme` e `divergencia_dimensional`, que ja
  // eram derivados — a mesma classe de defeito do `reserva_id` da feature 07. O item ja esta
  // carregado aqui, com as duas quantidades ao lado; nao havia razao para perguntar a opiniao de
  // quem inspecionou sobre um numero que o banco sabe.
  // `quantidade_recebida` nula e 0 e nao 1: ninguem conferiu ainda, e "nao conferido" nao e
  // "divergente" (mesma RN-03 do gancho do recebimento).
  // As outras tres flags (`certificado_ausente`, `dano_fisico`, `material_incorreto`) continuam
  // AUTO-DECLARADAS de proposito: ninguem as calcula, elas sao observacao de quem olhou a peca.
  const divergenciaQuantidade = item.quantidade_recebida == null
    ? 0
    : (Math.abs(Number(item.quantidade_recebida) - Number(item.quantidade_esperada)) > EPSILON_DIVERGENCIA ? 1 : 0);

  // Etapa 91 (T2, D1/B419, C131) — A SECAO CRITICA DA INSPECAO. Do claim do item ate a distribuicao
  // para quem esperava, sob a trava do material: uma aprovacao (que espera a mesma trava desde a T1)
  // nao cai mais entre o DECISAO_INSPECAO, que poe o aprovado no disponivel, e a distribuicao — antes
  // ela levava o material da fila (8/8 rodadas na Fase 0). Validacoes, medidas e flags ficam ANTES
  // (fora): nao tocam saldo. A secao e longa de proposito (D6/B424): INSERT, medidas, alerta e NC
  // continuam na ordem de hoje; so operacoes do MESMO material esperam.
  // O recalculo da 76 e o aviso da 75 rodam DEPOIS de soltar (D5/B423): `concluirPendencia` no
  // `finally` FORA da funcao passada a trava (Fase 2, achado 15) — dentro, o recalculo pediria a trava
  // que a propria secao segura (nao reentrante: deadlock).
  // Nunca chamar de dentro desta secao: `recalcularStatusSobTrava`, `recalcularRequisicoesDasReservas`,
  // `cancelarMovimentacao`, as variantes SEM `sobTrava` do `reservaChegadaService` ou outra porta. Um
  // monkeypatch que encaminhe `(db, user, ctx)` sem as `opcoes` cai na variante sem `sobTrava`, que pede
  // a trava de novo daqui de dentro (deadlock); a guarda L1 (`travado`) e defesa, nao prova.
  const reserva = { rcs: null, pendencia: null };
  try {
    return await trava.comLockDoMaterial(item.material_id, () => decidirInspecaoSobTrava(db, user, itemId, item, {
      retido, aprovada, reprovada, data, medidasResolvidas, divergenciaDimensional, divergenciaQuantidade,
    }, reserva));
  } finally {
    if (reserva.rcs && reserva.pendencia) await reserva.rcs.concluirPendencia(db, user, reserva.pendencia);
  }
}

/**
 * Etapa 91 (T2) — o corpo de `decidirInspecao` do claim do item ate a distribuicao, extraido sem mudar
 * uma linha de efeito: so roda sob a trava do material (quem chama e `decidirInspecao`). `reserva`
 * devolve a quem chama o modulo e a pendencia para o `concluirPendencia` depois de soltar.
 */
async function decidirInspecaoSobTrava(db, user, itemId, item, calc, reserva) {
  const {
    retido, aprovada, reprovada, data, medidasResolvidas, divergenciaDimensional, divergenciaQuantidade,
  } = calc;
  // Fase 1 — reivindica o retido do ITEM. E o guarda real contra decidir o mesmo item duas
  // vezes (inclusive concorrente): a segunda tentativa le quantidade_em_inspecao=0 e este UPDATE
  // nao casa, ANTES de tocar no saldo do material.
  const claimItem = await dbGet(db, `UPDATE recebimentos_material_itens_almoxarifado
    SET quantidade_em_inspecao = ${Q.qtdSql('quantidade_em_inspecao - ?')}
    WHERE id = ? AND COALESCE(quantidade_em_inspecao,0) >= ? ${Q.FOLGA_SQL}
    RETURNING id`, [retido, itemId, retido]);
  if (!claimItem) {
    throw Object.assign(new Error('Item já foi decidido por outra inspeção'), { status: 400 });
  }

  let justificativaMovimento = data.observacoes;
  if (!justificativaMovimento) {
    if (reprovada > 0 && aprovada > 0) justificativaMovimento = 'Inspeção parcial — aprovado e reprovado';
    else if (reprovada > 0) justificativaMovimento = `Inspeção reprovada${data.encaminhamento ? ` — ${data.encaminhamento}` : ''}`;
    else justificativaMovimento = 'Inspeção aprovada';
  }

  // Fase 2 — reivindica o saldo do MATERIAL. DECISAO_INSPECAO baixa o retido inteiro de
  // quantidade_em_inspecao e soma a parte reprovada em quantidade_bloqueada no MESMO UPDATE
  // (ver stockService.js) — aprovar e reprovar deixaram de ser duas chamadas independentes.
  try {
    await registrarMovimentacao(db, user, {
      material_id: item.material_id, tipo: 'DECISAO_INSPECAO', quantidade: retido,
      quantidade_reprovada: reprovada,
      motivo: reprovada > 0 ? (aprovada > 0 ? 'Inspeção parcial' : 'Inspeção reprovada') : 'Inspeção aprovada',
      justificativa: justificativaMovimento,
      recebimento_id: item.recebimento_id,
    });
  } catch (e) {
    // Sem transacao neste modulo: se o claim do material falhar depois do claim do item,
    // devolve o retido ao item para nao deixar saldo no limbo (nem preso, nem contabilizado
    // duas vezes numa proxima tentativa).
    await dbRun(db, `UPDATE recebimentos_material_itens_almoxarifado
      SET quantidade_em_inspecao = ${Q.qtdSql('quantidade_em_inspecao + ?')} WHERE id = ?`, [retido, itemId]);
    throw e;
  }

  // INSERT da decisao só DEPOIS que os dois claims (item + material) confirmaram — assim uma
  // tentativa que falha (item ja decidido, ou material rejeitando o claim) nao deixa historico
  // de uma decisao que nunca teve efeito no saldo.
  const ins = await dbRun(db, `INSERT INTO inspecoes_recebimento_almoxarifado
    (recebimento_item_id, conforme, divergencia_quantidade, divergencia_dimensional,
     certificado_ausente, dano_fisico, material_incorreto, acao, responsavel_id, responsavel_nome,
     observacoes, quantidade_aprovada, quantidade_reprovada, encaminhamento)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    itemId,
    reprovada === 0 ? 1 : 0,
    divergenciaQuantidade, divergenciaDimensional,
    data.certificado_ausente ? 1 : 0, data.dano_fisico ? 1 : 0, data.material_incorreto ? 1 : 0,
    data.acao || null, user.id, user.nome || user.email, data.observacoes || null,
    aprovada, reprovada, data.encaminhamento || null,
  ]);

  // As medidas entram num UNICO INSERT multi-linha, nunca em laco (contrato C3, achado A3).
  // Um laco deixa, se a segunda de tres falhar, a inspecao gravada com divergencia_dimensional = 1
  // e UMA medida so — a flag afirmando uma reprovacao cuja prova nao esta no banco. E o defeito
  // que a Etapa 23 consertou no PUT /configuracoes. `BEGIN` NAO e a saida: a mesma etapa mediu que
  // a conexao SQLite deste modulo e unica e o ROLLBACK engoliria escrita de outra requisicao em
  // voo. `VALUES (?,...),(?,...)` e atomico por statement, que e a garantia portavel aqui.
  // Tudo que podia recusar ja recusou la em cima, antes do claim — este INSERT so pode falhar por
  // erro de infraestrutura.
  if (medidasResolvidas) {
    const cols = ['inspecao_id', 'plano_id', 'caracteristica', 'unidade', 'valor_nominal',
      'desvio_inferior', 'desvio_superior', 'valor_medido', 'conforme', 'ferramenta_id',
      'ferramenta_nome'];
    const placeholder = `(${cols.map(() => '?').join(',')})`;
    const params = [];
    for (const m of medidasResolvidas) {
      params.push(ins.lastID, m.plano_id, m.caracteristica, m.unidade, m.valor_nominal,
        m.desvio_inferior, m.desvio_superior, m.valor_medido, m.conforme, m.ferramenta_id,
        m.ferramenta_nome);
    }
    await dbRun(db, `INSERT INTO medidas_inspecao_almoxarifado (${cols.join(',')})
      VALUES ${medidasResolvidas.map(() => placeholder).join(',')}`, params);
  }

  // Etapa 134 (C36, RN-05): a linha da DECISAO na Auditoria. A C36 dizia que decidir "nunca gerou linha" — estava errada: o motor grava
  // `movimentacao / DECISAO_INSPECAO` (o retido inteiro, sem aprovado x reprovado nem o numero da inspecao). Esta e a do documento,
  // com os numeros, em nome de quem decidiu. Nao fatal: os dois claims e o INSERT ja aconteceram (C252). Sob a trava, mas so um INSERT
  // a mais, antes do aviso/NC/distribuicao — a ordem deles nao muda.
  await audit.registrarAuditoriaDoAto(db, {
    entidade: 'inspecao', entidade_id: ins.lastID, acao: 'INSPECAO_DECIDIDA',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: {
      recebimento_id: item.recebimento_id, recebimento_item_id: Number(itemId), material_id: item.material_id,
      quantidade_aprovada: aprovada, quantidade_reprovada: reprovada, encaminhamento: data.encaminhamento || null,
      conforme: reprovada === 0 ? 1 : 0, medidas_registradas: medidasResolvidas ? medidasResolvidas.length : 0,
    },
    justificativa: data.observacoes || null,
  });

  // Etapa 17 (RN-02/RN-03, gancho C4.1): aviso pos-commit — os dois claims e o INSERT ja
  // aconteceram quando chegamos aqui, entao o try/catch abaixo so pode custar o e-mail, nunca a
  // decisao (molde de stockService.js:1374-1405). A linha vem do dual-mode do registro
  // (`listarReprovados({ inspecaoId })`), NUNCA montada dos dados locais: `material_codigo`,
  // numero do recebimento e `data_inspecao` nao existem carregados neste escopo, e refazer a
  // consulta aqui criaria uma segunda definicao de "inspecao reprovada".
  // RN-03: so ha aviso quando houve reprovacao de verdade. A guarda e REDUNDANTE de proposito
  // com o `WHERE i.quantidade_reprovada > 0` do `listarReprovados` — medido no controle positivo
  // da Task 2: derrubar so a guarda OU so o filtro deixa RN-03 verde; a assercao so cai com as
  // DUAS fora. Fica porque evita a consulta no caso comum (aprovacao total) e declara a intencao
  // no ponto de leitura; a regua de verdade continua sendo a query compartilhada.
  if (reprovada > 0) {
    try {
      const [linha] = await alertRegistry.listarReprovados(db, { inspecaoId: ins.lastID });
      if (linha) await notificationQueueService.dispararAlertaRegistrado(db, 'MATERIAL_REPROVADO', linha);
    } catch (e) {
      console.warn('[almoxarifado-alertas] Falha ao avisar material reprovado pos-inspecao:', e.message);
    }
  }

  // Etapa 43 (T3, D4/D9) — o DOCUMENTO da reprovacao, DEPOIS do INSERT e DEPOIS do aviso: a
  // posicao e a mesma do gancho do recebimento (D4), para que uma falha do gancho novo nao possa
  // afetar o e-mail que ja existia. Nao fatal pelo mesmo motivo do aviso acima: os dois claims e o
  // INSERT ja aconteceram, e um `throw` aqui devolveria erro para uma decisao que JA moveu saldo —
  // o inspetor decidiria de novo e a segunda tentativa seria recusada por "item ja decidido".
  // UMA NC por inspecao, com o `tipo` pela prioridade declarada do D9: quem decide isso e o
  // servico, nao este ponto de chamada.
  if (reprovada > 0) {
    try {
      await nonConformityService.abrirNaoConformidadeDeInspecao(db, user, ins.lastID);
    } catch (e) {
      console.warn('[almoxarifado-nc] Falha ao abrir nao conformidade pos-inspecao '
        + `(inspecao ${ins.lastID}): ${e.message}`);
    }
  }

  // Etapa 75 (T1, C126, D5/B387) — a parte APROVADA vai para quem esperava (na ordem da fila), pelo mesmo
  // miolo da reserva na chegada (74), com o teto desta decisão. Depois do aviso e da NC, antes do
  // `return`: os dois claims e o INSERT já aconteceram, então nada aqui pode desfazer a decisão — o
  // `aposLiberacaoSemFalhar` nunca lança, e o `try` abaixo cobre até a falha de carga do módulo. Resposta
  // inalterada. `require` lazy: o reservaChegadaService puxa o motor e a requisição; carga fria medida
  // nas duas ordens (reservaLiberacaoBase). Sem efeito quando nada foi aprovado (a guarda só evita a
  // chamada — o serviço também devolve vazio com quantidade 0).
  // Etapa 91 (T2, D7/B425): o MESMO nome pelo objeto do modulo, agora com `{ sobTrava, pendencia }` — a
  // distribuicao roda aqui, sob a trava que esta secao ja segura; o recalculo e o aviso ficam na pendencia.
  let loteImpedido = null;
  if (aprovada > 1e-9) {
    try {
      const reservaChegadaService = require('./reservaChegadaService');
      reserva.rcs = reservaChegadaService;
      reserva.pendencia = reservaChegadaService.novaPendencia();
      // Etapa 229 (C519, B1509): o lote do item vai junto — com ele impedido agora, a liberacao nao distribui o livre de outra
      // entrada no lugar do aprovado; o codigo volta na resposta (B1512).
      const r = await reservaChegadaService.aposLiberacaoSemFalhar(db, user, {
        origem: 'INSPECAO', documento_id: ins.lastID, documento_numero: null,
        material_id: item.material_id, quantidade: aprovada, recebimento_id: item.recebimento_id,
        recebimento_item_id: Number(itemId), // Etapa 334 (RN-334.02): o item de pedido dividido segue a divisao
        lote_id: item.lote_id || null,
      }, { sobTrava: true, pendencia: reserva.pendencia });
      if (r && r.lote_impedido) loteImpedido = r.lote_impedido.codigo;
    } catch (e) {
      console.warn(`[almoxarifado-reservas] reserva na liberacao falhou (INSPECAO ${ins.lastID}): ${e.message}`);
    }
  }

  // `divergencia_dimensional` volta no retorno DE PROPOSITO (campo novo, aditivo): com medidas ela
  // pode ser o contrario do que o payload mandou, e sem ela quem chamou nao teria como saber que a
  // marcacao manual foi ignorada — a tela mostraria uma coisa e o banco guardaria outra, que e
  // exatamente o defeito da Etapa 26.
  return {
    id: ins.lastID,
    quantidade_aprovada: aprovada,
    quantidade_reprovada: reprovada,
    divergencia_dimensional: divergenciaDimensional,
    // Etapa 43 (RN-07, aditivo de contrato): o valor DERIVADO volta na resposta pelo mesmo motivo
    // da dimensional — ele pode ser o contrario do que o payload mandou, e sem ele a tela mostraria
    // uma coisa e o banco guardaria outra. Nome congelado: e o que o toast de
    // `InspecoesAlmoxarifado.js:237` le.
    divergencia_quantidade: divergenciaQuantidade,
    medidas_registradas: medidasResolvidas ? medidasResolvidas.length : 0,
    // Etapa 229 (B1512, aditivo): SO quando a parte aprovada caiu num lote impedido e nada foi distribuido — a chave ausente nos
    // outros casos mantem as chaves da D5 da 75. A tela avisa que o lote continua impedido.
    ...(loteImpedido ? { lote_impedido: loteImpedido } : {}),
  };
}

/**
 * Converte a quantidade do payload para numero e recusa o que nao for numero finito positivo.
 *
 * Achado do review final: `!quantidade || quantidade <= 0` NAO pega `'dez'` — a string e truthy
 * e `'dez' <= 0` e false. O motor tambem nao pegava (`Number.isNaN('dez')` e false, porque a
 * string nao E o valor NaN), e o SQLite coagia o texto para 0: gravava um BLOQUEIO de zero no
 * livro como se fosse um bloqueio de verdade. `Number('5')` continua aceito de proposito —
 * quantidade vinda de <input> pode chegar como string.
 */
function quantidadePositiva(valor, acao) {
  const qtd = Number(valor);
  if (!Number.isFinite(qtd) || qtd <= 0) {
    throw Object.assign(
      new Error(`Quantidade é obrigatória para ${acao} e tem de ser um número maior que zero`),
      { status: 400 });
  }
  return qtd;
}

async function bloquearMaterial(db, user, materialId, data = {}) {
  const quantidade = quantidadePositiva(data.quantidade, 'bloqueio');
  // Etapa 345 (B1732, RN-345.03/.04): o motivo do cadastro e julgado AQUI, antes do motor e da trava (as literais da Etapa 66). O
  // `motivo` do livro continua "Bloqueio avulso"; a justificativa vira "Nome" ou "Nome — complemento" e o id vai ao motor pelo 4o
  // argumento (nunca nos params: o motor o resolveria de novo e trocaria o `motivo` pelo nome). Sem motivo_id, como antes (RN-345.05).
  const doCadastro = await motivoMovimentacao.resolverMotivoDoBloqueio(db, data);
  // Etapa 360 (B1779, RN-360.03): BLOQUEIO marcado na escolha da lista obrigatoria -> sem motivo_id e 400, antes da justificativa e do motor.
  await motivoMovimentacao.exigirMotivoDaLista(db, 'BLOQUEIO', data);
  const justificativa = doCadastro ? doCadastro.justificativa : data.justificativa;
  if (!justificativa) {
    throw Object.assign(new Error('Justificativa é obrigatória para bloqueio'), { status: 400 });
  }
  // Etapa 97 (T2, B496): o bloqueio AVULSO pede a guarda do motor (bloqueavel = fisico - bloqueado - em inspecao - em
  // terceiros - caixa sem reserva; o reservado NAO conta — Fase 2, I-5: a qualidade retem o reservado). Antes nao havia
  // guarda nenhuma: bloquear 10 com fisico 4 passava (P6), e bloquear a caixa prendia a entrega. Pelo 4o argumento,
  // nunca do body; o BLOQUEIO interno (devolucao para quarentena) nao a passa e fica como antes.
  // Etapa 249 (C500, RN-249.01/.03): o lote opcional, lido como no Desbloquear (B1422): vazio/null/ausente = sem lote (como antes);
  // nao inteiro positivo -> 400. A guarda "o lote tem livre para bloquear" e do motor (RN-249.02, sob a trava do material).
  const loteId = loteIdDoCorpo(data);
  await registrarMovimentacao(db, user, {
    material_id: materialId, tipo: 'BLOQUEIO', quantidade, justificativa,
    motivo: 'Bloqueio avulso', lote_id: loteId,
  }, { bloqueioAvulso: true, ...(doCadastro ? { motivoIdDoCadastro: doCadastro.motivoId } : {}) });
  return { success: true };
}

/** Etapa 209 (B1422) / 249: o `lote_id` do corpo do Bloquear/Desbloquear — undefined (sem lote) ou inteiro positivo; senao 400. */
function loteIdDoCorpo(data) {
  if (data.lote_id === undefined || data.lote_id === null || data.lote_id === '') return undefined;
  const loteId = Number(data.lote_id);
  if (!Number.isInteger(loteId) || loteId <= 0) {
    throw Object.assign(new Error('Lote: valor inválido (escolha um da lista)') /* Etapa 382 (B1919): era 'lote_id deve ser um número inteiro positivo' */, { status: 400 });
  }
  return loteId;
}

async function desbloquearMaterial(db, user, materialId, data = {}) {
  const quantidade = quantidadePositiva(data.quantidade, 'desbloqueio');
  // Etapa 346 (B1736, RN-346.03/.04): o espelho do bloqueio (B1732) — o motivo do cadastro e julgado aqui, antes do motor e da trava;
  // o `motivo` do livro continua "Desbloqueio avulso" (nunca o nome do cadastro: a recusa do estorno da liberacao por NC casa pelo
  // `motivo`, RN-346.07) e o id vai pelo 4o argumento. Sem motivo_id, como antes (RN-346.05).
  const doCadastro = await motivoMovimentacao.resolverMotivoDoDesbloqueio(db, data);
  // Etapa 360 (B1779, RN-360.03): o espelho do bloqueio, com a marcacao DESBLOQUEIO (a decisao da NC nao passa aqui, B1781).
  await motivoMovimentacao.exigirMotivoDaLista(db, 'DESBLOQUEIO', data);
  const justificativa = doCadastro ? doCadastro.justificativa : data.justificativa;
  if (!justificativa) {
    throw Object.assign(new Error('Justificativa é obrigatória para desbloqueio'), { status: 400 });
  }
  // Etapa 209 (T4, B1422): a liberacao da quarentena diz de qual lote libera. Vazio/null/ausente = sem lote (o motor so tira do
  // "sem lote", M1); nao inteiro positivo -> 400; inteiro de lote inexistente ou de outro material -> as literais do motor.
  // Sem Zod na rota hoje: a validacao mora aqui (as duas portas — a rota e quem chama o servico — passam por ela).
  const loteId = loteIdDoCorpo(data);
  await registrarMovimentacao(db, user, {
    material_id: materialId, tipo: 'DESBLOQUEIO', quantidade, justificativa,
    motivo: 'Desbloqueio avulso', lote_id: loteId,
  }, doCadastro ? { motivoIdDoCadastro: doCadastro.motivoId } : {});
  return { success: true };
}

/**
 * Fila de inspecao: itens de recebimento que ainda tem retido (quantidade_em_inspecao PRÓPRIO
 * do item > 0). Filtrar pelo item (nao mais pelo pool do material) evita dois furos: um item de
 * material que virou critico DEPOIS de outro recebimento nao aparece so por o material ter saldo
 * em quarentena de outro item; e um item decidido (mesmo parcialmente) sai da fila porque
 * decidirInspecao sempre baixa o retido do item por inteiro numa unica decisao.
 *
 * Etapa 43 (T3, D3): a fila passa a devolver `quantidade_esperada`, `quantidade_recebida` e a
 * flag `divergencia_quantidade` JA DERIVADA NO SERVIDOR. A tela LE a flag; ela NAO recalcula —
 * pre-visualizar a divergencia no client exigiria uma segunda copia da regua, o que a nota da B60
 * ja vetou por escrito. Sem estes tres campos a caixa somente-leitura da tela nasceria desmarcada,
 * ou seja, MENTINDO quando ha divergencia.
 * A derivacao usa `divergenciaRealSql` (a propria regua, importada) em vez de um `!= 0` escrito
 * aqui: `10.0000000001 - 10` viraria "divergente" e a tela acusaria quem contou certo.
 */
async function listarInspecoesPendentes(db, filtros = {}) {
  let sql = `SELECT ri.id as item_id, ri.recebimento_id, ri.material_id,
      ri.quantidade_em_inspecao as quantidade_retida,
      ri.quantidade_esperada, ri.quantidade_recebida,
      CASE WHEN ri.quantidade_recebida IS NULL THEN 0
           WHEN ${divergenciaRealSql('ri.quantidade_recebida - ri.quantidade_esperada')} THEN 1
           ELSE 0 END AS divergencia_quantidade,
      m.codigo as material_codigo, m.nome as material_nome, m.unidade as material_unidade,
      r.numero as recebimento_numero, r.nota_fiscal, r.created_at as data_entrada
    FROM recebimentos_material_itens_almoxarifado ri
    JOIN materiais_almoxarifado m ON ri.material_id = m.id
    JOIN recebimentos_material_almoxarifado r ON ri.recebimento_id = r.id
    WHERE COALESCE(ri.quantidade_em_inspecao, 0) > 0`;
  const params = [];
  if (filtros.material_id) { sql += ' AND ri.material_id = ?'; params.push(filtros.material_id); }
  if (filtros.recebimento_id) { sql += ' AND ri.recebimento_id = ?'; params.push(filtros.recebimento_id); }
  sql += ' ORDER BY r.created_at ASC';
  return dbAll(db, sql, params);
}

const HISTORICO_LIMITE_PADRAO = 100;
const HISTORICO_LIMITE_TETO = 500;

/**
 * Etapa 29 (C35, contrato C1): historico das inspecoes DECIDIDAS. Ate aqui a Etapa 27 gravava as
 * medidas congeladas e nada as lia — a prova da reprovacao existia no banco e era invisivel.
 *
 * Ordem `data_inspecao DESC, id DESC`: `data_inspecao` tem resolucao de SEGUNDO, entao duas
 * decisoes seguidas empatam na data e, sem o `id DESC`, a ordem entre elas e a que o sorter do
 * SQLite quiser (achado 5 do plano). O JOIN e o mesmo molde de alertRegistry.listarReprovados.
 *
 * As contagens sao subselects e nao JOIN + GROUP BY de proposito: uma inspecao sem medida (a
 * maioria hoje) tem de aparecer com `medidas_total = 0`, nao sumir do historico.
 *
 * `limite` default 100, teto 500 — vai como parametro do SQL, nunca interpolado. O teto existe
 * porque a tela nao pagina (Task 3) e um `?limite=99999` nao pode virar a tabela inteira na
 * resposta.
 */
function limiteHistorico(valor) {
  const n = Number(valor);
  // O piso e `< 1`, nao `<= 0`: com `<= 0` um `?limite=0.5` passava pela guarda e
  // `Math.floor(0.5)` virava `LIMIT 0` — resposta 200 com lista VAZIA, ou seja, o servidor
  // afirmando "nao ha historico" para quem tem. Achado da revisao adversarial da Etapa 29.
  if (!Number.isFinite(n) || n < 1) return HISTORICO_LIMITE_PADRAO;
  return Math.min(Math.floor(n), HISTORICO_LIMITE_TETO);
}

async function listarHistorico(db, filtros = {}) {
  let sql = `SELECT i.id, i.recebimento_item_id, ri.recebimento_id, r.numero AS recebimento_numero,
      r.nota_fiscal, r.fornecedor_nome,
      ri.material_id, m.codigo AS material_codigo, m.nome AS material_nome, m.unidade AS material_unidade,
      i.quantidade_aprovada, i.quantidade_reprovada, i.conforme, i.divergencia_quantidade,
      i.divergencia_dimensional, i.certificado_ausente, i.dano_fisico, i.material_incorreto,
      i.encaminhamento, i.observacoes, i.responsavel_nome, i.data_inspecao,
      (SELECT COUNT(*) FROM medidas_inspecao_almoxarifado md WHERE md.inspecao_id = i.id) AS medidas_total,
      (SELECT COUNT(*) FROM medidas_inspecao_almoxarifado md WHERE md.inspecao_id = i.id AND md.conforme = 0) AS medidas_nao_conformes
    FROM inspecoes_recebimento_almoxarifado i
    JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = i.recebimento_item_id
    JOIN recebimentos_material_almoxarifado r ON r.id = ri.recebimento_id
    JOIN materiais_almoxarifado m ON m.id = ri.material_id
    WHERE 1 = 1`;
  const params = [];
  // Filtro que nao e numero e IGNORADO (lista tudo), nunca 500 — mesma regua de `/pendentes`,
  // que passa `req.query` direto e deixa o SQLite nao casar nada.
  const materialId = Number(filtros.material_id);
  if (filtros.material_id !== undefined && filtros.material_id !== '' && Number.isFinite(materialId)) {
    sql += ' AND ri.material_id = ?';
    params.push(materialId);
  }
  // Etapa 377 (RN-377.04, B1864): o fornecedor da nota (nome gravado no recebimento) e o periodo (o dia de Brasilia da decisao)
  const forn = condicaoDeBusca(['r.fornecedor_nome'], filtros.fornecedor, { escapar: true, semAcento: true });
  if (forn.sql) { sql += ` AND ${forn.sql}`; params.push(...forn.params); }
  const per = filtroDoPeriodoSql('DATE(i.data_inspecao, ?)', lerPeriodo(filtros), [diaLocal.modificadorDoFuso()]);
  sql += per.sql; params.push(...per.params);
  sql += ' ORDER BY i.data_inspecao DESC, i.id DESC LIMIT ?';
  params.push(limiteHistorico(filtros.limite));
  return dbAll(db, sql, params);
}

/**
 * Contrato C2: as medidas de UMA inspecao, lidas das colunas CONGELADAS de
 * `medidas_inspecao_almoxarifado` — nunca por JOIN em `planos_inspecao_almoxarifado` nem em
 * `ferramentas_almoxarifado`. Editar o plano (ou renomear o instrumento) DEPOIS da decisao nao
 * pode reescrever a historia da inspecao (RN-05; mesma razao da Etapa 22: a trilha nao muda
 * retroativamente). Devolve `null` quando a inspecao nao existe, para a rota distinguir 404 de
 * "decidida sem medida" (que e `[]`).
 */
async function listarMedidasDaInspecao(db, inspecaoId) {
  const inspecao = await dbGet(db, 'SELECT id FROM inspecoes_recebimento_almoxarifado WHERE id = ?', [inspecaoId]);
  if (!inspecao) return null;
  return dbAll(db, `SELECT id, plano_id, caracteristica, unidade, valor_nominal, desvio_inferior,
      desvio_superior, valor_medido, conforme, ferramenta_id, ferramenta_nome, created_at
    FROM medidas_inspecao_almoxarifado WHERE inspecao_id = ? ORDER BY id`, [inspecaoId]);
}

module.exports = {
  decidirInspecao,
  bloquearMaterial,
  desbloquearMaterial,
  listarInspecoesPendentes,
  listarHistorico,
  listarMedidasDaInspecao,
  HISTORICO_LIMITE_PADRAO,
  HISTORICO_LIMITE_TETO,
};
