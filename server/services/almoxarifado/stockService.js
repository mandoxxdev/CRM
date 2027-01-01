const { dbRun, dbGet, dbAll } = require('./db');
const { registrarAuditoria } = require('./audit');
// Etapa 25 (C2): funcao PURA sobre `user.origem` — nao importa Express nem toca no `req`.
const { camposDeOrigem } = require('./origemRequisicao');
const { can } = require('./permissions');
const alertService = require('./alertService');
const { avaliarRegrasVinculo } = require('./movementRules');
const ownerRules = require('./ownerRules');
// Etapa 66: resolve `motivo_id` (cadastro de motivos) no topo de registrarMovimentacao.
const motivoMovimentacao = require('./motivoMovimentacao');
const { TIPOS_MOVIMENTO, TIPOS_RETENCAO, AREAS_ESPECIAIS } = require('./schema');
const { disponivelSql, COLUNAS_RETENCAO } = require('./availabilitySql');
// Etapa 97 (T1, B491): o livre de caixa (disponivel - caixa sem reserva das requisicoes), para as portas avulsas.
// Modulo sem `require` deste arquivo nem do requisitionService (sem ciclo — o teste `portasAvulsasCaixa` cobra).
const caixaSql = require('./caixaSql');
// Etapa 96 (C176): a regra unica de quantidade — namespace de proposito (ha `const qtd` locais neste arquivo).
const Q = require('./quantidade');
// Etapa 300 (D (299) 3, B1704): a fracao com virgula no TEXTO das recusas de saldo (nunca em campo numerico); modulo sem require deste arquivo.
const { numeroPtBr } = require('./quantidadeDoMovimento');
// Etapa 209 (T3): o bloqueado por lote, derivado do livro — modulo sem `require` deste arquivo (sem ciclo).
const bloqueioPorLote = require('./bloqueioPorLote');
// Etapa 45 (fix-round): a regua de "isto e diferenca de verdade", dona unica desde a Etapa 10b.
// Usada SO no claim de `baixandoBloqueado` (`DEVOLUCAO_FORNECEDOR` e, desde a Etapa 69, a `SUCATA`
// com `doBloqueado`), e o raio pequeno e deliberado — ver o comentario
// la. Afrouxar por epsilon TODO claim de saida e mudanca de motor, nao de etapa.
const { EPSILON_DIVERGENCIA } = require('./divergencia');
/**
 * Espelha `nonConformityService.MOTIVO_LIBERACAO` SEM importá-lo — o mesmo desenho, e pelo mesmo
 * motivo, da cópia de `STATUS_RECEBIMENTO_PROCESSADO` que mora lá: `nonConformityService` faz
 * `require('./stockService')` (preguiçoso) para chamar o motor, e um require recíproco no topo
 * daqui devolveria um objeto pela metade dependendo da ordem de carga.
 * Há cenário em `naoConformidadeLiberacao.api.test.js` comparando as duas strings — uma cópia sem
 * guarda deriva em silêncio, e a recusa de estorno viraria comparação com literal morta.
 */
const MOTIVO_LIBERACAO_NC = 'Liberação por não conformidade';
const { custoUnitarioSql, valorEstoqueSql } = require('./custoSql');
const movementTypes = require('./movementTypes');
// seriesService nao importa stockService de volta — sem ciclo.
const seriesService = require('./seriesService');
// Etapa 12, Task 2 (D8): notificationQueueService NAO importa stockService (nem no topo nem
// lazy) — sem ciclo. Ele so requer alertService de forma LAZY (dentro de enfileirarMovimentacao/
// processarFila), entao carregar este require aqui, no topo, nao fecha ciclo nenhum.
const notificationQueueService = require('./notificationQueueService');
// Etapa 91 (Fase 5, F3): a trava nao requer nada do app — sem ciclo. Pelo objeto (os testes a espiam).
const trava = require('./travaPorMaterial');
const diaLocal = require('../diaLocal');
const loteImpedido = require('./loteImpedido'); // Etapa 221 (B1469): sem ciclo (quantidade, diaLocal, retidoDoLote)

async function getConfig(db, chave) {
  const row = await dbGet(db, 'SELECT valor FROM configuracoes_almoxarifado WHERE chave = ?', [chave]);
  return row?.valor;
}

async function getMaterial(db, materialId) {
  const m = await dbGet(db, 'SELECT * FROM materiais_almoxarifado WHERE id = ?', [materialId]);
  if (!m) throw Object.assign(new Error('Material não encontrado'), { status: 404 });
  return m;
}

/**
 * Disponivel = fisico menos TODA retencao (COLUNAS_RETENCAO, availabilitySql.js). A lista das
 * colunas mora la, e nao aqui, para esta funcao e as 13 queries que fazem a mesma conta nao
 * poderem divergir — divergirem foi o que a Etapa 8b teve de consertar.
 */
async function getSaldoDisponivel(material, db = null) {
  // Etapa 96 (B485/B486): arredondado como o `disponivelSql` — a pre-checagem da saida e as mensagens de recusa
  // dizem o mesmo numero que o claim compara (0,3 - 0,1 da 0,2, nao 0.19999999999999998).
  // Etapa 96 (Fase 5, R3): e o numero vem do PROPRIO SQL do claim. Recalculado em JS (toFixed) ele discordava do ROUND
  // do SQLite nos meios exatos (I6; 76/100 000): legado 0,0010995 dava 0,001099 aqui e 0,0011 no claim — a reserva de
  // 0,0011 passava pelo SQL, a SAIDA de 0,0011 era recusada pela pre-checagem, e a reserva ficava impossivel de consumir.
  // A regra da B482 ("nunca arredondar o mesmo cru dos dois lados e comparar") vale aqui: o motor passa o `db` e a
  // conta e `disponivelSql()` sobre os valores do mesmo retrato do material. Sem `db` (so os testes antigos chamam
  // assim) fica a conta em JS de antes.
  if (db) {
    const cols = ['quantidade_atual', ...COLUNAS_RETENCAO];
    const r = await dbGet(db, `SELECT ${disponivelSql()} AS d FROM (SELECT ${cols.map((c) => `? AS ${c}`).join(', ')})`,
      cols.map((c) => (c === 'quantidade_atual' ? (material[c] ?? 0) : (material[c] ?? null))));
    return r && r.d ? r.d : 0; // ROUND(-1e-16) do SQLite e -0
  }
  return Q.qtd(COLUNAS_RETENCAO.reduce(
    (saldo, coluna) => saldo - (material[coluna] || 0),
    material.quantidade_atual,
  ));
}

/**
 * RN-06 (Etapa 10): decide, para as tres instancias registradas desde a Etapa 7
 * (docs/almoxarifado-novidades-por-etapa.md, itens B1-B3), o que o Ajuste faz quando o novo
 * total ficaria menor que alguma retencao. Escolhida a opcao (b) das tres possiveis: nunca
 * aceitar — um ajuste que deixaria o disponivel negativo e inconsistencia interna dos dados
 * (bloqueei/reservei/mandei pra terceiro mais do que digo que existe), categoria diferente de
 * "aceito vender mais do que tenho fisicamente" (permite_saldo_negativo, que NAO bypassa esta
 * guarda de proposito).
 *
 * FUNCAO PURA — sem I/O, sem throw. So se aplica ao ajuste SEM localizacao: com localizacao o
 * novo total so e conhecido depois do syncMaterialTotals somar todas as linhas — verificar a
 * retencao contra um total ainda-nao-existente fica fora do escopo desta etapa (D1/D7 do
 * design). Exportada para a rota da conferencia (Task 2) poder pre-validar VARIOS itens antes
 * de aplicar qualquer um (RN-07, tudo-ou-nada) SEM reescrever esta formula — D1 do design proibe
 * duplicar a formula, nao proibe chamar esta funcao duas vezes.
 *
 * @returns {string|null} mensagem de recusa, ou null se o ajuste pode prosseguir.
 */
function motivoRecusaAjustePorRetencao(material, novoTotal, caixa = 0) {
  // Etapa 97 (T1, B491): `caixa` = a caixa sem reserva das requisicoes (`caixaSql.lerCaixa`), que o motor le e passa
  // — a funcao continua PURA. O separado esta na prateleira e e de quem separou: ajustar abaixo dele levava a caixa e
  // prendia a entrega em "Maximo: 0". Sem caixa (0) a conta e a literal sao byte a byte as de antes.
  // Etapa 128 (C209): as parcelas e o retido vem de `partesDaRetencao` (a mesma conta do aviso do ajuste com endereco).
  const { partes, retido } = partesDaRetencao(material, caixa);
  if (Q.cabe(retido, novoTotal)) return null; // Etapa 96 (Fase 2, I1): a retencao e uma soma
  return `Ajuste para ${numeroPtBr(Q.qtd(novoTotal))} ${material.unidade} deixaria o disponível negativo `
    + `(${partes.join(', ')}, mínimo aceitável: ${numeroPtBr(Q.qtd(retido))} ${material.unidade}). Resolva a `
    + 'retenção antes de ajustar para menos, ou ajuste para um valor maior ou igual ao mínimo.';
}

/**
 * Etapa 128 (C209) — as parcelas da retencao, com os rotulos da M6 (Etapa 97), extraidas de `motivoRecusaAjustePorRetencao` (a
 * literal da recusa continua byte a byte — RN-17) para o aviso do ajuste com endereco usar as mesmas (D1 da Etapa 10: uma formula so).
 * PURA. `caixa` = a caixa sem reserva que a recusa soma ao retido; o aviso passa 0.
 * @returns {{ partes: string[], retido: number }}
 */
const LABELS_RETENCAO = {
  quantidade_reservada: 'reservada', quantidade_bloqueada: 'bloqueada',
  quantidade_em_inspecao: 'em inspeção', quantidade_em_terceiros: 'em terceiros',
};
function partesDaRetencao(material, caixa = 0) {
  const cx = Math.max(0, Number(caixa) || 0);
  const retido = COLUNAS_RETENCAO.reduce((soma, col) => soma + (material[col] || 0), 0) + cx;
  const partes = COLUNAS_RETENCAO
    .filter((col) => (material[col] || 0) > 0)
    .map((col) => `${LABELS_RETENCAO[col]}: ${numeroPtBr(Q.qtd(material[col]))}`);
  if (cx > Q.QTD_FOLGA) partes.push(`separada na caixa de requisição: ${numeroPtBr(Q.qtd(cx))}`); // Etapa 97 (M6)
  return { partes, retido };
}

/**
 * Etapa 128 (C209, RN-11..RN-16; Fase 2 I1/I2/M4; Fase 5 r1) — o aviso do ajuste COM endereco que deixou o DISPONIVEL negativo (o
 * fisico abaixo do retido: reservada, bloqueada, em inspecao, em terceiros). A contagem grava (a decisao da Etapa 10: a contagem por
 * endereco redefine o saldo); o aviso diz o que houve e o caminho de cada retencao presente. `material` = a linha relida DEPOIS do
 * ajuste; `caixaComReserva` = o separado coberto por reserva (`caixaSql.lerCaixaComReserva`) — com ele, liberar a reserva so destrava
 * se o material voltar a prateleira antes; `permiteNegativo` = a regra do motor (o material ou o global): com ela a entrega ainda
 * sai pelo fisico e a frase "nada dele sai" seria falsa (Fase 5 r1, achado 2). O que esta em terceiros NAO e "o que se perdeu": a
 * remessa nao tira do endereco, entao o caminho e recontar somando-o (Fase 5 r1, achado 1 — o retorno apagaria estoque dos livros e
 * a baixa no terceiro recusa). PURA. Sem retencao (o fisico negativo de quem permite negativo) ou com o disponivel >= 0: null.
 */
function avisoRetencaoDoAjuste(material, caixaComReserva = 0, { permiteNegativo = false } = {}) {
  const { partes, retido } = partesDaRetencao(material, 0);
  const total = Number(material.quantidade_atual) || 0;
  if (!(retido > Q.QTD_FOLGA) || Q.cabe(retido, total)) return null;
  const qtdUn = (n) => [numeroPtBr(Q.qtd(n)), material.unidade].filter((x) => x !== undefined && x !== null && x !== '').join(' ');
  const quemEstorna = material.proprietario_cliente_id ? 'perfil Administrador do almoxarifado'
    : 'perfil Administrador ou Gestor do almoxarifado';
  const acoes = [];
  if ((material.quantidade_reservada || 0) > 0) {
    acoes.push(Number(caixaComReserva) > Q.QTD_FOLGA
      ? 'devolva-o à prateleira na requisição e libere a reserva (perfil Administrador ou Almoxarife)'
      : 'libere a reserva (perfil Administrador ou Almoxarife)');
  }
  if ((material.quantidade_bloqueada || 0) > 0) acoes.push('desbloqueie o que se perdeu (perfil Administrador ou Gestor)');
  // Fase 5 r1 (achado 3): reprovar o que esta em inspecao o deixa BLOQUEADO — o caminho inteiro, com quem desbloqueia.
  if ((material.quantidade_em_inspecao || 0) > 0) {
    acoes.push('decida a inspeção (o reprovado fica bloqueado: desbloqueie depois, perfil Administrador ou Gestor)');
  }
  const terceiros = Number(material.quantidade_em_terceiros) || 0;
  const juntas = acoes.length <= 1 ? acoes.join('') : `${acoes.slice(0, -1).join(', ')} e ${acoes[acoes.length - 1]}`;
  return `Ajuste gravado, mas o disponível de ${material.codigo} ficou negativo: o estoque (${qtdUn(total)}) é menor que o retido `
    + `(${partes.join(', ')}, total retido: ${qtdUn(retido)})`
    + (permiteNegativo ? '.' : ', e nada dele sai pela entrega de requisição enquanto for assim.')
    + (terceiros > 0 ? ` O que está em terceiros (${qtdUn(terceiros)}) continua no saldo do endereço: refaça a contagem somando-o.` : '')
    + ` Se o material existe e a contagem não o incluiu, estorne o ajuste que baixou o estoque (${quemEstorna})`
    + (acoes.length ? `; se ele se perdeu, ${juntas}.` : '.');
}

/**
 * Etapa 97 (Fase 5, item 1) — a caixa que a guarda do ajuste SEM localizacao soma ao retido: so quando o ajuste REDUZ o
 * total (`novoTotal < quantidade_atual`). O que aumenta o total melhora o estado e nao e recusado pela caixa — o mesmo
 * principio do estorno do AJUSTE que aumenta o total (Fase 2, B-2). Sem isso, no legado (caixa 4 sobre fisico 0, A48) o
 * AJUSTE 0->2 dava 400 (antes da 97, 201) e a conferencia que contava 2 travava o inventario inteiro (tudo-ou-nada).
 * As retencoes do motor (reservada, bloqueada...) continuam valendo nos dois sentidos, como sempre (RN-06 da Etapa 10).
 * Uma regra so para o motor e para a pre-validacao do inventario (`routes/almoxarifado.js`) — D1 da Etapa 10.
 */
async function caixaParaGuardaDoAjuste(db, material, novoTotal) {
  if (Q.cabe(material.quantidade_atual, novoTotal)) return 0;
  return (await caixaSql.lerCaixa(db, material.id)).caixa;
}

/**
 * Etapa 253 (C475, RN-253.10/.14; Fase 2 achados 1 e 4) — o lote L depois de um AJUSTE (ou do estorno dele) SEM localizacao que o cita.
 * O ajuste define o TOTAL do material e poe a diferenca na linha do lote (`syncSaldoLocalizacaoPadrao`): o lote depois = novo total −
 * `fora` (a soma das linhas que nao sao de L) — o mesmo numero que o residuo do sync com o drenar (as duas contas leem as linhas). O `piso`
 * e o que esta PRESO no lote e nao pode sair por ajuste: a caixa viva de todas as requisicoes no lote (`guardadoNoLoteDeOutras`, com ou
 * sem reserva) e as parcelas cruas do retido do lote (em inspecao, quarentena/avulso, reprovado, em terceiros) — a MESMA regua do
 * Bloquear indicando o lote (Etapa 249, `lotService.lotesParaBloquear`). So le; quem chama segura a trava do material.
 * @returns {{ atual, fora, depois, piso, partes: string[] }}
 */
async function projecaoDoLoteNoAjuste(db, materialId, loteId, novoTotal) {
  const rdl = require('./retidoDoLote');
  const row = await dbGet(db, `SELECT
      COALESCE((SELECT SUM(CASE WHEN pl_s.lote_id IS pl_l.id THEN pl_s.quantidade ELSE 0 END) FROM estoque_saldo_almoxarifado pl_s
        WHERE pl_s.material_id = pl_m.id), 0) AS atual,
      COALESCE((SELECT SUM(CASE WHEN pl_s.lote_id IS pl_l.id THEN 0 ELSE pl_s.quantidade END) FROM estoque_saldo_almoxarifado pl_s
        WHERE pl_s.material_id = pl_m.id), 0) AS fora,
      COALESCE((SELECT SUM(pl_ri.quantidade_em_inspecao) FROM recebimentos_material_itens_almoxarifado pl_ri
        WHERE pl_ri.lote_id = pl_l.id AND COALESCE(pl_ri.quantidade_em_inspecao, 0) > 0), 0) AS insp,
      ${rdl.quarentenaDoLoteSql('pl_m', 'pl_l')} AS quar, ${rdl.reprovadoDoLoteSql('pl_l')} AS repr,
      ${rdl.terceirosDoLoteSql('pl_m', 'pl_l')} AS terc
    FROM lotes_almoxarifado pl_l JOIN materiais_almoxarifado pl_m ON pl_m.id = ? WHERE pl_l.id = ?`, [materialId, loteId]);
  // eslint-disable-next-line global-require
  const caixa = Q.qtd(await require('./requisitionService').guardadoNoLoteDeOutras(db, materialId, loteId, null));
  const n = (v) => Q.qtd(Math.max(0, Number(v) || 0));
  const parcelas = [['separada na caixa de requisição', caixa], ['em inspeção', n(row && row.insp)],
    ['bloqueada no lote', n(row && row.quar)], ['reprovada na inspeção', n(row && row.repr)], ['em terceiros', n(row && row.terc)]];
  const fora = Q.qtd(Number(row && row.fora) || 0);
  return {
    atual: Q.qtd(Number(row && row.atual) || 0),
    fora,
    depois: Q.qtd(Number(novoTotal) - fora),
    piso: Q.qtd(parcelas.reduce((s, [, q]) => s + q, 0)),
    partes: parcelas.filter(([, q]) => q > Q.QTD_FOLGA).map(([r, q]) => `${r}: ${numeroPtBr(q)}`),
  };
}

/**
 * Etapa 264 (C546, RN-264.01; B1621) — a recusa da saida manual de `q` do lote `loteId` quando passa do que pode sair dele e o lote tem
 * peca presa (retido + em inspecao > folga), ou null. A regua e a da entrega (`situacaoDosLotes.livre`); a frase, a de `fraseLivreDoLote`
 * sem o gesto. Lote sem peca presa -> null (a recusa de sempre do claim do lote). So le; quem chama segura a trava do material.
 */
async function recusaDoLivreDoLoteNaSaida(db, material, loteId, q) {
  const rdl = require('./retidoDoLote');
  const sit = (await rdl.situacaoDosLotes(db, material.id)).get(Number(loteId));
  if (!sit || !(sit.retido + sit.inspecao > Q.QTD_FOLGA) || Q.cabe(q, sit.livre)) return null;
  const lote = await dbGet(db, 'SELECT codigo FROM lotes_almoxarifado WHERE id = ?', [loteId]);
  const un = material.unidade || 'UN';
  const um = (x) => x > Q.QTD_FOLGA && x < 2 - Q.QTD_FOLGA;
  const parcelas = [
    sit.retido > Q.QTD_FOLGA && `${numeroPtBr(sit.retido)} ${un} ${um(sit.retido) ? 'está bloqueada' : 'estão bloqueadas'} nele `
      + '(quarentena, reprovação na inspeção ou com terceiro)',
    sit.inspecao > Q.QTD_FOLGA && `${numeroPtBr(sit.inspecao)} ${un} em inspeção`,
  ].filter(Boolean);
  return `No lote ${lote ? lote.codigo : loteId} há ${numeroPtBr(sit.saldo)} ${un}, mas só ${numeroPtBr(sit.livre)} ${um(sit.livre) ? 'pode' : 'podem'} sair: `
    + `${parcelas.join('; ')}; não cobre a quantidade (${numeroPtBr(Q.qtd(q))}). Escolha outro lote ou diminua a quantidade.`;
}

/**
 * Etapa 253 (RN-253.10/.14) — a recusa do ajuste (ou do estorno) que deixaria o lote negativo ou, quando REDUZ o lote, abaixo do piso.
 * O piso so vale quando o lote desce (um lote ja abaixo do piso nao trava o ajuste que o sobe). Null = pode. `estorno` muda o texto.
 */
function recusaDoLoteNoAjuste(p, { novoTotal, unidade, codigo, estorno = false }) {
  const negativo = p.depois < -Q.QTD_FOLGA;
  const abaixoDoPiso = p.piso > Q.QTD_FOLGA && p.depois < p.atual - Q.QTD_FOLGA && p.depois < p.piso - Q.QTD_FOLGA;
  if (!negativo && !abaixoDoPiso) return null;
  const un = (q) => `${numeroPtBr(Q.qtd(q))} ${unidade}`;
  const comPiso = p.piso > Q.QTD_FOLGA;
  const estado = comPiso
    ? `com ${un(p.depois)}, abaixo do que está preso nele (${p.partes.join(', ')}; mínimo do lote: ${un(p.piso)})`
    : `com saldo negativo (${un(p.depois)})`;
  if (estorno) {
    return `Não é possível estornar: o estorno volta o total para ${un(novoTotal)}, mas fora do lote ${codigo} já há ${un(p.fora)} — `
      + `o lote ${codigo} ficaria ${estado}. Faça um novo ajuste em vez de estornar.`;
  }
  return `Ajuste para ${un(novoTotal)} indicando o lote ${codigo} deixaria o lote ${estado}: fora do lote ${codigo} há ${un(p.fora)}. `
    + `Para baixar só este lote, o novo total tem de ser de no mínimo ${un(Q.qtd(p.fora + (comPiso ? p.piso : 0)))}; para baixar mais, `
    + 'faça o ajuste sem indicar o lote.';
}

/**
 * Recalcula o TOTAL FÍSICO do material a partir da soma das linhas de saldo por localização/lote.
 *
 * Restaurada no review round 3 desta task (removida no round 2, achando que o delta local era
 * "a raiz" do problema — tecnicamente funcionava, mas a semântica estava errada). O cliente
 * decidiu a regra de negócio: contagem por localização REDEFINE o saldo do material, não soma ao
 * que já existia sem endereço. Isso É a semântica "soma das linhas é a verdade" — quem conta uma
 * prateleira está dizendo o que existe ali, e o total do material é a soma do que existe em TODAS
 * as prateleiras/lotes conhecidos.
 *
 * ATÉ ONDE A SOMA É CONFIÁVEL — e o comentário anterior aqui MENTIA sobre isso. Ele afirmava,
 * desde o round 3, que "TODO ramo que muda quantidade_atual também mantém a linha de saldo
 * correspondente". É falso, e a spec 03 repetia a mesma frase. A verdade:
 *
 *  - Vale para os ramos DESTE MOTOR: `registrarMovimentacao` (entrada/saída criam a linha sempre,
 *    mesmo sem localização nem lote; TRANSFERENCIA e AJUSTE-com-localização escrevem a linha
 *    citada; AJUSTE-sem-localização delega a `syncSaldoLocalizacaoPadrao`) e `cancelarMovimentacao`
 *    (reversão de ENTRADA/SAIDA ajusta a linha que o movimento original escreveu — `ajustarSaldoExistente`
 *    —, e quando não acha essa linha reconcilia o residual se o material já tiver alguma linha:
 *    `reconciliarEstornoSemLinha`. Só material com ZERO linhas fica de fora, que é justamente o
 *    material legado sobre o qual esta função também não manda).
 *  - NÃO vale para um escritor conhecido FORA do motor: `PUT /api/almoxarifado/conferencias/:id/
 *    concluir` com `aplicar_ajustes` faz `UPDATE materiais_almoxarifado SET quantidade_atual = ?`
 *    direto (em `routes/almoxarifado.js`, dentro do handler dessa rota — sem número de linha de
 *    propósito: a citação anterior dizia "~linha 868", o `UPDATE` já andou duas vezes desde então,
 *    e número de linha em comentário apodrece) e nunca toca em `estoque_saldo_almoxarifado`.
 *    Consequência real: num material que JÁ tem linhas, a homologação do inventário muda o total
 *    e deixa as linhas com o valor velho; a próxima contagem por localização (ou o estorno de um
 *    AJUSTE) chama esta função e reconcilia a partir dessas linhas desatualizadas — o número
 *    homologado no inventário evapora. Pendência nomeada na spec 03 (não é regressão da Etapa 6:
 *    esse UPDATE cru é anterior a ela); rotear a rota pelo motor é task própria, com testes
 *    próprios.
 *
 * Material legado (saldo em `quantidade_atual`, zero linhas) não é atingido enquanto não tiver
 * nenhuma linha: o guard de contagem abaixo faz esta função não tocar no material. A soma só passa
 * a mandar naquele material a partir da PRIMEIRA contagem por localização — que é exatamente a
 * regra de negócio decidida pelo cliente.
 *
 * Recalcula SOMENTE `quantidade_atual` — de propósito (achado do review final da Etapa 5).
 * A retenção (`quantidade_reservada`, `quantidade_bloqueada`, `quantidade_em_inspecao`) mora
 * EXCLUSIVAMENTE em `materiais_almoxarifado` e só muda pelos ramos do motor
 * (RESERVA/LIBERACAO_RESERVA, BLOQUEIO/DESBLOQUEIO, QUARENTENA/DECISAO_INSPECAO/...).
 * `estoque_saldo_almoxarifado` NAO tem colunas de retencao — elas existiam, nunca tiveram
 * escritor, e foram removidas na Etapa 6 justamente para que ninguem volte a somar a partir
 * delas.
 */
async function syncMaterialTotals(db, materialId) {
  // Etapa 96: a soma das linhas e gravada arredondada (0,7 + 0,2 + 0,1 em tres linhas nao vira 0.9999999999999999).
  const saldos = await dbGet(db, `
    SELECT ${Q.qtdSql('COALESCE(SUM(quantidade),0)')} as total
    FROM estoque_saldo_almoxarifado WHERE material_id = ?`, [materialId]);

  // Contagem de linhas em vez de exigir total > 0: zerar todas as localizações de um material
  // (ex.: AJUSTE para 0) precisa propagar para materiais_almoxarifado.quantidade_atual mesmo
  // quando a soma dá exatamente 0 — sem isto o total ficaria "preso" no último valor positivo.
  // Sem NENHUMA linha ainda (material nunca movimentado por aqui), esta função não toca no
  // material — não há nada para sincronizar.
  const linhas = await dbGet(db, 'SELECT COUNT(*) as n FROM estoque_saldo_almoxarifado WHERE material_id = ?', [materialId]);

  if (linhas && linhas.n > 0) {
    await dbRun(db, `UPDATE materiais_almoxarifado SET
      quantidade_atual = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [saldos.total, materialId]);
  }
}

async function getOrCreateSaldo(db, materialId, localizacaoId, loteId = null) {
  let saldo = await dbGet(db,
    'SELECT * FROM estoque_saldo_almoxarifado WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS ?',
    [materialId, localizacaoId || null, loteId || null]);
  if (!saldo) {
    try {
      const r = await dbRun(db,
        'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id) VALUES (?,?,?)',
        [materialId, localizacaoId || null, loteId || null]);
      saldo = await dbGet(db, 'SELECT * FROM estoque_saldo_almoxarifado WHERE id = ?', [r.lastID]);
    } catch (e) {
      // Corrida: outra requisição concorrente criou a MESMA linha (mesmo material+localização+
      // lote) entre o SELECT acima e este INSERT — o índice único idx_saldo_almox_chave rejeita o
      // segundo INSERT (achado do review round 1 da Task 3, pego pela suíte de concorrência
      // existente). Antes desta task, esta função só era chamada quando havia localização OU lote
      // explícitos; a Task 3 passou a chamá-la SEMPRE, mesmo para material "sem localização nem
      // lote" — a partir do round 3 isso é estritamente necessário de novo: `syncMaterialTotals`
      // soma todas as linhas do material, e uma linha ausente faz a soma divergir da realidade
      // (ver docstring de `syncMaterialTotals` acima) —, expondo esta corrida pré-existente numa
      // população de materiais que os testes de concorrência batem com dezenas de requisições
      // simultâneas no MESMO material. Sem este catch, a corrida virava
      // SQLITE_CONSTRAINT não tratado e a requisição perdedora tomava 500 em vez de seguir com a
      // linha que a vencedora acabou de criar.
      saldo = await dbGet(db,
        'SELECT * FROM estoque_saldo_almoxarifado WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS ?',
        [materialId, localizacaoId || null, loteId || null]);
      if (!saldo) throw e; // não era a corrida esperada (linha ainda não existe) — propaga o erro original
    }
  }
  return saldo;
}

/**
 * Aplica um delta na linha de saldo (material + localização + lote) **se ela já existir**, e não
 * faz nada quando não existe. É o oposto deliberado de `getOrCreateSaldo`, e existe por causa do
 * estorno.
 *
 * Movimentação gravada a partir da Etapa 6 SEMPRE escreve linha de saldo (ver o bloco de
 * entrada/saída em `registrarMovimentacao`). Movimentação LEGADA — todas as que já estão no banco
 * de produção — nunca escreveu. Criar a linha do zero e gravar −quantidade (o que o round 3 desta
 * task passou a fazer) inventava uma linha negativa que nunca existiu, e como `syncMaterialTotals`
 * trata a soma das linhas como verdade, a PRIMEIRA contagem de prateleira daquele material passava
 * a devolver o negativo (material com 10, estorno da entrada legada de 10, contagem "aqui tem 5"
 * ⇒ −5 em vez de 5), furando de quebra a guarda de `permite_saldo_negativo`.
 *
 * Guarda no WHERE com RETURNING, como o resto do motor — mas aqui "não casou" NÃO é erro nem é,
 * por si só, o caso legado: é só "não achei ESTA chave". **O miss não decide nada sozinho** — quem
 * decide é `reconciliarEstornoSemLinha`, que pergunta se o MATERIAL já tem alguma linha. O round 4
 * tratou o miss como no-op incondicional e isso engolia estorno legítimo (ver lá). Por isso esta
 * função devolve um resultado em vez de lançar, e por isso os dois call sites são obrigados a olhar.
 *
 * `opcoes.minimo` (review final da Etapa 6) entra no `WHERE` como piso do saldo da linha ANTES do
 * delta — é o que impede o estorno de ENTRADA com lote de negativar a linha em silêncio: era o −8
 * na direção inversa (lote A=100, entrada de 10 no B, saída de 10 do B, estorno da entrada do B ⇒
 * linha do B em **−10**, com `quantidade_atual` coerente em 90 e nada denunciando; a listagem FEFO
 * passava a mostrar `B = −10` num material que não permite saldo negativo). Com o piso, "não
 * casou" deixa de ser uma pergunta só — por isso o retorno distingue **`existe`** (a linha está
 * lá, mas não comporta a reversão ⇒ o chamador RECUSA o estorno) de **não existe** (⇒
 * `reconciliarEstornoSemLinha` decide).
 */
async function ajustarSaldoExistente(db, materialId, localizacaoId, loteId, delta, { minimo = null } = {}) {
  const chave = [materialId, localizacaoId || null, loteId || null];
  const params = [delta, ...chave];
  let sql = `UPDATE estoque_saldo_almoxarifado
    SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP
    WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS ?`;
  if (minimo != null) { sql += ` AND quantidade >= ? ${Q.FOLGA_SQL}`; params.push(minimo); }
  sql += ' RETURNING id';

  const linha = await dbGet(db, sql, params);
  if (linha) return { existe: true, aplicado: true };
  // Sem piso, "não casou" só pode significar "linha inexistente" — mantém o discriminador antigo.
  if (minimo == null) return { existe: false, aplicado: false };
  const atual = await dbGet(db, `SELECT quantidade FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS ?`, chave);
  return { existe: !!atual, aplicado: false, quantidade: atual ? atual.quantidade : 0 };
}

/**
 * Reivindica `quantidade` do LOTE — do conjunto de linhas daquele lote, em todas as localizações —
 * e não de uma linha só.
 *
 * **Por que o conjunto e não a linha** (achado do review final da Etapa 6): a tela oferece saldo
 * AGREGADO. `lotService.listarLotesDoMaterial` calcula `saldo` como `SUM(quantidade) WHERE
 * lote_id = l.id`, somando todas as localizações; o motor reivindicava contra UMA linha, chaveada
 * por `(material, localização resolvida, lote)`. Quando a localização resolvida da saída não é
 * onde o lote está, a tela mostrava "saldo 25", o FEFO pré-selecionava aquele lote, e o motor
 * respondia "Saldo insuficiente no lote L1. Disponível: 0" — as duas pontas discordando sobre o
 * mesmo número. Alinhar pelo agregado (e não restringir a tela ao saldo da linha) é o lado que
 * concorda com a regra de negócio já escrita no guia: *uma saída consome o saldo total do
 * material, independente da área em que ele está endereçado* — almoxarifado aqui é área física
 * dentro do mesmo site, não filial.
 *
 * **Ordem de consumo:** a localização resolvida da saída primeiro (assim o caso comum — lote todo
 * numa linha só — se comporta exatamente como antes), depois as maiores. Consumir da menor
 * fragmentaria o endereçamento sem ganho.
 *
 * **Sem transação, como o resto do módulo:** cada linha é debitada por um `UPDATE` condicional
 * (`quantidade >= ?`, com `RETURNING`) e, se o total pedido não for alcançado, TODOS os débitos já
 * aplicados são devolvidos explicitamente antes de a função reportar insucesso. Nunca
 * `MAX(0, …)`: saturar em silêncio entregaria menos do que o pedido sem ninguém saber.
 *
 * **Não cria linha** — de propósito, e isso é a segunda metade do mesmo achado. `getOrCreateSaldo`
 * criava a linha ANTES do claim, então toda saída RECUSADA deixava para trás uma linha
 * `(localização, lote, 0)`. Além do lixo, essa linha alimentava o discriminador do estorno
 * (`reconciliarEstornoSemLinha` conta linhas, inclusive as zeradas), tirando do no-op um material
 * que era legado até a tentativa fracassada.
 *
 * **Etapa 239 (C543) — o paragrafo abaixo estava errado para a saida com lote SEM origem:** ali a validacao nao olha mais a padrao,
 * olha o endereco da primeira linha do lote na ordem com as bloqueadas por ultimo (`validarEnderecoDoLoteNaSaida`), e o claim drena
 * nessa ordem (`bloqueadasPorUltimo`). Com origem informada, o paragrafo continua valendo.
 *
 * **Só a localização DECLARADA passa pela validação de endereço — as demais linhas que este claim
 * decide drenar, não** (achado do review final da Etapa 6, parked com ruling). `validarLocalizacaoParaMovimento`
 * roda ANTES deste claim e valida só a localização resolvida da saída (`locPreferida`, o parâmetro
 * abaixo) — bloqueio, tipo permitido. Quando essa linha não fecha o total sozinha, o claim segue
 * drenando as OUTRAS linhas do lote (as maiores primeiro) sem repetir aquela validação, inclusive
 * linha em localização marcada `bloqueada = 1`: uma saída que declara origem numa localização não
 * bloqueada pode reduzir o saldo de uma localização bloqueada do mesmo lote sem passar pela guarda de
 * bloqueio. É consequência direta de alinhar pelo agregado (mesma decisão de negócio do parágrafo
 * acima: uma saída consome o saldo total do material, área física não é filial) e **não corrompe
 * saldo** — total do material e soma das linhas continuam consistentes —, mas é comportamento que
 * ninguém tinha escrito em lugar nenhum até agora. Documentado também em
 * `specs/modulo-almoxarifado/10-lotes-series-etiquetas/README.md`, seção "O saldo do lote é agregado
 * nas DUAS pontas".
 *
 * Devolve `{ ok: true }` ou `{ ok: false, disponivel }` com o saldo agregado real do lote — o
 * mesmo número que a tela mostra.
 */
const EPS = Q.QTD_FOLGA; // tolerância de ponto flutuante: quantidade é REAL no SQLite (Etapa 96: a mesma folga do helper)

/**
 * Etapa 67 (Fase 5): `quantidade_reservada` do material menos `?`, com a sobra de ponto flutuante
 * (<= EPS) virando ZERO. Dez consumos de 0,1 contra uma reserva de 1 deixavam 1,38e-16 reservado
 * no material e a reserva ATIVA com 1,1e-16 de saldo: lixo que segura disponivel e mantem uma
 * reserva zumbi. Usa TRES placeholders com o mesmo valor (a conta aparece tres vezes; eram dois ate a Etapa 96 Fase 5).
 *
 * Etapa 96 (Fase 5, R2): e o residuo de arredondamento que sobra quando a ULTIMA reserva ATIVA do material sai. Tres
 * reservas legadas de 1/3 (0.3333333333333333) contra um reservado de 1: cada liberacao subtrai o saldo arredondado
 * (0,333333) e o reservado, gravado arredondado, termina em 0,000001 sem reserva nenhuma — e a SAIDA de 1 com fisico
 * 1 era recusada ("Disponivel: 0.999999"). Antes da 96 a conta crua fechava em 5,5e-17 (<= EPS -> 0). Regra: sem
 * reserva ATIVA no material (o UPDATE da reserva vem ANTES deste), o que sobra abaixo de RESIDUO_RESERVADO e residuo
 * e vira 0. Descartados: (i) subtrair o saldo CRU da reserva — com o reservado arredondado a cada passo fecha em
 * 0,000001 do mesmo jeito (1 -> 0,666667 -> 0,333334 -> 6,7e-7 -> ROUND 0,000001); (ii) zerar sem limite quando nao
 * sobra ATIVA — o hold de `criarReserva` sobe o reservado ANTES do INSERT da reserva (sem transacao), e uma liberacao
 * concorrente zeraria esse hold inteiro; com o limite, o maximo que a corrida apaga e um hold < 0,0001; (iii)
 * recalcular o reservado pela soma das reservas a cada liberacao — a mesma corrida, com o hold inteiro.
 */
const RESIDUO_RESERVADO = 0.0001;
const RESERVADA_MENOS_SQL = Q.qtdSql(`CASE WHEN COALESCE(quantidade_reservada,0) - ? <= ${EPS} THEN 0
  WHEN COALESCE(quantidade_reservada,0) - ? < ${RESIDUO_RESERVADO} AND NOT EXISTS (SELECT 1 FROM reservas_material_almoxarifado rz
    WHERE rz.material_id = materiais_almoxarifado.id AND rz.status = 'ATIVA') THEN 0
  ELSE COALESCE(quantidade_reservada,0) - ? END`);

// Etapa 119 (C249, RN-01..RN-03): `aplicados` e o rastreador do CHAMADOR — cada linha entra nele logo depois do seu debito.
// Com o array local de antes, a falha no debito da 2a linha saia daqui sem o `return` e o catch amplo do motor nao sabia da
// 1a: lote em A 3 e B 3, saida de 5 com o 2o debito falhando -> 500, fisico 6, A 0 e B 3 (medido; a forma da C245/I-3). No
// `ok: false` o desfazer CONSOME o rastreador (a linha sai dele logo depois do credito de volta): sem falha ele volta vazio e o
// catch amplo nao credita em dobro; com falha no meio, o catch amplo credita so o que falta.
// Etapa 239 (C543, RN-239.02/.03): `bloqueadasPorUltimo` (a saida com lote SEM origem) poe as linhas de endereco bloqueado no fim da
// fila — o lote sai do endereco livre mesmo com a padrao bloqueada e com saldo do lote nela. Se as livres nao cobrem, segue nas bloqueadas
// (o efeito colateral da Etapa 6, mantido). Com origem informada a ordem e a de sempre. `ORDEM_LINHAS_DO_LOTE_SQL` e a mesma ordem que a
// validacao do motor le para achar o endereco de onde o lote comeca a sair (`enderecoDeOndeOLoteSai`).
const ORDEM_LINHAS_DO_LOTE_SQL = (bloqueadasPorUltimo) => `ORDER BY ${bloqueadasPorUltimo ? 'COALESCE(lc.bloqueada, 0) ASC, ' : ''}`
  + '(s.localizacao_id IS ?) DESC, s.quantidade DESC, s.id';
async function claimSaldoDoLote(db, materialId, loteId, locPreferida, quantidade, { aplicados = [], bloqueadasPorUltimo = false } = {}) {
  const linhas = await dbAll(db, `
    SELECT s.id, s.quantidade FROM estoque_saldo_almoxarifado s
    LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
    WHERE s.material_id = ? AND s.lote_id IS ? AND s.quantidade > 0
    ${ORDEM_LINHAS_DO_LOTE_SQL(bloqueadasPorUltimo)}`,
    [materialId, loteId, locPreferida || null]);

  let restante = quantidade;
  for (const linha of linhas) {
    if (restante <= EPS) break;
    const take = Math.min(restante, linha.quantidade);
    const claim = await dbGet(db, `UPDATE estoque_saldo_almoxarifado
      SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND quantidade >= ? ${Q.FOLGA_SQL}
      RETURNING id`, [take, linha.id, take]);
    // Não casou = outra saída concorrente levou o saldo desta linha entre o SELECT e o UPDATE.
    // Não é erro por si: segue para a próxima linha do lote e só falha se o total não fechar.
    if (!claim) continue;
    aplicados.push({ id: linha.id, quantidade: take });
    restante = Q.qtd(restante - take);
  }

  if (restante > EPS) {
    while (aplicados.length) {
      const a = aplicados[0];
      await dbRun(db, `UPDATE estoque_saldo_almoxarifado
        SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [a.quantidade, a.id]);
      aplicados.shift();
    }
    const total = await dbGet(db, `SELECT COALESCE(SUM(quantidade),0) as total
      FROM estoque_saldo_almoxarifado WHERE material_id = ? AND lote_id IS ?`, [materialId, loteId]);
    return { ok: false, disponivel: Q.qtd(total.total) };
  }
  return { ok: true }; // Etapa 119: as linhas ficam no rastreador do chamador (`aplicados`); `linhas` nao tinha mais leitor
}

/**
 * Etapa 51 (RN-01/02) — a saída SEM LOTE baixa os endereços que têm saldo.
 *
 * Antes, a saída sem lote debitava UMA linha — a da origem declarada, a da localização padrão ou a
 * `NULL` — sem guarda. A entrega de requisição (o fluxo principal) não manda origem: entrada de 100
 * em A e entrega de 100 deixavam **A:100 e NULL:−100** com o físico em 0. O endereço vazio aparecia
 * OCUPADO no mapa, e uma tela de "localizações vazias" o esconderia (sonda da Fase 0).
 *
 * Mesma regra que o motor já usa para lote (`claimSaldoDoLote`, "área física não é filial"): drena
 * as linhas SEM LOTE com saldo, a localização resolvida primeiro (a origem declarada ou a padrão),
 * depois as maiores. Só o que SOBRAR vai para a linha da localização resolvida (ou `NULL`), que
 * pode ficar negativa — é o "sem localização atribuída", no molde do "sem lote atribuído" das
 * Etapas 49/50. Linha de LOTE nunca é tocada aqui (B204: a entrega não escolhe lote).
 *
 * **Diferença deliberada do claim de lote — relê em vez de pular** (Fase 2 da etapa, sonda de
 * concorrência): no lote, um débito condicional que não casa vira RECUSA; aqui o resto seria
 * negativado em silêncio. Duas saídas simultâneas de 60 com A:100 davam A:40 e NULL:−60 — o
 * perdedor leu 100, falhou o débito e pulou a linha que ainda tinha 40. Agora, se o débito não
 * casar, relê a linha e tira o que houver nela.
 *
 * Devolve TODAS as linhas debitadas (inclusive a do resto), para as compensações da saída
 * (série recusada, INSERT do ledger falhando) devolverem exatamente o que foi tirado.
 *
 * Etapa 118 (Fase 5, revisor 1, I-3): `aplicados` e o rastreador do CHAMADOR — cada linha entra nele logo depois do seu
 * debito. Com o array local, a falha no debito da 2a linha saia daqui sem o `return`: o estorno de entrada voltava o fisico e
 * deixava a 1a linha debitada (fisico 7, soma das linhas 5; o estorno de novo divergia para sempre). A forma da C245.
 */
async function claimSaldoSemLote(db, materialId, locPreferida, quantidade, { aplicados = [] } = {}) {
  const linhas = await dbAll(db, `
    SELECT id FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND lote_id IS NULL AND quantidade > 0
    ORDER BY (localizacao_id IS ?) DESC, quantidade DESC, id`,
  [materialId, locPreferida || null]);

  let restante = quantidade;
  for (const linha of linhas) {
    if (restante <= EPS) break;
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const atual = await dbGet(db, 'SELECT quantidade FROM estoque_saldo_almoxarifado WHERE id = ?', [linha.id]);
      const disponivel = Number(atual?.quantidade) || 0;
      if (disponivel <= EPS) break;
      const take = Math.min(restante, disponivel);
      const claim = await dbGet(db, `UPDATE estoque_saldo_almoxarifado
        SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND quantidade >= ? ${Q.FOLGA_SQL}
        RETURNING id`, [take, linha.id, take]);
      if (claim) {
        aplicados.push({ id: linha.id, quantidade: take });
        restante = Q.qtd(restante - take);
        break;
      }
    }
  }

  if (restante > EPS) {
    const saldo = await getOrCreateSaldo(db, materialId, locPreferida, null);
    await dbRun(db, `UPDATE estoque_saldo_almoxarifado
      SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [restante, saldo.id]);
    aplicados.push({ id: saldo.id, quantidade: restante });
  }
  return aplicados;
}

/**
 * Etapa 51 (RN-04) — nenhum AJUSTE com localização deixa o físico negativo em material que não o
 * permite. O AJUSTE com localização grava o valor absoluto na linha e recalcula `quantidade_atual`
 * pela SOMA das linhas — e uma linha negativa "sem localização atribuída" (herança da saída antiga)
 * entrava nessa soma: A:0, B:20, NULL:−45 dava físico −25 num material sem negativo.
 *
 * **Absorve em vez de recusar** (Fase 2, CRITICAL): recusar travaria para sempre o material com
 * lote — entrada de 100 no lote L2 em A e entrega sem lote deixam A/L2:100 e NULL:−100, e a contagem
 * verdadeira "L2 em A = 0" seria barrada, sem outro caminho para zerar linha de lote. Então as
 * linhas SEM LOTE NEGATIVAS (a `NULL/NULL` primeiro, depois as mais negativas) sobem até o total dar
 * 0. Devolve o déficit que sobrar (> 0 = nem absorvendo tudo o total chega a 0 → o chamador recusa).
 */
async function absorverNegativosSemLote(db, materialId, { excluirId = null } = {}) {
  const tot = await dbGet(db, 'SELECT COALESCE(SUM(quantidade),0) as total FROM estoque_saldo_almoxarifado WHERE material_id = ?',
    [materialId]);
  let deficit = -(Number(tot.total) || 0);
  if (deficit <= EPS) return 0;
  const negativas = await dbAll(db, `SELECT id, quantidade FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND lote_id IS NULL AND quantidade < 0 AND id IS NOT ?
    ORDER BY (localizacao_id IS NULL) DESC, quantidade ASC, id`, [materialId, excluirId]);
  for (const n of negativas) {
    if (deficit <= EPS) break;
    const sobe = Math.min(deficit, -Number(n.quantidade));
    await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [sobe, n.id]);
    deficit -= sobe;
  }
  return deficit > EPS ? deficit : 0;
}

/**
 * Mantém a linha de saldo "sem localização explícita" (ou a da localização padrão do material,
 * se houver) coerente com `quantidade_atual` depois de um AJUSTE sem localização — que define o
 * total do material por um valor absoluto, sem dizer onde ele está.
 *
 * Antes do review round 3 desta task, esta função era no-op quando o material não tinha
 * `localizacao_padrao_id`, e também devolvia cedo quando já existia OUTRA linha de saldo
 * positiva — em vez de reconciliar, simplesmente não fazia nada. Como `syncMaterialTotals`
 * (chamada pelo AJUSTE-com-localização e pelo estorno de qualquer AJUSTE) recalcula
 * `quantidade_atual` pela SOMA de todas as linhas do material, uma linha desatualizada aqui fazia
 * essa soma ressuscitar quantidade já removida ou evaporar quantidade real assim que um
 * AJUSTE-com-localização rodasse depois — achado do review round 3, mesma classe do −8 original.
 *
 * Agora escreve o valor RESIDUAL na linha (localização padrão, ou `null` se não houver; lote
 * indicado por `loteId`, se houver): o total absoluto do material menos a soma de TODAS as
 * outras linhas conhecidas. Isso preserva quantidade já distribuída em localizações/lotes reais,
 * em vez de sobrescrever cegamente com o total inteiro.
 */
async function syncSaldoLocalizacaoPadrao(db, materialId, loteId = null, { drenar = false, drenadas = [], devolver = [], devolvidas = null } = {}) {
  const material = await getMaterial(db, materialId);
  const locKey = material.localizacao_padrao_id || null;
  const materialQty = material.quantidade_atual || 0;

  const saldo = await getOrCreateSaldo(db, materialId, locKey, loteId);
  const outras = await dbGet(db,
    'SELECT COALESCE(SUM(quantidade),0) as total FROM estoque_saldo_almoxarifado WHERE material_id = ? AND id != ?',
    [materialId, saldo.id]);
  let novaLinha = materialQty - (outras.total || 0);
  // Etapa 51 (RN-03): AJUSTE absoluto sem localização PARA BAIXO drena os endereços sem lote com
  // saldo antes de negativar a linha padrão/NULL — senão A30 e B20 ajustados para 5 davam A:30,
  // B:20, NULL:−45, e os dois endereços pareciam ocupados com o material quase zerado.
  // `drenar` só vem ligado do AJUSTE de ida: esta função também serve à reconciliação de estorno e
  // às compensações, e drenar ali mudaria caminhos que ninguém pediu (Fase 2, MINOR 5). Etapa 253: e do
  // estorno do AJUSTE sem localização COM lote (com o desfazer das linhas drenadas); sem lote, o estorno não drena.
  // Etapa 253 (C475, RN-253.11): com lote, drena as linhas positivas DO LOTE nos outros enderecos (o lote noutro endereco deixava a
  // linha padrao do lote negativa e o endereco dizendo o que nao tem) — as de endereco bloqueado por ultimo, como a saida do lote (Fase 2,
  // achado 6). Sem lote, a ordem e a consulta de sempre (Etapa 51). Devolve as linhas drenadas ([{ id, quantidade }]) para o desfazer
  // do estorno (Fase 2, achado 2) — no rastreador do chamador (`drenadas`), linha a linha, para uma falha no meio nao perder as ja drenadas.
  // Etapa 254 (Fase 2, achado 1): a caixa separada pode estar NA PROPRIA linha padrao (a entrada sem destino cai nela — o caso comum). Essa
  // linha so recebia o residuo (total - as outras) e nada era drenado enquanto ele ficasse >= 0: padrao A 4 separadas e B 3, ajuste para 4
  // -> A 1, B 3, a entrega recusada. Agora a linha padrao tem um PISO: a parte dela guardada pela caixa, ate o que ela tem agora (o ajuste
  // para cima nunca move nada entre prateleiras). Sem caixa, o piso e 0 e tudo fica como na Etapa 51.
  const atualLinha = Number(saldo.quantidade) || 0;
  // Etapa 256 (C549, RN-256.02..05): o estorno do AJUSTE sem localizacao devolve primeiro as linhas que o ajuste drenou (gravadas na
  // ida, `ajuste_linhas_drenadas_almoxarifado`), na ordem da drenagem, ate o drenado de cada uma — limitado ao que, sem a devolucao, iria
  // A MAIS para a linha padrao (o residuo menos o que ela tem agora): a devolucao nunca faz a padrao descer. Sem isto o residuo inteiro
  // caia na padrao: padrao A 4 separadas e B 3, ajuste para 4 (A 4, B 0), estorno -> A 7, B 0. A linha que e hoje a propria padrao
  // (o endereco padrao mudou) ou que nao existe mais e pulada (a parte dela fica no residuo). Cada devolucao entra no rastreador do
  // chamador (`devolvidas`, formato do `compensarLinhasClaim`: o desfazer SOMA a quantidade, aqui negativa) logo depois de aplicada.
  // Padrao NEGATIVA (legado, ou material que permite negativo — Fase 2, achado 3): o limite conta a padrao como 0, senao a devolucao a
  // mantinha negativa (P -2, residuo 3, 6 drenadas: devolvia 5 e P ficava -2; agora devolve 3 e P fica 0). Roda ANTES do drenar: depois
  // dela a padrao tem pelo menos o que tinha (ou 0), o piso nunca passa disso, e o drenar do estorno com lote nao reage a ela.
  const padraoAgora = Math.max(0, atualLinha);
  for (const d of devolver) {
    if (Number(d.id) === Number(saldo.id)) continue;
    const tira = Q.qtd(Math.min(Number(d.quantidade) || 0, novaLinha - padraoAgora));
    if (!(tira > EPS)) continue;
    const r = await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND material_id = ?`, [tira, d.id, materialId]);
    if (!r.changes) continue;
    if (devolvidas) devolvidas.push({ id: d.id, quantidade: -tira });
    novaLinha -= tira;
  }
  if (drenar && (novaLinha < -EPS || (locKey && novaLinha < atualLinha - EPS))) {
    // Etapa 253 (Fase 5, achado 1): duas passadas — primeiro so a parte de cada endereco que NAO esta guardada pela caixa viva de uma
    // requisicao (`parteGuardadaDeOutrasPorPar`, todas as requisicoes), depois o resto. Numa passada so, a maior linha (a da caixa
    // separada) era drenada e a entrega da requisicao era recusada com "a origem da separacao nao serve mais".
    // Etapa 254 (C548, RN-254.01..03): sem lote tambem — o par e (endereco, sem lote), chave "<loc>|" da mesma regua; a ordem dentro de
    // cada passada e a de sempre (Etapa 51). O separado COM lote num endereco nao protege a linha SEM lote dele (chave diferente). A 1a
    // passada vai ate o piso da linha padrao; a 2a (o que esta separado nas outras) so ate zero — o total manda.
    // eslint-disable-next-line global-require
    const guardadoPorPar = await require('./requisitionService').parteGuardadaDeOutrasPorPar(db, materialId, null);
    const chaveLote = loteId ? String(Number(loteId)) : '';
    const guardado = (locId) => (locId === null || locId === undefined ? 0
      : (guardadoPorPar.get(`${Number(locId)}|${chaveLote}`) || 0));
    const piso = Math.max(0, Math.min(guardado(locKey), atualLinha));
    if (novaLinha < piso - EPS) {
      const positivas = loteId
        ? await dbAll(db, `SELECT s.id, s.quantidade, s.localizacao_id FROM estoque_saldo_almoxarifado s
            LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
            WHERE s.material_id = ? AND s.lote_id = ? AND s.quantidade > 0 AND s.id != ?
            ORDER BY COALESCE(lc.bloqueada, 0) ASC, s.quantidade DESC, s.id`, [materialId, loteId, saldo.id])
        : await dbAll(db, `SELECT id, quantidade, localizacao_id FROM estoque_saldo_almoxarifado
            WHERE material_id = ? AND lote_id IS NULL AND quantidade > 0 AND id != ?
            ORDER BY quantidade DESC, id`, [materialId, saldo.id]);
      const restam = positivas.map((p) => ({ ...p, resta: Number(p.quantidade) }));
      const passadas = [
        { ate: piso, podeTirar: (p) => Math.max(0, p.resta - guardado(p.localizacao_id)) },
        { ate: 0, podeTirar: (p) => p.resta },
      ];
      for (const { ate, podeTirar } of passadas) {
        for (const p of restam) {
          if (novaLinha >= ate - EPS) break;
          const tira = Math.min(ate - novaLinha, podeTirar(p));
          if (!(tira > 0)) continue;
          await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [tira, p.id]);
          drenadas.push({ id: p.id, quantidade: tira });
          p.resta -= tira;
          novaLinha += tira;
        }
      }
    }
  }
  await dbRun(db,
    'UPDATE estoque_saldo_almoxarifado SET quantidade = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [Q.qtd(novaLinha), saldo.id]); // Etapa 96 (Fase 2, I4): calculada em JS, gravada absoluta
  return drenadas;
}

/**
 * Decide o que fazer quando o estorno de ENTRADA/SAIDA não achou a linha de saldo que ele queria
 * ajustar. **Este é o discriminador de verdade da reconciliação no estorno**, e o round 4 o errou:
 * ele usou "existe linha para ESTA chave?" e tratou todo miss como no-op. A pergunta certa é
 * **"o MATERIAL já tem alguma linha?"** — ou seja, ele já está sob o regime "a soma das linhas é a
 * verdade"?
 *
 *  - **Zero linhas** → material legado puro: `quantidade_atual` é a única fonte de verdade dele, e
 *    `syncMaterialTotals` nem toca em material sem linha. Não há nada para reconciliar, e criar
 *    linha aqui é exatamente o Critical que o round 4 fechou (linha negativa fantasma que inverte a
 *    primeira contagem). No-op, de propósito.
 *  - **Já tem linha** → o material está sob o regime da soma. Ignorar o estorno faria
 *    `quantidade_atual` desgarrar da soma, e a PRÓXIMA contagem por localização (que reconcilia
 *    pela soma) apagaria o estorno silenciosamente. O residual precisa aterrissar em algum lugar —
 *    e o lugar já existe: `syncSaldoLocalizacaoPadrao` grava `quantidade_atual − soma das outras
 *    linhas` na linha "sem localização explícita" (ou na da localização padrão).
 *
 * Por que o miss acontece mesmo em movimento NÃO legado (Critical do round 5): a chave do estorno
 * resolve `material.localizacao_padrao_id` **de hoje**, enquanto o forward escreveu a linha com o
 * padrão vigente **na época** do movimento. O gatilho é o próprio rollout da Etapa 6 — material sem
 * endereço recebe movimento e só depois ganha `localizacao_padrao_id` —, e também a simples troca
 * de endereço padrão. Nesse caso o `WHERE` erra uma linha que EXISTE, e o miss fica indistinguível
 * do caso legado olhando só a chave. Olhando o material, não fica: ele tem linha, então reconcilia.
 *
 * **O `COUNT(*)` conta linhas com `quantidade = 0`, e isso deixou de ser um problema no review
 * final da Etapa 6.** A objeção registrada como minor da Task 3 era concreta: `getOrCreateSaldo`
 * criava a linha ANTES do claim, então uma saída por lote RECUSADA deixava um `(loc, lote, 0)`
 * para trás e esse artefato tirava do no-op um material que era legado — a contagem seguinte
 * devolvia 130 onde a regra do cliente diz 40. A fonte foi fechada na raiz: a saída por lote
 * agora debita linhas existentes (`claimSaldoDoLote`) e não cria nenhuma. Não foi presumido —
 * `loteGuardasSaida.api.test.js` tem o caso "material legado continua no no-op do estorno depois
 * de uma saida RECUSADA", que mede o 40. A variante `AND quantidade != 0` continua **não** sendo
 * usada de propósito: ela tem o canto errado simétrico (um material contado e zerado de verdade
 * voltaria a ser tratado como legado).
 */
async function reconciliarEstornoSemLinha(db, materialId, loteId) {
  const linhas = await dbGet(db,
    'SELECT COUNT(*) as n FROM estoque_saldo_almoxarifado WHERE material_id = ?', [materialId]);
  if (!linhas || linhas.n === 0) return false;
  await syncSaldoLocalizacaoPadrao(db, materialId, loteId);
  return true;
}

function resolveLocalizacaoEntrada(material, destinoId) {
  return destinoId || material.localizacao_padrao_id || null;
}

function resolveLocalizacaoSaida(material, origemId) {
  return origemId || material.localizacao_padrao_id || null;
}

/**
 * Restrições de endereço (Etapa 2, Task 2): valida se uma localização pode participar de um
 * movimento no papel indicado ('origem'|'destino'), ANTES de qualquer efeito de saldo ser
 * aplicado (chamado pelo registrarMovimentacao antes das UPDATEs atômicas).
 * - bloqueada=1 rejeita sempre, independente do papel (não é possível nem tirar nem colocar
 *   material numa localização bloqueada).
 * - tipos_material_permitidos (JSON array de strings; NULL = sem restrição) só é avaliado no
 *   papel 'destino' — restringir por tipo faz sentido para "o que pode entrar aqui", não para
 *   "o que pode sair daqui" (uma localização pode ficar temporariamente com material fora da
 *   política vigente, ex.: política mudou depois que o material já estava lá).
 * localizacaoId ausente (null/undefined) é no-op: resolveLocalizacaoEntrada/Saida já retornam
 * null quando não há localização explícita nem localizacao_padrao_id no material.
 * NÃO é chamado por cancelarMovimentacao (estorno): reverter precisa sempre ser possível, mesmo
 * numa localização bloqueada depois do movimento original — ver comentário em cancelarMovimentacao.
 */
/**
 * Etapa 53 (RN-01) — a regra de "este endereço aceita este material neste papel", PURA e ÚNICA.
 * Devolve a mensagem de recusa (a MESMA literal que o motor sempre lançou) ou `null`. O motor
 * (`validarLocalizacaoParaMovimento`) e a sugestão de localização usam esta função, e por isso a
 * sugestão nunca propõe um endereço que o motor recusaria. Vale para os DOIS papéis: o bloqueio
 * recusa na origem também (Fase 2 da etapa — um predicado só de destino deixaria uma 2ª cópia).
 */
// Etapa 216 (RN-216.03): o tipo do material vem do cadastro de tipos pelo NOME (`Consumível`, e desde a 210 os textos sobem para
// maiusculo) e a restricao da localizacao guarda as CHAVES de `TIPOS_MATERIAL_ENUM` (`consumivel`, `componente_pneumatico`). A
// comparacao e dos dois lados normalizados: sem acento, sem caixa, espacos e hifens viram `_`. Quem ja casava continua casando.
function normalizarTipoMaterial(valor) {
  return String(valor == null ? '' : valor).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function motivoRecusaEndereco(loc, material, papel) {
  if (!loc) return null;
  if (loc.bloqueada) return `Localização ${loc.codigo} está bloqueada`;
  if (papel === 'destino' && loc.tipos_material_permitidos) {
    let permitidos;
    try {
      permitidos = JSON.parse(loc.tipos_material_permitidos);
    } catch (e) {
      permitidos = null; // JSON corrompido — defensivo: trata como sem restrição
    }
    // Lista vazia ([]) tem a MESMA semântica de NULL/ausente: "sem restrição" — não "nenhum tipo
    // permitido". A rota já normaliza [] para NULL na gravação, mas o helper trata o caso aqui
    // também (defesa em profundidade: dado escrito por outro caminho, ex. SQL direto/migração).
    if (Array.isArray(permitidos) && permitidos.length > 0
      && !permitidos.map(normalizarTipoMaterial).includes(normalizarTipoMaterial(material.tipo_material))) {
      return `Localização ${loc.codigo} não aceita o tipo de material '${material.tipo_material || ''}'`;
    }
  }
  return null;
}

/**
 * Etapa 68 (D2) — a chave da area especial de um ROTULO de tipo (`AREAS_ESPECIAIS`), ou null.
 */
function areaEspecialDe(tipo) {
  const a = tipo ? AREAS_ESPECIAIS[tipo] : null;
  return a ? a.chave : null;
}

/**
 * Etapa 68 (Fase 2) — a area EFETIVA de uma localizacao: o tipo proprio se for area, senao o do
 * ancestral MAIS PROXIMO que for area (o assistente grava 'Prateleira' nas posicoes de dentro da
 * area). `porId` e um Map id -> { id, parent_id, tipo }. Guarda de ciclo: parent_id e editavel por
 * SQL e um ciclo travaria a subida. Devolve { chave, localizacao_id } (a linha que da a area) ou null.
 *
 * Fase 5: ANCESTRAL INATIVO encerra a subida — uma area desativada nao da semantica a ninguem. Antes
 * o servidor subia para o pai inativo (o filho seguia "sucata" no aviso, na sugestao e na origem do
 * sucateamento) enquanto o Mapa, que so lista ativas, parava nele. A PROPRIA localizacao vale pelo
 * tipo mesmo inativa (o aviso-area de uma inativa responde normal — Etapa 54). `ativo` ausente no
 * Map (chamador antigo) conta como ativo.
 */
function resolverAreaEfetiva(porId, localizacaoId) {
  const vistos = new Set();
  let atual = porId.get(Number(localizacaoId));
  while (atual && !vistos.has(atual.id)) {
    vistos.add(atual.id);
    const chave = areaEspecialDe(atual.tipo);
    if (chave) return { chave, localizacao_id: atual.id };
    atual = atual.parent_id ? porId.get(Number(atual.parent_id)) : null;
    if (atual && atual.ativo !== undefined && Number(atual.ativo) !== 1) return null;
  }
  return null;
}

async function carregarArvoreLocalizacoes(db) {
  const linhas = await dbAll(db, 'SELECT id, parent_id, tipo, ativo FROM localizacoes_almoxarifado');
  return new Map(linhas.map((l) => [Number(l.id), l]));
}

/** Etapa 68: a chave da area efetiva de UMA localizacao (null se nao esta em area). */
async function areaEfetivaDaLocalizacao(db, localizacaoId) {
  const r = resolverAreaEfetiva(await carregarArvoreLocalizacoes(db), localizacaoId);
  return r ? r.chave : null;
}

/**
 * Etapa 68 (RN-04, D1) — a frase de AVISO de guardar `material` em `loc`, ou null. PURA, ao lado de
 * `motivoRecusaEndereco` e no mesmo formato, mas NUNCA vira recusa (licao B217: a entrada sem destino
 * cai na padrao). Apertar depois e trocar o aviso por `throw` aqui. `loc.area_especial` (chave da
 * area EFETIVA, ja resolvida pela arvore) vale sobre o tipo da propria linha; sem ele, usa o tipo.
 * MATERIAIS_CLIENTE so avisa material PROPRIO (sem material, nao da para saber o dono → null).
 */
function avisoAreaEspecial(loc, material) {
  if (!loc) return null;
  const chave = loc.area_especial !== undefined ? loc.area_especial : areaEspecialDe(loc.tipo);
  const c = loc.codigo;
  switch (chave) {
    case 'QUARENTENA':
      return `Localização ${c} é área de quarentena/inspeção, mas guardar aqui não retém o material — ele continua disponível. Para reter, use Inspeções ou o bloqueio.`;
    case 'EXPEDICAO':
      // Fase 2: sem "não daqui" — o "Sai de" da entrega pode ser a propria area.
      return `Localização ${c} é área de expedição, mas a requisição não usa este endereço — a entrega baixa da origem separada.`;
    case 'SUCATA':
      return `Localização ${c} é área de sucata, mas guardar aqui não sucateia — o material continua no estoque disponível até o sucateamento aprovado.`;
    case 'DEVOLUCOES':
      return `Localização ${c} é área de devoluções, mas guardar aqui não muda o estado do material — ele continua disponível.`;
    case 'MATERIAIS_CLIENTE':
      if (!material || material.proprietario_cliente_id) return null;
      return `Localização ${c} é área de materiais do cliente, e ${material.codigo} é material próprio.`;
    default:
      return null;
  }
}

/**
 * Etapa 54 (RN-01/RN-02) — o endereço INFORMADO no movimento tem de existir e, como destino, estar
 * ativo. Só o id EXPLÍCITO: a entrada sem destino que cai na padrão NÃO passa por aqui (Fase 2 —
 * recusar a padrão inativa travava recebimento, exclusão de requisição e retorno de terceiros, que
 * não têm campo de destino). A padrão inativa é impedida na origem: não se desativa localização que
 * é padrão de material ativo, e o cadastro não aceita padrão inativa (RN-04/RN-05).
 * `aceitaInativa`: o AJUSTE precisa conseguir zerar um endereço desativado (RN-03, checado no ramo).
 */
async function validarEnderecoExplicito(db, localizacaoId, papel, { aceitaInativa = false } = {}) {
  // Fase 5: 0 tambem e "nao informado" — o resto do motor (e o retalho, `localizacaoId || undefined`)
  // ja tratava 0 como ausente; so aqui ele virava "nao encontrada".
  if (localizacaoId === undefined || localizacaoId === null || localizacaoId === '' || Number(localizacaoId) === 0) return null;
  const loc = await dbGet(db, 'SELECT * FROM localizacoes_almoxarifado WHERE id = ?', [localizacaoId]);
  if (!loc) throw Object.assign(new Error(`Localização de ${papel} não encontrada`), { status: 400 });
  if (papel === 'destino' && !aceitaInativa && Number(loc.ativo) !== 1) {
    throw Object.assign(new Error(`Localização ${loc.codigo} está inativa`), { status: 400 });
  }
  return loc;
}

/**
 * Etapa 54 (RN-04): materiais ATIVOS que têm esta localização como padrão. Desativar uma delas
 * armaria a armadilha: a próxima entrada sem destino (recebimento, requisição excluída) cairia num
 * endereço que o mapa não mostra.
 */
async function materiaisComPadrao(db, localizacaoId) {
  return dbAll(db, `SELECT codigo FROM materiais_almoxarifado WHERE ativo = 1 AND localizacao_padrao_id = ?
    ORDER BY codigo`, [localizacaoId]);
}

/**
 * Etapa 56 (RN-02) — confirmação do endereço por leitura da etiqueta. Opcional: ausente, nada muda.
 * O texto lido é validado AQUI (e não só no Zod) porque `/transferencias` repassa o body cru.
 */
function normalizarCodigoLido(valor) {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== 'string') throw Object.assign(new Error('Endereço lido inválido'), { status: 400 });
  const s = valor.trim();
  if (!s) return null;
  if (s.length > 100) throw Object.assign(new Error('Endereço lido inválido'), { status: 400 });
  return s;
}

/** Compara o lido com o código da localização efetiva do papel; devolve o código DA LOCALIZAÇÃO. */
async function conferirLeitura(db, lido, localizacaoId, papel) {
  const loc = localizacaoId
    ? await dbGet(db, 'SELECT codigo FROM localizacoes_almoxarifado WHERE id = ?', [localizacaoId])
    : null;
  if (!loc) {
    throw Object.assign(new Error(`Endereço lido (${lido}), mas o movimento não tem localização de ${papel}`), { status: 400 });
  }
  if (String(loc.codigo).toLowerCase() !== lido.toLowerCase()) {
    throw Object.assign(new Error(
      `Endereço lido (${lido}) não confere com a localização de ${papel} (${loc.codigo}) — se a etiqueta é antiga, reimprima`,
    ), { status: 400 });
  }
  return loc.codigo;
}

async function validarLocalizacaoParaMovimento(db, localizacaoId, material, papel) {
  if (!localizacaoId) return;
  const loc = await dbGet(db, 'SELECT * FROM localizacoes_almoxarifado WHERE id = ?', [localizacaoId]);
  if (!loc) return; // localização inexistente: não é responsabilidade deste helper (FK/lookup trata em outro lugar)
  const recusa = motivoRecusaEndereco(loc, material, papel);
  if (recusa) throw Object.assign(new Error(recusa), { status: 400 });
}

// Etapa 265: "presente" e a regua de `seriesService` (STATUS_PRESENTES) — a serie bloqueada tambem ocupa a prateleira.
const SERIE_PRESENTE_SQL = "('EM_ESTOQUE','BLOQUEADA')";

/**
 * Etapa 265 (B1584 levada ao motor; RN-265.03, RN-265.10) — o endereco gravado nas series de uma prateleira so vale quando BATE com o
 * saldo dali: series PRESENTES do lote na prateleira <= saldo da linha (prateleira, lote). A transferencia de antes desta etapa movia o
 * saldo e deixava a serie (C76): com mais series presentes do que saldo, o registro nao diz onde a peca esta. So le; dentro da trava.
 */
async function registroDaPrateleiraBate(db, materialId, locId, loteId) {
  const linha = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) AS q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [materialId, locId, loteId == null ? null : loteId]);
  const n = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
    WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ? AND status IN ${SERIE_PRESENTE_SQL}`,
  [materialId, locId, loteId == null ? null : loteId]);
  return Number(n.n) <= Number(linha.q) + EPS;
}

/**
 * Etapa 265 (C76, RN-265.02/.03; B1624) — as series de uma TRANSFERENCIA, conferidas antes de qualquer efeito (dentro da trava do
 * material: o bloquear/desbloquear serie e a regularizacao pegam a mesma). Na ordem da lista, a recusa e a da primeira que falha.
 * Presente = em estoque ou bloqueada (mover a peca bloqueada para a quarentena e legitimo — decisao 8 da Etapa 7, a do lote). O lote da
 * serie tem de ser o da transferencia (sem lote so na sem lote). Endereco: na origem ou sem prateleira -> aceita; em outra prateleira
 * cujo registro bate com o saldo -> recusa; que nao bate (registro velho) -> aceita. Devolve [{ id, numero, anterior }].
 */
async function seriesDaTransferencia(db, materialId, serieIds, origemId, loteId, { controleLote = false } = {}) {
  if (new Set(serieIds).size !== serieIds.length) {
    throw Object.assign(new Error('Séries: a mesma série foi informada mais de uma vez') /* Etapa 386 (RN-386.01): citava a coluna */, { status: 400 });
  }
  const origem = await dbGet(db, 'SELECT codigo FROM localizacoes_almoxarifado WHERE id = ?', [origemId]);
  const codOrigem = origem ? origem.codigo : String(origemId);
  const loteDaTransf = loteId == null ? null : Number(loteId);
  const conferidas = [];
  for (const id of serieIds) {
    // eslint-disable-next-line no-await-in-loop
    const s = await dbGet(db, `SELECT s.id, s.numero, s.material_id, s.status, s.lote_id, s.localizacao_id, lt.codigo AS lote_codigo,
        lc.codigo AS loc_codigo
      FROM series_almoxarifado s LEFT JOIN lotes_almoxarifado lt ON lt.id = s.lote_id
      LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id WHERE s.id = ?`, [id]);
    if (!s) throw Object.assign(new Error(`serie id ${id} nao existe`), { status: 400 });
    if (Number(s.material_id) !== Number(materialId)) {
      throw Object.assign(new Error(`serie ${s.numero} nao pertence a este material`), { status: 400 });
    }
    if (!['EM_ESTOQUE', 'BLOQUEADA'].includes(s.status)) {
      throw Object.assign(new Error(`A série ${s.numero} não está no estoque (situação ${s.status}) — só a peça presente muda de prateleira`),
        { status: 400 });
    }
    const loteDaSerie = s.lote_id == null ? null : Number(s.lote_id);
    if (loteDaSerie !== loteDaTransf) {
      if (loteDaSerie == null) {
        // Fase 2 (menor): no material com controle de lote o lote em branco e recusado pelo `exigeLote` — a frase nao manda deixar em branco
        throw Object.assign(new Error(controleLote
          ? `A série ${s.numero} não tem lote, e o material exige lote na transferência — ela não muda de prateleira por aqui`
          : `A série ${s.numero} não tem lote — deixe o lote em branco na transferência`), { status: 400 });
      }
      const cod = s.lote_codigo || `#${loteDaSerie}`;
      throw Object.assign(new Error(`A série ${s.numero} é do lote ${cod} — escolha o lote ${cod} na transferência`), { status: 400 });
    }
    // eslint-disable-next-line no-await-in-loop
    if (s.localizacao_id != null && Number(s.localizacao_id) !== Number(origemId)
        && await registroDaPrateleiraBate(db, materialId, s.localizacao_id, loteDaSerie)) {
      const cod = s.loc_codigo || `#${s.localizacao_id}`;
      throw Object.assign(new Error(`A série ${s.numero} está na prateleira ${cod}, não na origem ${codOrigem} — marque as séries que `
        + `estão em ${codOrigem}`), { status: 400 });
    }
    conferidas.push({ id: Number(s.id), numero: s.numero, anterior: s.localizacao_id == null ? null : Number(s.localizacao_id) });
  }
  // Fase 5 (revisor 1, reproduzido): a serie aceita SEM estar registrada na origem (sem prateleira, ou registro velho de outra) so pode
  // ser uma peca da origem que nao tem serie registrada — no maximo `saldo da origem (no lote) − series presentes registradas na origem`.
  // Sem isto, PA com saldo 1 e S1 (bate) transferia S2 sem prateleira: PA ficava saldo 0 com S1 registrada (a divergencia ia para a origem).
  const foraDaOrigem = conferidas.filter((c) => c.anterior !== Number(origemId));
  if (foraDaOrigem.length) {
    const linha = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) AS q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [materialId, origemId, loteDaTransf]);
    const registradas = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
      WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ? AND status IN ${SERIE_PRESENTE_SQL}`, [materialId, origemId, loteDaTransf]);
    const semSerie = Math.max(0, Math.floor(Number(linha.q) - Number(registradas.n) + EPS));
    if (foraDaOrigem.length > semSerie) {
      throw Object.assign(new Error(`A série ${foraDaOrigem[semSerie].numero} não consta na prateleira ${codOrigem} — todas as peças de `
        + `${codOrigem} já têm série registrada; marque as séries que estão em ${codOrigem}`), { status: 400 });
    }
  }
  return conferidas;
}

/**
 * Etapa 265 (C545, RN-265.10/.11; B1626) — as fatias por PRATELEIRA DA SERIE da saida avulsa sem origem (a porta v2, `saidaPelaSerie`).
 * Devolve `[{ localizacao_id, codigo, saldo_id, n }]` (prateleiras na ordem em que aparecem nas series) ou null = o claim de sempre (a
 * padrao, depois a maior): alguma serie fora do estoque, de outro material, de outro lote que o da saida, ou sem prateleira; prateleira que
 * * nao existe ou que a saida nao pode usar (`motivoRecusaEndereco`, a mesma regra da origem); a linha (prateleira,
 * lote da saida) nao cobre as series dali; ou o registro dali nao bate com o saldo (B1584, `registroDaPrateleiraBate`). Molde:
 * `requisitionService.fatiasDaSerieSemLote` (Etapa 252), sem a guarda da separacao (B1626 c). So le; dentro da trava do material.
 */
async function fatiasDaSerieNaSaida(db, material, serieIds, loteId) {
  if (!serieIds.length || new Set(serieIds).size !== serieIds.length) return null;
  const loteDaSaida = loteId == null ? null : Number(loteId);
  const series = await dbAll(db, `SELECT id, localizacao_id, lote_id FROM series_almoxarifado
    WHERE material_id = ? AND status = 'EM_ESTOQUE' AND id IN (${serieIds.map(() => '?').join(',')})`, [material.id, ...serieIds]);
  if (series.length !== serieIds.length) return null;
  const porId = new Map(series.map((x) => [Number(x.id), x]));
  const grupos = new Map();
  for (const id of serieIds) {
    const x = porId.get(Number(id));
    if (!x || x.localizacao_id == null || (x.lote_id == null ? null : Number(x.lote_id)) !== loteDaSaida) return null;
    const loc = Number(x.localizacao_id);
    grupos.set(loc, (grupos.get(loc) || 0) + 1);
  }
  const fatias = [];
  for (const [loc, n] of grupos) {
    // eslint-disable-next-line no-await-in-loop
    const lc = await dbGet(db, 'SELECT * FROM localizacoes_almoxarifado WHERE id = ?', [loc]);
    if (!lc || motivoRecusaEndereco(lc, material, 'origem')) return null;
    // eslint-disable-next-line no-await-in-loop
    const linhas = await dbAll(db, `SELECT id, quantidade FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [material.id, loc, loteDaSaida]);
    if (linhas.length !== 1 || Number(linhas[0].quantidade) + EPS < n) return null;
    // eslint-disable-next-line no-await-in-loop
    if (!(await registroDaPrateleiraBate(db, material.id, loc, loteDaSaida))) return null;
    // Fase 5 (revisor 2, achado 1, reproduzido): a parte separada de uma requisicao COM ORIGEM nesta prateleira (e lote) e de quem
    // separou — a premissa "a peca escolhida esta ali" falha quando a unica peca da prateleira foi para a caixa (B 1 separada de B; a
    // Saida de S3 levava B a 0 e a entrega recusava "a origem da separacao (B) nao serve mais"). O saldo menos a parte guardada tem de
    // cobrir as series dali; senao, como antes. A regua da parte (`parteOrigemSql`) e da caixa viva (`STATUS_COM_CAIXA`) da Etapa 196/198.
    // eslint-disable-next-line global-require
    const { parteOrigemSql, itensEPartesSql } = require('./requisitionService'); // lazy: requisitionService requer este modulo
    // eslint-disable-next-line global-require
    const { STATUS_COM_CAIXA } = require('./requisitionStateMachine');
    // eslint-disable-next-line no-await-in-loop
    const guardada = await dbGet(db, `SELECT COALESCE(SUM(${parteOrigemSql('ir')}), 0) AS q
      FROM ${itensEPartesSql()} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
      WHERE ir.material_id = ? AND ir.origem_separacao_id = ? AND ir.lote_separacao_id IS ?
        AND COALESCE(r.ativo, 1) = 1 AND r.status IN (${STATUS_COM_CAIXA.map(() => '?').join(',')})`,
    [material.id, loc, loteDaSaida, ...STATUS_COM_CAIXA]);
    // Etapa 366 (D (284) 2, B1808): `itensEPartesSql` — a parte guardada inclui as OUTRAS prateleiras das caixas (Etapa 270/284); antes so a
    // origem: a serie B1 saia de B com as 2 de B separadas por R1 como outra prateleira (B ia a 1).
    if (Number(linhas[0].quantidade) - Number(guardada.q) + EPS < n) return null;
    fatias.push({ localizacao_id: loc, codigo: lc.codigo, saldo_id: Number(linhas[0].id), n });
  }
  return fatias;
}

/**
 * Etapa 239 (C543, RN-239.01) — a saida COM LOTE e SEM ORIGEM (material sem negativo) confere o bloqueio no endereco de onde o lote
 * comeca a sair, nao na localizacao padrao: a primeira linha do lote com saldo na ordem do claim com as bloqueadas por ultimo. Se ela esta
 * em endereco bloqueado, o lote so tem saldo em endereco bloqueado -> a recusa de sempre ("Localizacao X esta bloqueada") com o codigo do
 * endereco do lote. Lote sem saldo: nada a conferir (a recusa e a do saldo, mais adiante). Antes a validacao olhava a padrao: com ela
 * bloqueada, o lote guardado em outro endereco livre era recusado; com ela livre, o lote guardado so num endereco bloqueado saia dele.
 * Le dentro da trava do material (o motor inteiro roda nela); o `bloqueada` da localizacao nao e protegido pela trava (como a origem).
 */
async function validarEnderecoDoLoteNaSaida(db, materialId, loteId, locPreferida) {
  const primeira = await dbGet(db, `SELECT lc.codigo, COALESCE(lc.bloqueada, 0) as bloqueada FROM estoque_saldo_almoxarifado s
    LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
    WHERE s.material_id = ? AND s.lote_id = ? AND s.quantidade > ${EPS}
    ${ORDEM_LINHAS_DO_LOTE_SQL(true)} LIMIT 1`, [materialId, loteId, locPreferida || null]);
  if (primeira && Number(primeira.bloqueada) === 1) {
    throw Object.assign(new Error(`Localização ${primeira.codigo} está bloqueada`), { status: 400 });
  }
}

/**
 * Etapa 53 (RN-02) — sugestão de localização para uma ENTRADA. Só oferece: quem decide é o motor.
 * `padrao` diz se a localização padrão recebe o material — se não recebe, a entrada SEM destino é
 * recusada pelo motor, e a tela precisa avisar (Fase 2: a RN-04 do desenho dizia o contrário).
 * `sugestoes`, sem repetição e só endereços ATIVOS, de almoxarifado ativo, que a regra aceita:
 *   1. PADRAO — a padrão;
 *   2. JA_TEM_O_MATERIAL — onde o material já tem saldo, maiores primeiro (consolidar);
 *   3. VAZIA_COMPATIVEL — vazias pela régua da Etapa 52, SEM filho ativo (contêiner não é vaga),
 *      no máximo 5, as do almoxarifado da padrão primeiro.
 */
async function sugerirLocalizacaoEntrada(db, materialId) {
  const material = await getMaterial(db, materialId);
  if (!material) throw Object.assign(new Error('Material não encontrado'), { status: 404 });
  if (!material.ativo) throw Object.assign(new Error('Material inativo não pode ser movimentado'), { status: 400 });

  const LOC_SQL = `SELECT l.*, a.ativo as almoxarifado_ativo, a.codigo as almoxarifado_codigo, p.codigo as parent_codigo,
      COALESCE(a.codigo || ' / ', '') || COALESCE(NULLIF(l.setor, '') || ' / ', '')
        || COALESCE(p.codigo || ' / ', '') || l.codigo as endereco_completo,
      EXISTS (SELECT 1 FROM localizacoes_almoxarifado f WHERE f.parent_id = l.id AND f.ativo = 1) as tem_filho_ativo
    FROM localizacoes_almoxarifado l
    LEFT JOIN almoxarifados a ON l.almoxarifado_id = a.id
    LEFT JOIN localizacoes_almoxarifado p ON l.parent_id = p.id`;
  // Um endereço é SUGERÍVEL quando está ativo, num almoxarifado ativo, não é contêiner (pai com filho
  // ativo) e a regra do motor o aceita. Fase 5: o filtro de "pai" só valia para as vazias — um pai
  // com saldo, ou uma padrão que é pai, eram sugeridos. Agora vale para os três caminhos.
  const sugerivel = (loc) => loc && Number(loc.ativo) === 1 && loc.almoxarifado_ativo !== 0
    && !Number(loc.tem_filho_ativo) && !motivoRecusaEndereco(loc, material, 'destino');
  // Etapa 68 (D5, RN-06/RN-07): "ja tem" e "vazia" nao propoem AREA ESPECIAL (efetiva, pela arvore)
  // como vaga comum — uma compra ia para a quarentena vazia. Excecao: area de materiais do cliente
  // para material DE CLIENTE. A PADRAO nao passa por aqui (cadastro explicito, continua sugerida):
  // `sugerivel` fica separado por caminho (Fase 2). Muda o CONJUNTO, nao o formato da Etapa 53.
  const arvore = await carregarArvoreLocalizacoes(db);
  const ehDeCliente = !!material.proprietario_cliente_id;
  const areaDe = (loc) => { const a = resolverAreaEfetiva(arvore, loc.id); return a ? a.chave : null; };
  const vagaComum = (loc) => {
    const area = areaDe(loc);
    return !area || (area === 'MATERIAIS_CLIENTE' && ehDeCliente);
  };
  const sugerivelComoVaga = (loc) => sugerivel(loc) && vagaComum(loc);

  let padrao = null;
  const sugestoes = [];
  const vistos = new Set();
  const incluir = (loc, motivo, quantidade = 0) => {
    if (vistos.has(loc.id)) return;
    vistos.add(loc.id);
    sugestoes.push({
      localizacao_id: loc.id, codigo: loc.codigo, endereco_completo: loc.endereco_completo,
      motivo, quantidade_no_endereco: quantidade,
    });
  };

  if (material.localizacao_padrao_id) {
    const loc = await dbGet(db, `${LOC_SQL} WHERE l.id = ?`, [material.localizacao_padrao_id]);
    if (loc) {
      const recusa = motivoRecusaEndereco(loc, material, 'destino');
      // Fase 5 (I-2): a padrão INATIVA (ou de almoxarifado inativo) não é recusada pelo motor — a
      // entrada sem destino cai nela sem aviso (defeito do motor, letra C). A tela avisa por `inativa`.
      const inativa = Number(loc.ativo) !== 1 || loc.almoxarifado_ativo === 0;
      padrao = { localizacao_id: loc.id, codigo: loc.codigo, recusa, inativa };
      if (sugerivel(loc)) {
        const q = await dbGet(db, `SELECT COALESCE(SUM(quantidade),0) q FROM estoque_saldo_almoxarifado
          WHERE material_id = ? AND localizacao_id = ?`, [materialId, loc.id]);
        incluir(loc, 'PADRAO', Number(q.q) || 0);
      }
    }
  }

  // A quantidade vem do próprio JOIN (sem N+1), e no máximo 10 posições (Fase 5, M-4).
  const comSaldo = await dbAll(db, `${LOC_SQL.replace('FROM localizacoes_almoxarifado l', ', sd.q as q_material FROM localizacoes_almoxarifado l')}
    JOIN (SELECT localizacao_id, SUM(quantidade) q FROM estoque_saldo_almoxarifado
          WHERE material_id = ? AND localizacao_id IS NOT NULL GROUP BY localizacao_id HAVING SUM(quantidade) > 0) sd
      ON sd.localizacao_id = l.id
    ORDER BY sd.q DESC, l.id`, [materialId]);
  let jaTem = 0;
  for (const loc of comSaldo) {
    if (jaTem >= 10) break;
    if (sugerivelComoVaga(loc) && !vistos.has(loc.id)) { incluir(loc, 'JA_TEM_O_MATERIAL', Number(loc.q_material) || 0); jaTem += 1; }
  }

  const almoxPadrao = padrao
    ? (await dbGet(db, 'SELECT almoxarifado_id FROM localizacoes_almoxarifado WHERE id = ?', [padrao.localizacao_id]))?.almoxarifado_id
    : null;
  // Fase 5 (M-2): endereço com saldo NEGATIVO deste material não é "vazio" — o rótulo enganaria.
  const negativos = new Set((await dbAll(db, `SELECT localizacao_id FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id IS NOT NULL GROUP BY localizacao_id HAVING SUM(quantidade) < 0`,
  [materialId])).map((r) => r.localizacao_id));
  const idsVazias = (await listarLocalizacoesVazias(db)).map((l) => l.id)
    .filter((id) => !vistos.has(id) && !negativos.has(id));
  const candidatas = [];
  for (const id of idsVazias) {
    const loc = await dbGet(db, `${LOC_SQL} WHERE l.id = ?`, [id]);
    if (sugerivelComoVaga(loc)) candidatas.push(loc);
  }
  // Fase 5 (M-3): só ordena pelo almoxarifado da padrão quando HÁ padrão — sem ela, `null === null`
  // jogava para o topo as vazias sem almoxarifado.
  // Etapa 68 (RN-07): UMA ordenação por chave composta — área de cliente primeiro (só chega aqui para
  // material de cliente), depois o almoxarifado da padrão. Dois `sort` em cadeia desfariam um ao outro.
  const peso = (loc) => [
    areaDe(loc) === 'MATERIAIS_CLIENTE' ? 1 : 0,
    almoxPadrao != null && loc.almoxarifado_id === almoxPadrao ? 1 : 0,
  ];
  candidatas.sort((a, b) => {
    const pa = peso(a); const pb = peso(b);
    return (pb[0] - pa[0]) || (pb[1] - pa[1]);
  });
  for (const loc of candidatas.slice(0, 5)) incluir(loc, 'VAZIA_COMPATIVEL', 0);

  return { padrao, sugestoes };
}

// `quantidade_reservada` SAIU deste mapa no review final da Etapa 6. A Task 2 removeu a coluna de
// `estoque_saldo_almoxarifado` (nunca teve escritor) e este SQL passou a devolver `0 as reservado`
// fixo — um numero que so podia ser zero, alimentando um mostrador "Reservado" na tela do mapa
// (`MapaLocalizacoesAlmoxarifado.js`) que mentia por construcao. Retencao NAO existe por
// localizacao: mora em `materiais_almoxarifado` (por material) ou no lote inteiro (por status).
// Devolver o campo zerado era pior do que nao devolver — sugeria uma dimensao que o sistema nao
// modela. Este mapa e so por localizacao fisica.
/**
 * Etapa 52 (RN-01): a REGRA UNICA de ocupacao de localizacao - uma linha (loc_id, material_id, qty)
 * por material que ocupa um endereco: as linhas de saldo COM endereco e quantidade > 0, mais o
 * FALLBACK do legado (material ativo com padrao e fisico > 0 e nenhuma linha enderecada positiva
 * ocupa a padrao). Usada pelo mapa, pela lista de localizacoes vazias e pela guarda de apagar/
 * desativar localizacao - antes eram tres reguas, e a lista dava como vazia o que o mapa mostrava
 * com 40 (S8 da Fase 0 da Etapa 51), e o DELETE apagava localizacao ocupada so pelo legado.
 */
const OCUPACAO_SQL = `
      SELECT localizacao_id as loc_id, material_id, quantidade as qty
      FROM estoque_saldo_almoxarifado
      WHERE localizacao_id IS NOT NULL AND quantidade > 0
      UNION ALL
      -- Fallback "material sem enderecamento": mostra o total do material na sua localizacao
      -- padrao enquanto o saldo dele nao estiver quebrado por endereco. O localizacao_id IS NOT
      -- NULL na condicao (achado do review round 4, Etapa 6 Task 3): a linha (NULL, ...) e
      -- justamente saldo SEM endereco — conta-la como "ja tem endereco" derrubava este fallback e
      -- o material sumia do mapa (nem aparece no ramo de cima, que filtra localizacao_id IS NOT
      -- NULL). O relatorio materiais-sem-endereco (routes/almoxarifado/extended.js) ja usava essa
      -- mesma qualificacao. Sem duplicar: quando ha linha COM endereco, o ramo de cima conta e
      -- este fallback nao dispara.
      -- Etapa 8, Task 1, classe C: este ramo soma OCUPACAO FISICA por localizacao e por isso
      -- NAO filtra o dono. A chapa do cliente ocupa a prateleira de verdade; esconde-la faria o
      -- mapa mentir sobre espaco livre. O segundo subselect deste mesmo SQL (contadores de
      -- baixo_minimo/critico) filtra, porque mede REPOSICAO. Os dois discordam porque medem
      -- coisas diferentes — nao "uniformizar".
      SELECT m.localizacao_padrao_id, m.id, m.quantidade_atual
      FROM materiais_almoxarifado m
      WHERE m.ativo = 1 AND m.localizacao_padrao_id IS NOT NULL AND m.quantidade_atual > 0
        AND NOT EXISTS (
          SELECT 1 FROM estoque_saldo_almoxarifado s
          WHERE s.material_id = m.id AND s.localizacao_id IS NOT NULL AND s.quantidade > 0
        )
`;

const MAPA_LOCALIZACOES_SQL = `
  SELECT l.*,
    COALESCE(s.qtd_itens, 0) as qtd_itens,
    COALESCE(s.quantidade_total, 0) as quantidade_total,
    COALESCE(m.itens_baixo_minimo, 0) as itens_baixo_minimo,
    COALESCE(m.itens_criticos, 0) as itens_criticos
  FROM localizacoes_almoxarifado l
  LEFT JOIN (
    SELECT loc_id,
      COUNT(DISTINCT material_id) as qtd_itens,
      SUM(qty) as quantidade_total
    FROM (
      ${OCUPACAO_SQL}
    ) combined
    GROUP BY loc_id
  ) s ON s.loc_id = l.id
  LEFT JOIN (
    SELECT loc_id,
      SUM(CASE WHEN qty > 0 AND qty_min > 0 AND qty <= qty_min THEN 1 ELSE 0 END) as itens_baixo_minimo,
      SUM(CASE WHEN qty <= 0 AND qty_min > 0 THEN 1 ELSE 0 END) as itens_criticos
    FROM (
      SELECT m.localizacao_padrao_id as loc_id,
        COALESCE((
          SELECT SUM(s.quantidade) FROM estoque_saldo_almoxarifado s
          WHERE s.material_id = m.id AND s.localizacao_id = m.localizacao_padrao_id AND s.quantidade > 0
        ),
        -- mesmo fallback (e mesmo localizacao_id IS NOT NULL) do bloco de cima: sem isto, um
        -- material com saldo so na linha sem endereco entrava aqui com qty = 0 e era contado como
        -- item CRITICO da sua localizacao padrao, tendo estoque.
        CASE WHEN NOT EXISTS (
          SELECT 1 FROM estoque_saldo_almoxarifado s2
          WHERE s2.material_id = m.id AND s2.localizacao_id IS NOT NULL AND s2.quantidade > 0
        ) THEN m.quantidade_atual ELSE 0 END) as qty,
        m.quantidade_minima as qty_min
      FROM materiais_almoxarifado m
      WHERE m.ativo = 1 AND m.localizacao_padrao_id IS NOT NULL
        -- Etapa 8, Task 1, classe A: este subselect conta REPOSICAO (abaixo do minimo /
        -- critico), nao ocupacao fisica. O subselect de cima (soma de quantidade por
        -- localizacao) NAO filtra o dono de proposito — ver a nota la. Nao "uniformizar".
        AND m.proprietario_cliente_id IS NULL
    ) mat_loc
    GROUP BY loc_id
  ) m ON m.loc_id = l.id
  WHERE l.ativo = 1
  ORDER BY l.setor, l.parent_id, l.subgrupo, l.codigo`;

async function consultarMapaLocalizacoes(db) {
  return dbAll(db, MAPA_LOCALIZACOES_SQL);
}

/**
 * Etapa 52 (RN-01/03): localizações ATIVAS vazias pela mesma régua do mapa (`OCUPACAO_SQL`) —
 * nenhuma localização pode estar ocupada no mapa e vazia aqui, nem o contrário.
 * O endereço é montado no SELECT (a varredura do registro de relatórios confere as colunas contra o
 * SQL real): almoxarifado / setor / pai / código, pulando as partes vazias, como a rota montava em JS.
 * `sub_ocupadas` conta os FILHOS ativos ocupados: o pai sem saldo direto aparece (o invariante com o
 * mapa exige), e a coluna diz que ele é um contêiner.
 */
async function listarLocalizacoesVazias(db) {
  return dbAll(db, `
    SELECT l.*, a.codigo as almoxarifado_codigo, p.codigo as parent_codigo,
      COALESCE(a.codigo || ' / ', '') || COALESCE(NULLIF(l.setor, '') || ' / ', '')
        || COALESCE(p.codigo || ' / ', '') || l.codigo as endereco_completo,
      (SELECT COUNT(*) FROM localizacoes_almoxarifado f
        WHERE f.parent_id = l.id AND f.ativo = 1
          AND EXISTS (SELECT 1 FROM (${OCUPACAO_SQL}) oc WHERE oc.loc_id = f.id)) as sub_ocupadas
    FROM localizacoes_almoxarifado l
    LEFT JOIN almoxarifados a ON l.almoxarifado_id = a.id
    LEFT JOIN localizacoes_almoxarifado p ON l.parent_id = p.id
    WHERE l.ativo = 1
      AND NOT EXISTS (SELECT 1 FROM (${OCUPACAO_SQL}) oc WHERE oc.loc_id = l.id)
    ORDER BY l.setor, l.parent_id, l.subgrupo, l.codigo`);
}

/**
 * Etapa 52 (RN-04): quantos materiais ocupam a localização, pela régua única. O DELETE e o PUT que
 * desativa localização usam isto — antes o DELETE olhava só `quantidade != 0` e apagava
 * localização ocupada só pelo legado (40 unidades ficavam invisíveis em todas as telas).
 */
async function contarOcupacaoLocalizacao(db, localizacaoId) {
  const r = await dbGet(db, `SELECT COUNT(DISTINCT material_id) as n FROM (${OCUPACAO_SQL}) oc WHERE oc.loc_id = ?`,
    [localizacaoId]);
  return Number(r?.n) || 0;
}

/**
 * `opcoes` é o 4º argumento de propósito, e NÃO vem do body — mesma razão documentada em
 * `criarReserva`: as rotas de movimentação repassam `req.body` inteiro como `params`
 * (`routes/almoxarifado/extended.js`, `POST /movimentacoes/v2`), então qualquer chave lida de
 * `params` é forjável pelo cliente. Uma exigência de lote que o próprio cliente pudesse desligar
 * mandando `exigeLote: false` no JSON não seria exigência nenhuma.
 *
 *  - `opcoes.exigeLote`: **este chamador está num caminho onde o operador tem como informar o
 *    lote.** Ver a nota da guarda de `controle_lote`, mais abaixo, para por que a exigência é
 *    declarada pelo chamador e não deduzida pelo motor.
 */
/**
 * Etapa 97 (T1, B491/B493) — a regua das portas avulsas: o livre de caixa e a caixa do material, lidos num SELECT so.
 * `fisico` e para a regra da flag (B498 invertida na Fase 2): com `permite_saldo_negativo` a saida dispensa reserva e
 * retencoes, nunca a caixa — o limite e `fisico - caixa`.
 */
async function lerReguaDaCaixa(db, materialId) {
  const r = await dbGet(db, `SELECT ${caixaSql.livreDeCaixaSql()} AS livre,
      ${caixaSql.caixaSemReservaSql('materiais_almoxarifado.id')} AS caixa, quantidade_atual AS fisico
    FROM materiais_almoxarifado WHERE id = ?`, [materialId]);
  return { livre: Number(r && r.livre) || 0, caixa: Q.qtd(Number(r && r.caixa) || 0), fisico: Number(r && r.fisico) || 0 };
}
const temCaixa = (regua) => !!regua && regua.caixa > Q.QTD_FOLGA;
function livreParaSaida(regua, permiteNegativo) {
  return permiteNegativo ? Q.qtd(regua.fisico - regua.caixa) : regua.livre;
}
/** O numero que a recusa mostra: nunca negativo (legado com caixa maior que o disponivel). */
const livreMostrado = (n) => Q.qtd(Math.max(0, Number(n) || 0));
/**
 * Etapa 221 (B1470) — o que o saldo de lote impedido cortou do numero `base` que a recusa da reserva manual mostra:
 * min(impedido, max(0, base)). 0 sem controle de lote ou sem lote impedido. `hojeISO` e o MESMO do `hold` (Fase 2: a meia-noite
 * entre os dois, o lote vencido contaria num e nao no outro, e a frase desmentiria a recusa).
 */
async function impedidoCortado(db, materialId, base, hojeISO) {
  const r = await dbGet(db, `SELECT ${loteImpedido.loteImpedidoSql('lim_mc', hojeISO)} AS imp FROM materiais_almoxarifado lim_mc WHERE lim_mc.id = ?`,
    [materialId]);
  const imp = Math.max(0, Number(r && r.imp) || 0);
  return Q.qtd(Math.min(imp, Math.max(0, Number(base) || 0)));
}
async function sufixoDaCaixa(db, materialId, unidade) {
  return caixaSql.sufixoCaixa(await caixaSql.lerCaixa(db, materialId), unidade);
}
/**
 * Etapa 97 (T1) — a guarda da saida pelo livre de caixa, para o `WHERE` de um UPDATE de tabela unica. Placeholders:
 * [permiteNegativo ? 1 : 0, quantidade, quantidade]. Com a flag: sem caixa passa (como sempre — o fisico pode ficar
 * negativo) ou `fisico - caixa >= q`; sem a flag: `livre de caixa >= q`. Material sem caixa = a regua de antes.
 */
function guardaSaidaPelaCaixaSql() {
  const cx = caixaSql.caixaSemReservaSql('materiais_almoxarifado.id');
  return `((? = 1 AND (${cx} <= ${Q.QTD_FOLGA} OR ${Q.qtdSql(`quantidade_atual - ${cx}`)} >= ? ${Q.FOLGA_SQL}))
        OR ${caixaSql.livreDeCaixaSql()} >= ? ${Q.FOLGA_SQL})`;
}

/**
 * A guarda do LOTE numa saida (status e vencimento). Ate a Etapa 233 era o corpo do ramo `tiposSaida` de registrarMovimentacao e so
 * valia para o lote informado; a 233 (B1527) a extraiu para valer tambem para o lote das series quando a saida manual vem com o lote em
 * branco. As mensagens sao as de sempre (as telas e os testes as citam).
 */
function checarLoteNaSaida(lote, tipo) {
  const lotService = require('./lotService'); // tardio, como em registrarMovimentacaoSemTrava (ciclo de require)
  if (lote.status !== 'ATIVO') {
    throw Object.assign(
      new Error(`Lote ${lote.codigo} esta ${String(lote.status || '').toLowerCase()} e nao pode ser utilizado`),
      { status: 400 });
  }
  // Vencimento bloqueia consumo normal, mas NAO pode bloquear o proprio descarte do lote
  // vencido — SUCATA/PERDA/AJUSTE_NEGATIVO sao como o vencido SAI do sistema. Sem esta
  // isencao, um lote vencido ficava PRESO para sempre: nao pode sair como consumo (correto),
  // mas tambem nao podia ser baixado como perda nem corrigido (bug, achado do review round 1).
  // A guarda de STATUS acima continua valendo para descarte tambem, de proposito: um lote
  // BLOQUEADO/REPROVADO ainda precisa passar pelo fluxo de mudanca de status (com
  // justificativa) antes de qualquer saida, inclusive descarte.
  //
  // Task 3b (achado do review): a guarda tambem respeita lotService.vencimentoLiberado — o
  // cliente decidiu no design que vencido usa via liberacao com justificativa, reaproveitando
  // o fluxo de bloqueio/desbloqueio (lotService.liberarVencimento). A liberacao NAO desvence o
  // lote (isVencido continua true); so destrava a saida de consumo. Por isso a checagem de
  // STATUS roda ANTES desta: um lote bloqueado E vencido, mesmo com vencimento liberado,
  // precisa falhar por bloqueio (mensagem certa), nao por vencimento (mensagem que mandaria o
  // operador liberar de novo algo que ja esta liberado).
  // Etapa 8b: PERDA_TERCEIRO/CONSUMO_TERCEIRO tambem sao descarte — lote vencido perdido no
  // galvanizador tem de poder ser baixado, pelo mesmo motivo do resto da lista (senao o lote
  // fica PRESO: nao pode sair como consumo, e tambem nao pode ser encerrado).
  // Etapa 45: DEVOLUCAO_FORNECEDOR entra pelo MESMO motivo, e o caso e mais comum que os
  // outros — lote vencido e uma das razoes tipicas de devolver ao fornecedor. Sem ele o lote
  // ficaria PRESO: nao sai para consumo por estar vencido, e nao pode voltar para quem o
  // entregou. ⚠️ A guarda de STATUS do lote continua valendo (ela roda antes desta): lote
  // REPROVADO nao sai nem por aqui, e isso e deliberado — reabilitar o lote e outro gesto.
  const tiposDescarte = ['SUCATA', 'PERDA', 'AJUSTE_NEGATIVO', 'PERDA_TERCEIRO', 'CONSUMO_TERCEIRO',
    'DEVOLUCAO_FORNECEDOR'];
  if (!tiposDescarte.includes(tipo) && lotService.isVencido(lote) && !lotService.vencimentoLiberado(lote)) {
    throw Object.assign(
      new Error(`Lote ${lote.codigo} vencido em ${lote.data_validade} nao pode sair para consumo. `
        + 'Libere o vencimento do lote (PUT /api/almoxarifado/lotes/:id/liberar-vencimento) com justificativa, '
        + 'ou baixe por SUCATA/PERDA ou corrija por AJUSTE.'),
      { status: 400 });
  }
}

/**
 * Etapa 97 (T1, B494; forma da Fase 2, B-1) — o motor sob a trava por material. Chamado FORA de uma secao que segura o
 * material (a porta avulsa: v2, v1, retalho, devolucao, remessa, inventario...), pega a trava e espera a separacao, a
 * entrega e a aprovacao do mesmo material (s4b da Fase 0: solto 10/10 ERRADO, sob a trava 0/10). Dentro de uma secao
 * que ja segura o material (a entrega, a aprovacao, a nota, a inspecao) roda direto — a trava nao e reentrante. Ver
 * `travaPorMaterial.naTravaDoMaterial`. O corpo e o de sempre, em `registrarMovimentacaoSemTrava` (exportado SO para os
 * testes de corrida do claim — Fase 2, I-3; nenhum servico o chama).
 */
async function registrarMovimentacao(db, user, params, opcoes = {}) {
  return trava.naTravaDoMaterial(params && params.material_id,
    () => registrarMovimentacaoSemTrava(db, user, params, opcoes));
}

async function registrarMovimentacaoSemTrava(db, user, params, opcoes = {}) {
  // Etapa 66 (RN-05/RN-06): o motivo do CADASTRO (`motivo_id`) e resolvido AQUI, antes da
  // desestruturacao — ele reescreve `motivo` e `justificativa`, que a regra "exige justificativa",
  // o livro, a auditoria e a fila leem abaixo. Recusa (formato, "os dois", inexistente, inativo,
  // nao serve ao tipo) sai antes de tocar em estoque. Tipo invalido passa intocado e e recusado
  // logo abaixo com a mensagem de hoje. Ver services/almoxarifado/motivoMovimentacao.js.
  params = await motivoMovimentacao.resolverMotivoDoCadastro(db, params);
  // Etapa 345 (B1732): o bloqueio avulso julga o motivo do cadastro ANTES do motor e manda so o id, pelo 4o argumento (nunca do
  // body), para o livro — sem reescrever o `motivo` ("Bloqueio avulso"). So entra quando os params nao trouxeram `motivo_id`.
  if (params && !params.motivo_id && Number.isInteger(opcoes.motivoIdDoCadastro) && opcoes.motivoIdDoCadastro > 0) {
    params = { ...params, motivo_id: opcoes.motivoIdDoCadastro };
  }
  const {
    material_id, tipo, quantidade: quantidadeCrua, motivo, motivo_id, referencia, observacoes,
    localizacao_origem_id, localizacao_destino_id, lote, lote_id, projeto_id, os_id, cliente_id,
    documento_vinculado, justificativa, reserva_id, recebimento_id, requisicao_id, centro_custo_id,
    emergencial, custo_unitario: custoInformado, quantidade_reprovada,
  } = params;

  // Etapa 96 (B482): a quantidade pedida e arredondada a 1e-6 AQUI, na porta — o livro e o saldo dizem o mesmo
  // numero (ENTRADA 1,0000004 grava 1, nao 1.0000004). `Q.qtd` nao inventa numero: null/''/booleano viram NaN e caem
  // na recusa de sempre logo abaixo (Fase 2, M1). O que arredonda a 0 cai na recusa de zero de cada porta.
  const quantidade = quantidadeCrua === undefined || quantidadeCrua === null ? quantidadeCrua : Q.qtd(quantidadeCrua);
  if (!user?.id) throw Object.assign(new Error('Usuário responsável obrigatório'), { status: 400 });
  // Etapa 117 (Fase 5, revisores 1 e 3; B764): a ENTRADA_DEVOLUCAO com a referencia `DEV-<numero>` so nasce da propria
  // devolucao (`returnService`, opcao `daDevolucao`). A regua da devolucao viva identifica a entrada da devolucao pela
  // primeira ENTRADA_DEVOLUCAO com a referencia — uma digitada na Entrada v2 ANTES da devolucao (com o proximo numero) virava
  // "a entrada da devolucao": a E1 da sucata era contornada (9 -> 7) e o estorno da digitada matava a devolucao (10 -> 12).
  if (tipo === 'ENTRADA_DEVOLUCAO' && /^DEV-\d+$/i.test(String(referencia || '').trim()) && opcoes.daDevolucao !== true) {
    throw Object.assign(new Error(`A referência ${String(referencia).trim()} é reservada às devoluções — a entrada de devolução `
      + 'com essa referência só é registrada pela tela de Devoluções.'), { status: 400 });
  }
  // Etapa 362 (RN-362.07, B1794): a referencia `DEVEPI-…` so nasce da devolucao de EPI (`epiService.registrarDevolucao`, opcao
  // `daDevolucaoEpi`) — e por ela, gravada no MESMO INSERT da perna, que o estorno reconhece as pernas da devolucao (cancelarMovimentacao).
  if (/^DEVEPI-/i.test(String(referencia || '').trim()) && opcoes.daDevolucaoEpi !== true) {
    throw Object.assign(new Error(`A referência ${String(referencia).trim()} é reservada às devoluções de EPI — ela só é registrada `
      + 'pela devolução na ficha de EPI.'), { status: 400 });
  }
  // quantidade 0 só é aceita para AJUSTE com localização (zera aquela localização e recalcula
  // o total do material — espelha o superRefine de MovimentacaoSchema) OU para AJUSTE_INVENTARIO
  // (Etapa 10, achado da revisão final de branch): a conclusão da conferência manda o valor
  // ABSOLUTO contado, e "contei zero" é uma contagem física legítima — sem esta exceção, um
  // material zerado quebrava a conclusão da conferência inteira com "material_id, tipo e
  // quantidade são obrigatórios", e pior: como a pré-validação da rota (routes/almoxarifado.js)
  // não sabia disso, ela aprovava o item e só o motor recusava na hora de aplicar de verdade —
  // exatamente a janela que quebra o tudo-ou-nada de RN-07 (outros itens já aplicados ficavam
  // aplicados, o zerado nunca). Fora desses dois casos, 0 e negativos continuam rejeitados; a
  // checagem não pode usar `!quantidade` porque isso também rejeitaria o 0 legítimo.
  const zeroPermitidoParaAjuste = (tipo === 'AJUSTE' && !!localizacao_destino_id) || tipo === 'AJUSTE_INVENTARIO';
  const quantidadeInvalida = quantidade === undefined || quantidade === null || Number.isNaN(quantidade)
    || quantidade < 0 || (quantidade === 0 && !zeroPermitidoParaAjuste);
  if (!material_id || !tipo || quantidadeInvalida) {
    throw Object.assign(new Error('Material, tipo e quantidade são obrigatórios') /* Etapa 386 (RN-386.01): citava a coluna */, { status: 400 });
  }
  // Motor não aceita tipo forjado/desconhecido (achado do review final): TIPOS_MOVIMENTO é a
  // única fonte de verdade de tipos válidos. ESTORNO é proibido aqui mesmo estando na lista —
  // linhas ESTORNO só podem nascer do INSERT direto dentro de cancelarMovimentacao.
  if (!TIPOS_MOVIMENTO.includes(tipo) || tipo === 'ESTORNO') {
    throw Object.assign(new Error('Tipo de movimento inválido'), { status: 400 });
  }

  const material = await getMaterial(db, material_id);
  if (!material.ativo) throw Object.assign(new Error('Material inativo não pode ser movimentado'), { status: 400 });

  const permiteNegativo = material.permite_saldo_negativo || (await getConfig(db, 'permite_saldo_negativo_global')) === '1';
  const saldoAnterior = material.quantidade_atual;
  let saldoPosterior = saldoAnterior;

  // Etapa 8c (tarefa extra): as duas listas vinham de literais escritos NAS DUAS declaracoes deste
  // arquivo (aqui e em cancelarMovimentacao, ~:1388) mais uma terceira em clienteEstoqueService.
  // Esquecer a segunda torna o motor assimetrico: a entrada acontece e o estorno dela nao, marcando
  // cancelado=1 com linha de ESTORNO de saldo_anterior == saldo_posterior (foi o quarto defeito que
  // so a EXECUCAO da 8b achou); esquecer a TERCEIRA mente para o cliente. Hoje vem de
  // `movementTypes`, e os comentarios de decisao de cada tipo moram la.
  const tiposEntrada = movementTypes.TIPOS_ENTRADA;
  // Etapa 8: DEVOLUCAO_CLIENTE e SAIDA (decisao 9) — o material sai do predio de volta para o dono.
  // NAO CONFUNDIR com a devolucao da Etapa 7 (ENTRADA_DEVOLUCAO, returnService), onde o material
  // VOLTA para o estoque: direcoes opostas, nomes parecidos. Estando aqui, ela debita saldo, exige
  // lote/serie e resolve endereco de origem como qualquer outra saida — que e o ponto de faze-la
  // passar pelo motor em vez de ser mais uma ilha.
  // Etapa 8b: PERDA_TERCEIRO/CONSUMO_TERCEIRO entram em tiposSaida NOS DOIS lugares deste arquivo
  // (aqui e em cancelarMovimentacao), e a decisao foi tomada olhando CADA ramo, nao por simetria.
  // Aqui: sao saida de verdade — baixam quantidade_atual, escrevem a linha de saldo por
  // localizacao e resolvem endereco de origem como qualquer outra. O que os diferencia e que a
  // quantidade que eles baixam esta RETIDA em quantidade_em_terceiros, nao disponivel — por isso a
  // flag `baixandoTerceiro` abaixo.
  const tiposSaida = movementTypes.TIPOS_SAIDA;
  // Etapa 10: AJUSTE_INVENTARIO tem semantica IDENTICA a AJUSTE (valor absoluto) — entra na MESMA
  // lista, nao numa segunda, para os dois ramos abaixo (validacao e escrita) tratarem os dois
  // tipos igual sem duplicar codigo.
  const tiposAjuste = ['AJUSTE', 'AJUSTE_INVENTARIO'];
  // Consumo de reserva: só quando a saída cita `reserva_id`. RESERVA/LIBERACAO_RESERVA também
  // carregam reserva_id, mas não consomem nada — são o lançamento da própria reserva.
  const consumindoReserva = !!reserva_id && tiposSaida.includes(tipo);
  // Etapa 91 (T4, D(77), B427): `reserva_id` so vale numa saida que consome a reserva. Ate aqui uma
  // ENTRADA/AJUSTE/DEVOLUCAO pela v2 (ou uma TRANSFERENCIA pela `/transferencias`, que repassa o body
  // cru) gravava a coluna no livro e deixava a reserva intocada — o livro dizia que o movimento "era da
  // reserva" sem nada ter acontecido com ela. Vale para QUALQUER origem de reserva (requisicao ou
  // manual). Excecao: RESERVA/LIBERACAO_RESERVA sao os lancamentos internos de `criarReserva` e
  // `liberarReserva` (a v2 nem os aceita — TIPOS_RETENCAO); o estorno nao passa por aqui e nao grava a
  // coluna (`cancelarMovimentacao`). Fica DEPOIS da validacao de tipo e de material (inexistente,
  // inativo) — precedencia preservada — e ANTES de qualquer escrita.
  if (reserva_id != null && reserva_id !== '' && !tiposSaida.includes(tipo)
      && !['RESERVA', 'LIBERACAO_RESERVA'].includes(tipo)) {
    throw Object.assign(new Error(`Reserva: só vale numa saída que consome a reserva — o tipo ${tipo} não consome reserva; tire a reserva do movimento`) /* Etapa 386 (RN-386.01): era 'reserva_id só vale ...; tire o reserva_id do movimento' */, { status: 400 });
  }
  // Etapa 77 (C136, B407/B408): a reserva de origem REQUISICAO so sai pela ENTREGA da propria
  // requisicao. Ate a 76 o claim abaixo nao olhava a origem: a `POST /movimentacoes/v2` (SAIDA,
  // PERDA, AJUSTE_NEGATIVO, SAIDA_PRODUCAO) consumia a reserva da requisicao e a requisicao seguia
  // TOTALMENTE_RESERVADA com entregue 0 — uma segunda porta de entrega sem separacao, conferencia,
  // assinatura nem retirada. A excecao e a marca `opcoes.requisicaoDaEntrega` — 4o argumento,
  // NUNCA do body/params (molde de `doBloqueado`: a `/transferencias` repassa o body cru e o
  // proximo chamador pode por qualquer coisa em `params`) — e tem de ser a requisicao DONA da
  // reserva. O unico que marca e `requisitionService.entregarRequisicao`.
  // Leitura ANTES de qualquer escrita, sem claim: `origem` e `requisicao_id` nunca mudam depois de
  // criados. `AND material_id = ?` preserva a precedencia de hoje (reserva de outro material sai
  // com "Reserva nao encontrada para este material", no claim); qualquer status (inclusive
  // LIBERADA/CONSUMIDA) recusa com M1 — a regra e "nunca por esta porta", nao "nao agora".
  if (consumindoReserva) {
    const rvReq = await dbGet(db, `SELECT rs.id, rs.origem, rs.requisicao_id, rq.numero
      FROM reservas_material_almoxarifado rs
      LEFT JOIN requisicoes_almoxarifado rq ON rq.id = rs.requisicao_id
      WHERE rs.id = ? AND rs.material_id = ?`, [reserva_id, material_id]);
    if (rvReq && rvReq.origem === 'REQUISICAO' && rvReq.requisicao_id != null
        && Number(opcoes.requisicaoDaEntrega) !== Number(rvReq.requisicao_id)) {
      const numeroReq = rvReq.numero || `#${rvReq.requisicao_id}`;
      throw Object.assign(new Error(`A reserva ${rvReq.id} é da requisição ${numeroReq} — o material reservado para ela só sai pela entrega da requisição (tela Requisições), não por movimentação avulsa`), { status: 400 });
    }
  }
  // Saida que consome o que esta RETIDO em quantidade_em_terceiros. Mesmo papel de
  // `consumindoReserva`: a quantidade nao esta no disponivel (o disponivel justamente a exclui),
  // entao a guarda do disponivel nao pode barra-la; a validacao real acontece contra a propria
  // coluna de retencao, atomicamente, no claim mais abaixo.
  const baixandoTerceiro = ['PERDA_TERCEIRO', 'CONSUMO_TERCEIRO'].includes(tipo);

  // Etapa 45 — MESMO papel de `baixandoTerceiro`, com a outra coluna de retencao. A quantidade que
  // `DEVOLUCAO_FORNECEDOR` baixa esta em `quantidade_bloqueada` (a inspecao reprovou e reteve), e
  // o disponivel a subtrai — sem esta flag, devolver material 100% bloqueado seria impossivel
  // (disponivel = 0), e a guarda explicita de material bloqueado o recusaria de qualquer forma.
  // A validacao real acontece contra a propria coluna, atomicamente, no claim mais abaixo.
  //
  // ⚠️ A flag desliga DUAS guardas, e por isso o tipo TEM de ser DEDICADO (`TIPOS_DEDICADOS`, em
  // schema.js): sem aquilo, a rota generica `/movimentacoes/v2` aceitaria o tipo e qualquer um com
  // o gate `movimentar` apagaria material bloqueado sem documento nenhum.
  //
  // Etapa 69 (D2/RN-01): a `SUCATA` do material REPROVADO tambem baixa do bloqueado — mas por OPCAO
  // do chamador (`opcoes.doBloqueado`, 4o argumento, NUNCA do body), e nao por tipo novo: um
  // `SUCATA_REPROVADO` sumiria do relatorio `sucata-financeiro` (que le `tipo = 'SUCATA'`). A
  // `SUCATA` continua em TIPOS_DEDICADOS, entao a v2 segue recusando o tipo; e o unico chamador que
  // liga a opcao e a segunda assinatura de um sucateamento LIGADO a NC de inspecao.
  // Sem a opcao, `SUCATA` e exatamente a de antes (baixa do disponivel).
  if (opcoes.doBloqueado && tipo !== 'SUCATA') {
    throw Object.assign(new Error('doBloqueado só vale para SUCATA'), { status: 400 });
  }
  const baixandoBloqueado = tipo === 'DEVOLUCAO_FORNECEDOR'
    || (tipo === 'SUCATA' && opcoes.doBloqueado === true);
  // Etapa 97 (T1, B492): a saida comum que fica na regua de HOJE (o `disponivelSql`, sem descontar a caixa). So pelo
  // 4o argumento — nunca do body (a v2 repassa o body inteiro). A entrega da requisicao: a caixa dela ja e a conta da
  // 95 (`maxEntregar`); excluir so a propria caixa a prenderia quando as caixas somam mais que o fisico (s5). A perna
  // SUCATA da devolucao (Fase 2, I-4): par do mesmo documento que soma zero com a ENTRADA_DEVOLUCAO logo antes — na
  // regua nova, no legado (caixa > fisico), a entrada gravava e a SUCATA recusava (devolucao pela metade).
  const reguaDeHoje = Boolean(opcoes.requisicaoDaEntrega) || opcoes.parDaDevolucao === true;

  // ── Lote (Etapa 6) ──────────────────────────────────────────────────────────
  // Aceita `lote_id` (numero) ou `lote` (codigo). O ledger guarda os DOIS: `lote_id` para juntar
  // e `lote` com o codigo congelado, porque movimentacao e imutavel e precisa continuar legivel
  // se o lote for renomeado.
  const lotService = require('./lotService');
  // Etapa 190 (C450, RN-190.02/03): a validade do lote, lida do `params` (a v2 a declara no schema sem tipo; /transferencias manda o
  // body cru). Julgada AQUI, antes de qualquer efeito (o primeiro e a criacao do lote, logo abaixo): formato, depois "so em entrada",
  // depois "so com lote". Roda dentro da trava do material como o resto do motor (Fase 2, M-7 — o mesmo do `motivo_id`).
  const validadeInformada = lotService.validarDataValidade(params.data_validade);
  if (validadeInformada.informada) {
    if (!tiposEntrada.includes(tipo)) {
      throw Object.assign(new Error(lotService.MSG_VALIDADE.SO_ENTRADA), { status: 400 });
    }
    if (!lote_id && !(lote && String(lote).trim())) {
      throw Object.assign(new Error(lotService.MSG_VALIDADE.SEM_LOTE), { status: 400 });
    }
  }
  let loteResolvido = null;
  if (lote_id) {
    loteResolvido = await lotService.getLote(db, lote_id);
    if (!loteResolvido) throw Object.assign(new Error('Lote nao encontrado'), { status: 400 });
    // Etapa 202 (C474): Number dos dois lados — a v1 (e /transferencias) nao tipa material_id; `"7" !== 7` dava "pertence a outro
    // material" para o lote do proprio material (mensagem errada para um tipo errado)
    if (Number(loteResolvido.material_id) !== Number(material_id)) {
      throw Object.assign(new Error('O lote informado pertence a outro material'), { status: 400 });
    }
  } else if (lote && String(lote).trim()) {
    loteResolvido = await lotService.getLotePorCodigo(db, material_id, lote);
    // Entrada cria o lote que ainda nao existe; saida nao pode inventar lote.
    if (!loteResolvido) {
      if (tiposEntrada.includes(tipo)) {
        // Etapa 190 (RN-190.04): o lote novo nasce com a validade informada (era so o codigo — C450)
        loteResolvido = await lotService.criarOuObterLote(db, user, {
          material_id, codigo: lote, data_validade: validadeInformada.informada ? validadeInformada.data : null,
        });
      } else {
        throw Object.assign(new Error(`Lote nao encontrado para este material: ${String(lote).trim()}`), { status: 400 });
      }
    }
  }
  // Etapa 234 (D (233) 2, B1531/B1532): a saida MANUAL (so quem declara `lotePelasSeries`, a v2) de material com serie e SEM controle
  // de lote, com o lote em branco, usa o lote DAS SERIES. Antes a saida baixava a linha "sem lote" e gravava lote NULL: o lote ficava com
  // a peca que ja saiu e o "sem lote atribuido" ia a negativo (sonda da Fase 0: -1). Um lote so -> vira o lote resolvido (a saida fica a
  // de lote escolhido: guarda, claim do lote, claim das series, livro e o estorno que devolve ao lote). Lotes diferentes (ou lote e sem
  // lote) -> guardados em `lotesDasSeries` e recusados no ramo de saida, DEPOIS da guarda do lote (a serie de lote impedido diz o lote,
  // como na 233). Material com controle de lote fica fora: o lote em branco ali continua recusado por "exige lote" (D (233) 4). So as
  // series EM_ESTOQUE do material entram na conta (as outras caem no claim de sempre); lote apagado = sem lote (LEFT JOIN, como a 233).
  // Roda dentro da trava do material, como o resto do motor.
  let lotesDasSeries = null;
  if (!loteResolvido && opcoes.lotePelasSeries === true && tiposSaida.includes(tipo) && Number(material.controle_serie) === 1
      && !(opcoes.exigeLote && material.controle_lote) && Array.isArray(params.serie_ids) && params.serie_ids.length) {
    const ids = [...new Set(params.serie_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    // Fase 2 (achado 1): so deriva quando TODAS as series informadas estao EM_ESTOQUE deste material. Com uma ja entregue (ou de outro
    // material) no meio, derivar fazia o claim responder "serie X nao pertence ao lote informado" (o claim confere o lote antes do status)
    // a quem nem escolheu lote — sem derivar, a recusa e a de sempre ("nao esta disponivel").
    const emEstoque = ids.length ? await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
      WHERE material_id = ? AND status = 'EM_ESTOQUE' AND id IN (${ids.map(() => '?').join(',')})`, [material_id, ...ids]) : null;
    if (ids.length && Number(emEstoque.n) === ids.length) {
      const linhasLote = await dbAll(db, `SELECT DISTINCT l.id AS lid, l.* FROM series_almoxarifado s
          LEFT JOIN lotes_almoxarifado l ON l.id = s.lote_id
        WHERE s.material_id = ? AND s.status = 'EM_ESTOQUE' AND s.id IN (${ids.map(() => '?').join(',')})`,
      [material_id, ...ids]);
      if (linhasLote.length === 1 && linhasLote[0].lid != null) {
        const { lid, ...loteDaSerie } = linhasLote[0];
        // Fase 5 (revisor 1, reproduzido): a serie pode ter o lote sem que a peca esteja na linha dele — a regularizacao de series da
        // tela Lotes e Series oferece o lote mesmo em material sem controle de lote, e o saldo antigo dela esta no "sem lote". Derivar
        // ali recusava a saida ("Saldo insuficiente no lote L1. Disponivel: 0") sem saida na tela. So deriva quando as linhas do lote
        // cobrem a quantidade; senao a saida e a de antes (o "sem lote"). Lido dentro da trava; o claim do lote confere de novo.
        const doLote = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) AS q FROM estoque_saldo_almoxarifado
          WHERE material_id = ? AND lote_id = ? AND quantidade > 0`, [material_id, lid]);
        if (Q.cabe(quantidade, Number(doLote.q))) loteResolvido = loteDaSerie;
      } else if (linhasLote.length > 1) {
        lotesDasSeries = linhasLote;
      }
    }
  }
  const loteIdFinal = loteResolvido ? loteResolvido.id : null;
  const loteCodigoFinal = loteResolvido ? loteResolvido.codigo : (lote || null);

  // Etapa 190 (RN-190.05/06/06b): o lote existente e a validade informada. Decidido AQUI, antes de qualquer efeito de estoque (o
  // lote novo acabou de nascer com ela e cai em "mesma"): sem validade -> preencher; mesma -> nada; outra num lote VAZIO (Fase 2,
  // I-2: so existe por uma entrada recusada ou estornada) -> redefinir; outra num lote vivo -> 400 CONFLITO. A GRAVACAO do
  // preencher/redefinir fica para DEPOIS do livro (B1274: entrada recusada nao preenche), no trecho nao-fatal (I-1).
  let validadeDoLote = null;
  if (validadeInformada.informada && loteResolvido) {
    const atual = loteResolvido.data_validade;
    // Etapa 269 (C460, B1642, RN-269.12): a validade em branco ('', cadastro antigo) e "sem validade" — preenche, como a nula. Antes caia
    // no CONFLITO e a recusa dizia "ja tem validade ." (a data vazia).
    if (atual == null || String(atual).trim() === '') {
      validadeDoLote = { modo: 'PREENCHER', anterior: atual == null ? null : atual };
    } else if (String(atual).slice(0, 10) !== validadeInformada.data) {
      if (!(await lotService.loteEstaVazio(db, loteResolvido.id))) {
        throw Object.assign(new Error(lotService.MSG_VALIDADE.CONFLITO(loteResolvido.codigo, atual)), { status: 400 });
      }
      validadeDoLote = { modo: 'REDEFINIR', antiga: atual };
    }
  }

  // ── controle_lote: exigencia declarada pelo CHAMADOR, nao deduzida pelo motor ──────────────
  // Ate o review final desta etapa a guarda valia para TODO tipo de entrada/saida, viesse a
  // chamada de onde viesse. Efeito medido: ligar "Controle por lote" tornava o material
  // impossivel de entregar por requisicao e de devolver — quatro chamadores internos
  // (requisitionService entrega/estorno, returnService ENTRADA_DEVOLUCAO/SUCATA, receiptService
  // sem lote digitado) chamam o motor sem ter DE ONDE tirar um lote: nao existe campo na tela nem
  // parametro na chamada. Pior: a RESERVA da requisicao nasce normalmente (RESERVA nao e entrada
  // nem saida), entao o saldo ficava preso numa reserva que nunca podia ser consumida.
  //
  // Decisao do cliente (2026-08-10): a exigencia vale SO onde existe como informar — movimentacao
  // manual (rotas v1 e v2) e recebimento. Os quatro fluxos internos ficam ISENTOS e isso e
  // pendencia declarada na spec 10, nomeando cada um. Dar-lhes lote automaticamente (FEFO na
  // entrega, herdar da saida original na devolucao) e o conteudo natural de uma etapa seguinte.
  //
  // Por que `opcoes.exigeLote` e nao adivinhacao pelo tipo/pilha: o motor NAO tem como saber se
  // quem chamou tinha um campo de lote na tela. Deduzir por tipo de movimento seria falso (SAIDA
  // vem tanto da tela de Movimentacoes quanto da entrega de requisicao); olhar a pilha e fragil e
  // invisivel. O chamador declara o que so ele sabe. O default e "nao exige" porque, hoje, quem
  // NAO declara e exatamente o conjunto dos fluxos internos — e um chamador novo que esqueca de
  // declarar falha aberto (aceita sem lote) em vez de travar um fluxo inteiro em producao.
  //
  // AJUSTE puro continua isento por outro motivo, independente deste: e o caminho de
  // regularizacao de quem ligou a flag com estoque antigo sem lote em casa.
  // Etapa 7: `tipo === 'TRANSFERENCIA'` entrou na condicao porque TRANSFERENCIA e um ramo
  // PROPRIO deste motor — nao esta em tiposEntrada nem em tiposSaida. Sem cita-lo aqui,
  // declarar `exigeLote: true` na rota /transferencias nao tinha efeito nenhum: o material com
  // controle_lote continuava transferindo sem dizer de qual lote saiu. Medido: com a rota ja
  // declarando exigeLote e esta condicao ainda sem TRANSFERENCIA, o erro que voltava era
  // "Saldo insuficiente na localizacao de origem" (a linha lote_id NULL nao existe), um 400 que
  // enganava — parecia guarda funcionando e nao era. ~~NAO copiar esta mudanca para o `serieObrigatoria` mais abaixo: serie na
  // transferencia esta FORA de escopo (decisao 9 da Etapa 7)~~ — revisto na Etapa 265 (C76, B1624): a transferencia passou a ter o
  // caminho no motor para mover a serie (`seriesDaTransferencia`), e o `serieObrigatoria` vale para ela tambem.
  if (opcoes.exigeLote && material.controle_lote && !loteIdFinal
      && (tiposEntrada.includes(tipo) || tiposSaida.includes(tipo) || tipo === 'TRANSFERENCIA')) {
    throw Object.assign(
      new Error(`O material ${material.codigo} exige lote nesta movimentacao (controle por lote ligado)`),
      { status: 400 });
  }

  // ── Serie (Etapa 6b) ─────────────────────────────────────────────────────────
  // Mesmo alcance e mesma decisao de desenho do exigeLote acima: exigeSerie so e
  // declarado pelo CHAMADOR, nunca deduzido pelo motor. A movimentacao manual (v1/v2) e o
  // recebimento (Task 6) declaram — os dois caminhos onde o operador tem como informar
  // series na tela. ~~entrega/exclusao de requisicao ... continuam isentas~~ — ESTAVA ERRADO desde
  // a Etapa 61: a isencao da entrega era o defeito (o fisico baixava e a serie ficava EM_ESTOQUE).
  // A entrega e a exclusao de requisicao declaram exigeSerie desde entao (requisitionService).
  const seriesEntrada = Array.isArray(params.series)
    ? params.series.map((s) => String(s).trim()).filter(Boolean) : [];
  const serieIdsSaida = Array.isArray(params.serie_ids)
    ? params.serie_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  // Etapa 265 (C76, RN-265.01): a TRANSFERENCIA tambem — uma serie por unidade, em `serie_ids` (a contagem abaixo usa `serieIdsSaida`).
  const serieObrigatoria = !!(opcoes.exigeSerie && material.controle_serie
    && (tiposEntrada.includes(tipo) || tiposSaida.includes(tipo) || tipo === 'TRANSFERENCIA'));
  if (serieObrigatoria) {
    if (!Number.isInteger(Number(quantidade))) {
      const e = new Error('material com controle de serie exige quantidade inteira');
      e.status = 400; throw e;
    }
    const informadas = tiposEntrada.includes(tipo) ? seriesEntrada.length : serieIdsSaida.length;
    if (informadas !== Number(quantidade)) {
      const e = new Error(`material com controle de serie: informe ${quantidade} serie(s) para ${quantidade} unidade(s) — recebidas ${informadas}`);
      e.status = 400; throw e;
    }
  }

  // Etapa 62 (RN-01, fecha o C82): AJUSTE de valor absoluto de material com serie, quando o chamador
  // declara exigeSerie (v1/v2). Sonda: AJUSTE para 5 com 3 series presentes deixava fisico 5 e
  // presentes 3. As series que entram/saem sao `novo − presentes` (Fase 2: pela diferenca do fisico
  // o legado fracionario ou divergente nunca fechava). Por ENDERECO nao: a linha, a absorcao dos
  // negativos e o legado fazem o total do material mudar diferente da linha — recusado (letra B).
  const serieAjuste = !!(opcoes.exigeSerie && material.controle_serie && tiposAjuste.includes(tipo));
  let serieAjusteDelta = 0;
  if (serieAjuste) {
    if (localizacao_destino_id) {
      throw Object.assign(new Error('material com controle de serie: ajuste por endereco nao e suportado — ajuste o total do material (sem endereco)'), { status: 400 });
    }
    const novo = parseFloat(quantidade);
    // Fase 5: negativo tambem (antes respondia "informe N serie(s)" para um total -2).
    if (!Number.isInteger(novo) || novo < 0) {
      throw Object.assign(new Error('material com controle de serie exige quantidade inteira'), { status: 400 });
    }
    const presentesAjuste = await seriesService.contarPresentes(db, material_id);
    serieAjusteDelta = novo - presentesAjuste;
    // Fase 5: numero que ja esta presente e recusado AQUI, antes de qualquer efeito — senao a
    // recusa vinha do entradaSeries, depois da auditoria do ajuste de material de cliente (orfa).
    if (serieAjusteDelta > 0 && seriesEntrada.length) {
      const jaPresentes = await dbAll(db, `SELECT numero FROM series_almoxarifado WHERE material_id = ?
        AND status IN ('EM_ESTOQUE','BLOQUEADA') AND numero IN (${seriesEntrada.map(() => '?').join(',')})`,
      [material_id, ...seriesEntrada]);
      if (jaPresentes.length) {
        throw Object.assign(new Error(`serie ${jaPresentes[0].numero} ja esta em estoque`), { status: 400 });
      }
    }
    const abs = Math.abs(serieAjusteDelta);
    if (serieAjusteDelta === 0) {
      if (seriesEntrada.length || serieIdsSaida.length) {
        throw Object.assign(new Error(`material com controle de serie: o ajuste nao muda as series (presentes ${presentesAjuste}) — nao informe series`), { status: 400 });
      }
    } else {
      const certas = serieAjusteDelta > 0 ? seriesEntrada.length : serieIdsSaida.length;
      const erradas = serieAjusteDelta > 0 ? serieIdsSaida.length : seriesEntrada.length;
      if (certas !== abs || erradas) {
        throw Object.assign(new Error(
          `material com controle de serie: o ajuste ${serieAjusteDelta > 0 ? 'sobe' : 'baixa'} ${abs} serie(s) `
          + `(fisico novo ${novo}, series presentes ${presentesAjuste}) — informe ${abs} serie(s) (recebidas ${certas + erradas})`,
        ), { status: 400 });
      }
    }
  }

  const regras = avaliarRegrasVinculo(tipo, { os_id, projeto_id, centro_custo_id, justificativa, referencia, emergencial });
  if (!regras.ok) throw Object.assign(new Error(regras.erro), { status: 400 });
  const regularizacaoPendente = regras.pendente ? 1 : 0;

  // ── Guarda do dono (Etapa 8, decisoes 5, 6 e 7) ─────────────────────────────────────────────
  // Depois de avaliarRegrasVinculo de proposito: as duas regras se somam, nao se substituem — um
  // SAIDA_PRODUCAO de material de cliente precisa passar nas DUAS (ter vinculo, e o vinculo ser
  // do dono). Antes de qualquer efeito de saldo, como todas as guardas deste motor.
  // O `emergencial` vai junto porque aqui ele NAO bypassa nada, ao contrario da linha acima —
  // ver o comentario longo em ownerRules.assertSaidaPermitida antes de "uniformizar".
  await ownerRules.assertSaidaPermitida(db, material, tipo, { os_id, projeto_id, emergencial });
  // Ajuste de material de cliente exige a acao dedicada `ajustar_material_cliente` (decisao 7).
  // A checagem vive AQUI, no motor, e nao em requirePermission na rota: o AJUSTE chega por DUAS
  // rotas (POST /movimentacoes v1 e /movimentacoes/v2) e as duas tem gate `movimentar`, o mais
  // amplo — proteger so uma deixaria a outra aberta, e travar a rota inteira barraria ajuste de
  // material NOSSO, que segue sendo ajustar_estoque. A decisao e POR MATERIAL, e so o motor tem
  // o material em maos. Depende de `avaliarRegrasVinculo` ter rodado antes: e ele que ja recusa
  // AJUSTE sem justificativa, e a auditoria gravada aqui embute essa justificativa.
  await ownerRules.assertAjustePermitido(db, material, tipo, { quantidade, justificativa }, user);

  // Etapa 239 (C543): a saida que baixa pelo claim do lote sem origem declarada — a validacao (abaixo) e a ordem do claim olham o
  // endereco do lote, nao a padrao. A mesma condicao do ramo `claimSaldoDoLote` do efeito de saldo (lote e sem negativo).
  const saidaDoLoteSemOrigem = tiposSaida.includes(tipo) && !!loteIdFinal && !permiteNegativo && !localizacao_origem_id;
  // Restrições de endereço (Etapa 2, Task 2): validadas ANTES de qualquer efeito de saldo —
  // inclusive antes das UPDATEs da própria TRANSFERENCIA logo abaixo, que grava direto em
  // estoque_saldo_almoxarifado. Usa a MESMA resolução de localização (fallback para
  // localizacao_padrao_id) que será usada mais adiante para aplicar o efeito de saldo.
  if (tiposEntrada.includes(tipo)) {
    await validarEnderecoExplicito(db, localizacao_destino_id, 'destino');
    await validarLocalizacaoParaMovimento(db, resolveLocalizacaoEntrada(material, localizacao_destino_id), material, 'destino');
  } else if (tiposSaida.includes(tipo)) {
    await validarEnderecoExplicito(db, localizacao_origem_id, 'origem');
    if (saidaDoLoteSemOrigem) {
      // Etapa 239 (C543, RN-239.01): com lote e sem origem, o endereco de onde o lote sai — nao a padrao (o claim nao sai da padrao
      // quando o lote nao esta nela). Com origem, sem lote ou com negativo (a linha e criada na padrao): a validacao de sempre (RN-239.04).
      await validarEnderecoDoLoteNaSaida(db, material_id, loteIdFinal, resolveLocalizacaoSaida(material, null));
    } else {
      await validarLocalizacaoParaMovimento(db, resolveLocalizacaoSaida(material, localizacao_origem_id), material, 'origem');
    }
  } else if (tipo === 'TRANSFERENCIA') {
    await validarEnderecoExplicito(db, localizacao_origem_id, 'origem');
    await validarEnderecoExplicito(db, localizacao_destino_id, 'destino');
    await validarLocalizacaoParaMovimento(db, localizacao_origem_id, material, 'origem');
    await validarLocalizacaoParaMovimento(db, localizacao_destino_id, material, 'destino');
  } else if (tiposAjuste.includes(tipo) && localizacao_destino_id) {
    await validarEnderecoExplicito(db, localizacao_destino_id, 'destino', { aceitaInativa: true });
    await validarLocalizacaoParaMovimento(db, localizacao_destino_id, material, 'destino');
  }

  // Etapa 56 (RN-02): confirmação por leitura, DEPOIS das checagens de endereço (a inexistente
  // mantém a própria mensagem) e antes de qualquer efeito — inclusive as UPDATEs da TRANSFERENCIA.
  const lidoOrigem = normalizarCodigoLido(params.codigo_lido_origem);
  const lidoDestino = normalizarCodigoLido(params.codigo_lido_destino);
  let confirmadoOrigem = null;
  let confirmadoDestino = null;
  if (lidoDestino) {
    // Entrada: a informada ou a padrão (tudo vai para UM endereço). Transferência e ajuste: só a
    // informada — nenhum dos dois cai na padrão.
    let locDestino = null;
    if (tiposEntrada.includes(tipo)) locDestino = resolveLocalizacaoEntrada(material, localizacao_destino_id);
    else if (tipo === 'TRANSFERENCIA' || tiposAjuste.includes(tipo)) locDestino = localizacao_destino_id || null;
    confirmadoDestino = await conferirLeitura(db, lidoDestino, locDestino, 'destino');
  }
  if (lidoOrigem) {
    if (!tiposSaida.includes(tipo) && tipo !== 'TRANSFERENCIA') await conferirLeitura(db, lidoOrigem, null, 'origem');
    // Fase 2 (CRÍTICO): a saída DRENA vários endereços (claimSaldoSemLote/claimSaldoDoLote) — sem
    // origem informada, ou sem saldo nela que cubra, "confirmar a origem" certificaria um endereço de
    // onde o material não saiu (A:10, saída de 40 "confirmada" em A tirava 30 de B).
    if (!localizacao_origem_id) {
      throw Object.assign(new Error('Para confirmar a origem pela leitura, informe a localização de origem'), { status: 400 });
    }
    confirmadoOrigem = await conferirLeitura(db, lidoOrigem, localizacao_origem_id, 'origem');
    const aqui = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [material_id, localizacao_origem_id, loteIdFinal || null]);
    const saldoAqui = Number(aqui.q) || 0;
    // A TRANSFERENCIA nao drena outros enderecos: a guarda dela ("Saldo insuficiente na localizacao
    // de origem") ja diz a coisa certa — esta mensagem ali enganaria (Fase 5).
    if (tipo !== 'TRANSFERENCIA' && saldoAqui + EPS < parseFloat(quantidade)) {
      throw Object.assign(new Error(
        `O saldo em ${confirmadoOrigem} (${numeroPtBr(saldoAqui)}) não cobre a quantidade (${numeroPtBr(parseFloat(quantidade))}) — a saída tiraria de outros endereços`,
      ), { status: 400 });
    }
  }

  // Etapa 58: a entrega de requisição com origem informada é ESTRITA (opção do chamador, no 4º
  // argumento — nunca no body): sem isto a saída só PREFERE a origem e drena os outros endereços,
  // e o livro grava "saiu de A" para o que saiu de B (Fase 2, crítico 1). Mesma régua da origem
  // confirmada por leitura: saldo nela cobre a quantidade, e a conferência pós-claim abaixo.
  let codigoOrigemEstrita = null;
  if (!confirmadoOrigem && opcoes.origemEstrita && localizacao_origem_id && tiposSaida.includes(tipo)) {
    const lo = await dbGet(db, 'SELECT codigo FROM localizacoes_almoxarifado WHERE id = ?', [localizacao_origem_id]);
    codigoOrigemEstrita = lo ? lo.codigo : String(localizacao_origem_id);
    const aqui = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [material_id, localizacao_origem_id, loteIdFinal || null]);
    const saldoAqui = Number(aqui.q) || 0;
    if (saldoAqui + EPS < parseFloat(quantidade)) {
      throw Object.assign(new Error(
        `O saldo em ${codigoOrigemEstrita} (${numeroPtBr(saldoAqui)}) não cobre a quantidade (${numeroPtBr(parseFloat(quantidade))}) — a saída tiraria de outros endereços`,
      ), { status: 400 });
    }
  }

  // ⚠️ O QUE ESTE MOVIMENTO APLICOU NAS COLUNAS DE RETENÇÃO, para o catch amplo poder reverter.
  //
  // Achado CRITICAL da revisão adversarial da Etapa 44, e ele é do MOTOR, não daquela etapa: os
  // seis ramos de retenção abaixo (`BLOQUEIO`, `DESBLOQUEIO`, `QUARENTENA`, `LIBERACAO_INSPECAO`,
  // `REPROVACAO_INSPECAO`, `DECISAO_INSPECAO`) escrevem em `quantidade_bloqueada` /
  // `quantidade_em_inspecao` **antes do `try`** que começa mais abaixo — então qualquer falha
  // posterior (o `INSERT` do ledger, a auditoria interna, um trigger, o disco) saía da função com
  // o pool **já alterado e sem linha nenhuma no livro**. O catch compensava série, linha de saldo,
  // crédito de entrada e físico de saída; a retenção era a única coisa aplicada aqui que ele não
  // conhecia.
  //
  // Por que isso é grave e não teórico: quem chama confia no `throw` para concluir "nada
  // aconteceu" e desfazer o próprio estado. Na Etapa 44 o efeito medido foi **liberação em
  // dobro** — a NC voltava a ABERTA, era decidida de novo, e o pool caía duas vezes para uma
  // única reprovação de 3 kg, com **uma** linha no livro.
  //
  // Guardamos o DELTA aplicado (com sinal), e não o valor anterior, porque o pool é agregado por
  // material: restaurar o valor lido no topo apagaria o que outra operação fez no intervalo.
  let retencaoAplicada = null;
  // Etapa 265 (C76, RN-265.04): o que a TRANSFERENCIA aplicou, para o catch amplo devolver. `transferenciaLinhas`: o delta de volta em
  // cada linha de saldo (as UPDATEs da transferencia rodam ANTES do try — ate esta etapa o catch nao as conhecia: livro falhando deixava o
  // saldo trocado de prateleira sem movimento). `seriesTransferidas`: as series conferidas (antes de qualquer efeito); `seriesMovidas`:
  // as que ja mudaram de prateleira (o catch as devolve; depois do livro, o registro da B1625).
  let transferenciaLinhas = [];
  let seriesTransferidas = [];
  let seriesMovidas = [];

  if (tiposEntrada.includes(tipo)) {
    saldoPosterior = saldoAnterior + parseFloat(quantidade);
  } else if (tiposSaida.includes(tipo)) {
    // Etapa 233 (D (232) 1, B1527): a guarda abaixo virou funcao para valer tambem para o lote DAS SERIES quando a saida vem com o
    // lote em branco. Sem isto, na Saida avulsa de material sem controle de lote, a serie de lote bloqueado, reprovado ou vencido saia
    // (sonda da Fase 0: 201). So quem declara `lotePelasSeries` (a rota manual v2) — os chamadores internos (entrega, devolucao,
    // sucateamento, NC) ficam como estavam: nao foram medidos com serie sem lote (D (233) 3). Os lotes em ordem de codigo, a recusa e a do primeiro
    // impedido; a mesma mensagem do lote escolhido. Roda antes de qualquer efeito e dentro da trava do material (o status do lote
    // muda sob a mesma trava, Etapa 220). So as series EM_ESTOQUE do material (Fase 2 M4: a serie ja entregue ou de outro material
    // continua com a recusa do claim, nao a do lote), e o lote pelo `s.lote_id` sem conferir o material do lote — a mesma leitura
    // da listagem `/series` que a tela usa (Fase 2 M3; lote apagado: sem lote, sem guarda, nos dois lados).
    // Etapa 234 (B1531): o lote unico das series ja virou o `loteResolvido` (la em cima); aqui sobram os lotes DIFERENTES — a guarda
    // primeiro (cada lote, em ordem de codigo), depois a recusa de lotes diferentes (B1532). Material com controle de lote nao deriva
    // (D (233) 4) e mantem a leitura da 233, por isso ela continua aqui para ele.
    const porCodigo = (a, b) => (String(a.codigo) < String(b.codigo) ? -1 : String(a.codigo) > String(b.codigo) ? 1 : a.id - b.id);
    const lotesAChecar = loteResolvido ? [loteResolvido]
      : lotesDasSeries ? lotesDasSeries.filter((l) => l.lid != null).sort(porCodigo)
        : (opcoes.lotePelasSeries === true && serieIdsSaida.length
          ? await dbAll(db, `SELECT DISTINCT l.* FROM series_almoxarifado s JOIN lotes_almoxarifado l ON l.id = s.lote_id
              WHERE s.material_id = ? AND s.status = 'EM_ESTOQUE' AND s.id IN (${serieIdsSaida.map(() => '?').join(',')})
              ORDER BY l.codigo, l.id`,
            [material_id, ...serieIdsSaida])
          : []);
    for (const loteDaSaida of lotesAChecar) checarLoteNaSaida(loteDaSaida, tipo);
    if (lotesDasSeries) {
      const comLote = lotesDasSeries.filter((l) => l.lid != null).sort(porCodigo).map((l) => l.codigo);
      const nomes = lotesDasSeries.some((l) => l.lid == null) ? [...comLote, 'sem lote'] : comLote;
      throw Object.assign(new Error(`As series escolhidas sao de lotes diferentes (${nomes.join(', ')}): faca uma saida para cada lote`),
        { status: 400 });
    }
    // Saída citando uma reserva consome o que JÁ estava separado para ela, então não pode ser
    // barrada pelo disponível — o disponível justamente exclui o reservado. Sem esta exceção,
    // reservar material o tornava inutilizável até para quem reservou (ver o design da Etapa 4).
    // A validação real acontece contra a própria reserva, atomicamente, mais abaixo.
    // Etapa 8b: `baixandoTerceiro` entra aqui pela MESMA razao de `consumindoReserva` — a
    // quantidade que PERDA_TERCEIRO/CONSUMO_TERCEIRO baixam esta retida em
    // quantidade_em_terceiros, que o disponivel subtrai. Sem esta excecao, encerrar uma remessa
    // que levou TODO o saldo do material seria impossivel (disponivel = 0). A validacao real
    // acontece contra a propria coluna, atomicamente, no claim mais abaixo.
    if (!consumindoReserva && !baixandoTerceiro && !baixandoBloqueado) {
      // Etapa 97 (T1, B491): a porta avulsa compara com o LIVRE DE CAIXA — o separado sem reserva de uma requisicao
      // esta na prateleira, mas e de quem separou. Sem caixa no material, a regua e a literal de sempre (RN-04).
      const regua = reguaDeHoje ? null : await lerReguaDaCaixa(db, material_id);
      if (temCaixa(regua)) {
        const livre = livreParaSaida(regua, permiteNegativo);
        if (!Q.cabe(quantidade, livre)) {
          throw Object.assign(new Error(`Saldo insuficiente. Disponível: ${numeroPtBr(livreMostrado(livre))} ${material.unidade}`
            + `${await sufixoDaCaixa(db, material_id, material.unidade)}`), { status: 400 });
        }
      } else {
        const disponivel = await getSaldoDisponivel(material, db);
        if (!Q.cabe(quantidade, disponivel) && !permiteNegativo) {
          throw Object.assign(new Error(`Saldo insuficiente. Disponível: ${numeroPtBr(disponivel)} ${material.unidade}`), { status: 400 });
        }
      }
    }
    // Etapa 45: `baixandoBloqueado` sai daqui pela razao OPOSTA a de todos os outros tipos — ele
    // existe para tirar do bloqueado, e esta guarda existe para impedir que o bloqueado seja usado.
    // Aplicada a ele, ela proibiria exatamente a operacao que ele e.
    if (!baixandoBloqueado && (material.quantidade_bloqueada || 0) > 0 && tiposSaida.includes(tipo)) {
      const dispSemBloqueio = material.quantidade_atual - (material.quantidade_bloqueada || 0);
      if (!Q.cabe(quantidade, dispSemBloqueio) && !permiteNegativo) {
        throw Object.assign(new Error('Material bloqueado não pode ser utilizado'), { status: 400 });
      }
    }
    // Etapa 264 (C546, RN-264.01/.02/.04; B1621): a saida MANUAL com lote respeita as pecas presas NO LOTE — a regua da entrega
    // (`retidoDoLote.situacaoDosLotes`: saldo − em inspecao − retido, com o limite por familia B1436). Antes a guarda de cima so olhava o
    // bloqueado do MATERIAL: a Saida de 4 do L1 com 2 bloqueados no L1 passava e o bloqueio ficava apontando para o L2. So quem declara
    // `confereLivreDoLote` (as rotas v1, v2 e a devolucao ao cliente; os internos tem regua propria ou baixam justamente a peca presa).
    // Depois das guardas do material (a mensagem delas nao muda), antes de qualquer efeito, dentro da trava do material.
    // Fase 5 da 264 (achado 2): vale tambem para a saida que consome reserva — a reserva e do material, nunca do lote (C526); sem isto a
    // Saida de 4 do L1 citando uma reserva manual levava as 2 bloqueadas do L1.
    if (opcoes.confereLivreDoLote === true && loteIdFinal && !permiteNegativo && !baixandoTerceiro
      && !baixandoBloqueado && Number(material.controle_lote) === 1 && Number(material.controle_serie) !== 1) {
      const recusaLote = await recusaDoLivreDoLoteNaSaida(db, material, loteIdFinal, parseFloat(quantidade));
      if (recusaLote) throw Object.assign(new Error(recusaLote), { status: 400 });
    }
    saldoPosterior = saldoAnterior - parseFloat(quantidade);
  } else if (tiposAjuste.includes(tipo) && !localizacao_destino_id) {
    // RN-06 (Etapa 10): guarda de retencao, ANTES de qualquer efeito, como todas as guardas
    // deste motor. So se aplica ao ajuste SEM localizacao — com localizacao o novo total do
    // MATERIAL so e conhecido depois do syncMaterialTotals somar todas as linhas (ver o ramo
    // AJUSTE-com-localizacao mais abaixo); verificar a retencao contra um total ainda-nao-
    // existente fica fora do escopo desta etapa (D1/D7 do design).
    // Etapa 97 (T1, B491): a caixa sem reserva entra na guarda (M6) — ajustar abaixo do separado levava a caixa.
    const motivoRecusa = motivoRecusaAjustePorRetencao(material, parseFloat(quantidade),
      await caixaParaGuardaDoAjuste(db, material, parseFloat(quantidade)));
    if (motivoRecusa) throw Object.assign(new Error(motivoRecusa), { status: 400 });
    // Etapa 253 (C475, RN-253.10): citando o lote, a diferenca cai na linha do lote — o lote nao pode ficar negativo nem, ao descer,
    // abaixo do que esta preso nele. Depois da guarda de retencao (e da das series, mais acima); antes de qualquer efeito. Quem permite
    // saldo negativo fica como antes (RN-253.12). Leitura e escrita na mesma secao da trava do material (`registrarMovimentacao`).
    if (loteIdFinal && !permiteNegativo) {
      const proj = await projecaoDoLoteNoAjuste(db, material_id, loteIdFinal, parseFloat(quantidade));
      const recusaLote = recusaDoLoteNoAjuste(proj, { novoTotal: parseFloat(quantidade), unidade: material.unidade,
        codigo: loteCodigoFinal });
      if (recusaLote) throw Object.assign(new Error(recusaLote), { status: 400 });
    }
    saldoPosterior = parseFloat(quantidade);
  } else if (tiposAjuste.includes(tipo)) {
    // AJUSTE/AJUSTE_INVENTARIO COM localizacao: comportamento de sempre, guarda de retencao
    // fora do escopo desta etapa (D1/D7 do design) — o branch original mudou de lugar para aqui
    // embaixo, sem nenhuma alteracao de comportamento.
    saldoPosterior = parseFloat(quantidade);
  } else if (tipo === 'TRANSFERENCIA') {
    if (!localizacao_origem_id || !localizacao_destino_id) {
      throw Object.assign(new Error('Transferência requer origem e destino'), { status: 400 });
    }
    // Etapa 265 (C76, RN-265.02/.03): as series, antes de qualquer efeito (a contagem ja foi conferida pelo `serieObrigatoria`)
    if (serieObrigatoria) {
      seriesTransferidas = await seriesDaTransferencia(db, material_id, serieIdsSaida, localizacao_origem_id, loteIdFinal,
        { controleLote: Number(material.controle_lote) === 1 });
    }
    // loteIdFinal (Etapa 6, Task 3): se a transferência citar um lote (`lote`/`lote_id`), move a
    // linha DAQUELE lote entre localizações — sem citar lote, loteIdFinal é null e o comportamento
    // é o de sempre (saldo sem lote).
    const saldoOrigem = await getOrCreateSaldo(db, material_id, localizacao_origem_id, loteIdFinal);
    // Guarda no WHERE, nunca read-then-write (achado do review round 1: este UPDATE passou a
    // governar a linha do LOTE, que a task tornou load-bearing — antes disso ler `saldoOrigem`
    // acima e só depois decrementar era inofensivo porque a linha nunca era a fonte de verdade de
    // nada). Semântica preservada: assim como antes, não olha `permiteNegativo` — TRANSFERENCIA
    // sempre exigiu saldo suficiente na origem, mesmo em material que permite saldo negativo.
    const claimOrigem = await dbGet(db, `UPDATE estoque_saldo_almoxarifado
      SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND quantidade >= ? ${Q.FOLGA_SQL}
      RETURNING id`, [quantidade, saldoOrigem.id, quantidade]);
    if (!claimOrigem) {
      throw Object.assign(new Error('Saldo insuficiente na localização de origem'), { status: 400 });
    }
    transferenciaLinhas = [{ id: saldoOrigem.id, quantidade: parseFloat(quantidade) }]; // Etapa 265: o catch amplo devolve
    const saldoDestino = await getOrCreateSaldo(db, material_id, localizacao_destino_id, loteIdFinal);
    await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [quantidade, saldoDestino.id]);
    transferenciaLinhas.push({ id: saldoDestino.id, quantidade: -parseFloat(quantidade) });
    saldoPosterior = saldoAnterior;
  } else if (tipo === 'BLOQUEIO') {
    if (opcoes.bloqueioAvulso === true) {
      // Etapa 97 (T1, B496; forma da Fase 2, I-5): o bloqueio AVULSO (tela de Materiais/qualidade) ganha guarda — antes
      // bloqueava 10 com fisico 4 (P6) e levava a caixa. Bloqueavel = fisico nao retido menos a caixa, SEM contar o
      // reservado (disponivel + reservado - caixa): a qualidade continua retendo material reservado — o GESTOR bloqueia
      // mas nao libera reserva de requisicao. O BLOQUEIO sem a opcao (devolucao para quarentena) fica como era.
      const bloqueavel = caixaSql.bloqueavelAvulsoSql(); // Etapa 249 (Fase 5): a mesma expressao do livre por lote da tela
      const recusaDoMaterial = async () => {
        const b = await dbGet(db, `SELECT ${bloqueavel} AS n FROM materiais_almoxarifado WHERE id = ?`, [material_id]);
        return Object.assign(new Error(`Saldo disponível insuficiente para bloquear: ${numeroPtBr(livreMostrado(b && b.n))} ${material.unidade}`
          + `${await sufixoDaCaixa(db, material_id, material.unidade)}`), { status: 400 });
      };
      // Etapa 249 (C500, RN-249.02/.03/.11): o bloqueio avulso INDICANDO O LOTE. So material com controle de lote e sem serie (nos outros
      // nenhum leitor respeita o lote do bloqueio); depois o material (a literal de sempre — quem pede mais do que o material tem ve a
      // mensagem de antes, molde B1420); depois o LIVRE DO LOTE (`lotService.lotesParaBloquear`, a mesma regua da tela). Leitura e claim
      // dentro da secao do motor (`naTravaDoMaterial`): quem diminui o livre do lote (separacao, entrega, inspecao, remessa, motor) pega a
      // mesma trava. O claim abaixo continua com o WHERE do material.
      if (loteIdFinal) {
        if (Number(material.controle_lote) !== 1 || Number(material.controle_serie) === 1) {
          throw Object.assign(new Error('Bloquear indicando o lote só vale para material com controle por lote e sem número de série'),
            { status: 400 });
        }
        const b = await dbGet(db, `SELECT ${bloqueavel} AS n FROM materiais_almoxarifado WHERE id = ?`, [material_id]);
        if (!Q.cabe(quantidade, Number(b && b.n) || 0)) throw await recusaDoMaterial();
        const paraBloquear = await lotService.lotesParaBloquear(db, material_id);
        const doLote = paraBloquear && paraBloquear.lotes.find((l) => l.lote_id === Number(loteIdFinal));
        const livreDoLote = doLote ? doLote.livre : 0;
        if (!Q.cabe(quantidade, livreDoLote)) {
          throw Object.assign(new Error(`Saldo livre do lote ${loteResolvido.codigo} insuficiente para bloquear: `
            + `${numeroPtBr(Q.qtd(livreDoLote))} ${material.unidade}`), { status: 400 });
        }
      }
      const claimBloqueio = await dbGet(db, `UPDATE materiais_almoxarifado
        SET quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND ${bloqueavel} >= ? ${Q.FOLGA_SQL}
        RETURNING id`, [quantidade, material_id, quantidade]);
      if (!claimBloqueio) throw await recusaDoMaterial();
    } else {
      await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [quantidade, material_id]);
    }
    retencaoAplicada = { bloqueada: quantidade, emInspecao: 0 };
    saldoPosterior = saldoAnterior;
  } else if (tipo === 'DESBLOQUEIO') {
    // Guarda no WHERE em vez de MAX(0,...): saturar em silencio devolve ao disponivel menos do
    // que o pedido sem ninguem saber, e foi exatamente o bug corrigido em liberarReserva.
    // Etapa 209 (T3, B1417, B1420): o lote no mesmo WHERE (a soma por lote e lida dentro da secao da trava do material).
    // Com lote: o lote tem de cobrir q (M2). Sem lote: so tira do "sem lote" = total - Σ dos lotes (M1) — liberar sem dizer o
    // lote nao pode comer a parcela de um lote (o sistema adivinharia qual peca saiu da quarentena).
    const guardaDoLote = loteIdFinal
      ? `AND ${bloqueioPorLote.bloqueadoDoLoteSql('materiais_almoxarifado.id', '?')} >= ? ${Q.FOLGA_SQL}`
      : `AND COALESCE(quantidade_bloqueada,0) - ${bloqueioPorLote.bloqueadoComLoteSql('materiais_almoxarifado.id')} >= ? ${Q.FOLGA_SQL}`;
    const claim = await dbGet(db, `UPDATE materiais_almoxarifado
      SET quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) - ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND COALESCE(quantidade_bloqueada,0) >= ? ${Q.FOLGA_SQL} ${guardaDoLote}
      RETURNING id`, [quantidade, material_id, quantidade, ...(loteIdFinal ? [loteIdFinal] : []), quantidade]);
    if (!claim) {
      // Ordem das recusas (B1420): o total do material primeiro (a literal de hoje), depois a do lote (M2) ou a do sem lote (M1).
      const porLote = await bloqueioPorLote.bloqueadoPorLote(db, material_id);
      if (!porLote || !Q.cabe(quantidade, porLote.total)) {
        throw Object.assign(
          new Error(`Quantidade bloqueada insuficiente: ${numeroPtBr(Q.qtd(porLote ? porLote.total : (material.quantidade_bloqueada || 0)))}`),
          { status: 400 });
      }
      if (loteIdFinal) {
        const noLote = await dbGet(db, `SELECT ${bloqueioPorLote.bloqueadoDoLoteSql('?', '?')} AS n`, [material_id, loteIdFinal]);
        throw Object.assign(new Error(`Quantidade bloqueada insuficiente no lote ${loteResolvido.codigo}: `
          + `${numeroPtBr(Q.qtd(Number(noLote.n)))} ${material.unidade}`), { status: 400 });
      }
      const lista = porLote.lotes.map((l) => `${l.codigo}: ${numeroPtBr(Q.qtd(l.quantidade))}`).join('; ');
      // Etapa 249 (C501, RN-249.20): o `codigo` e os numeros vao junto para a liberacao pela nao conformidade trocar a frase (a decisao
      // da NC nao tem campo de lote; "Informe o lote" e a frase da tela de Inspecoes).
      throw Object.assign(new Error(`Informe o lote: só ${numeroPtBr(Q.qtd(porLote.sem_lote))} ${material.unidade} bloqueado(s) sem lote`
        + ` — o resto está em lote (${lista})`), { status: 400, codigo: 'SEM_LOTE_INSUFICIENTE', sem_lote: Q.qtd(porLote.sem_lote),
        lotes_texto: lista, unidade: material.unidade });
    }
    retencaoAplicada = { bloqueada: -quantidade, emInspecao: 0 };
    saldoPosterior = saldoAnterior;
  } else if (tipo === 'QUARENTENA') {
    await dbRun(db, `UPDATE materiais_almoxarifado
      SET quantidade_em_inspecao = ${Q.qtdSql('COALESCE(quantidade_em_inspecao,0) + ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`, [quantidade, material_id]);
    retencaoAplicada = { bloqueada: 0, emInspecao: quantidade };
    saldoPosterior = saldoAnterior;
  } else if (tipo === 'LIBERACAO_INSPECAO' || tipo === 'REPROVACAO_INSPECAO') {
    // Guarda no proprio WHERE, como o resto do motor: liberar/reprovar mais do que esta retido
    // criaria saldo do nada (na liberacao) ou bloqueio sem lastro (na reprovacao). MAX(0,...)
    // saturaria em silencio e esconderia o erro — e o "aprovar duas vezes nao duplica" que a
    // spec 09 cobra sai justamente deste UPDATE nao casar na segunda vez.
    const bloqueiaTambem = tipo === 'REPROVACAO_INSPECAO' ? quantidade : 0;
    const claim = await dbGet(db, `UPDATE materiais_almoxarifado
      SET quantidade_em_inspecao = ${Q.qtdSql('COALESCE(quantidade_em_inspecao,0) - ?')},
          quantidade_bloqueada   = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND COALESCE(quantidade_em_inspecao,0) >= ? ${Q.FOLGA_SQL}
      RETURNING id`, [quantidade, bloqueiaTambem, material_id, quantidade]);
    if (!claim) {
      throw Object.assign(
        new Error(`Quantidade em inspeção insuficiente: ${numeroPtBr(Q.qtd(material.quantidade_em_inspecao || 0))}`),
        { status: 400 });
    }
    retencaoAplicada = { bloqueada: bloqueiaTambem, emInspecao: -quantidade };
    saldoPosterior = saldoAnterior;
  } else if (tipo === 'DECISAO_INSPECAO') {
    // Correcao de review (Etapa 5): uma decisao de inspecao pode aprovar parte e reprovar parte
    // do MESMO retido (`quantidade` = total decidido, `quantidade_reprovada` = a parte dele que
    // vai para bloqueada). Fazer isso como duas chamadas independentes (LIBERACAO_INSPECAO
    // seguida de REPROVACAO_INSPECAO) abre uma janela ENTRE as duas onde uma decisao concorrente
    // pode consumir o em_inspecao pela metade — o resultado seria material reprovado liberado
    // como bom, ou saldo preso em quarentena para sempre se o segundo passo falhar. Aqui os dois
    // efeitos (baixa o retido inteiro, soma a parte reprovada em bloqueada) acontecem no MESMO
    // UPDATE condicional, atomico.
    const reprovadaQtd = Number(quantidade_reprovada || 0);
    if (reprovadaQtd < 0 || reprovadaQtd > quantidade) {
      throw Object.assign(
        new Error('A quantidade reprovada não pode ser negativa nem maior que a quantidade decidida') /* Etapa 382 (B1919): citava a coluna */,
        { status: 400 });
    }
    const claim = await dbGet(db, `UPDATE materiais_almoxarifado
      SET quantidade_em_inspecao = ${Q.qtdSql('COALESCE(quantidade_em_inspecao,0) - ?')},
          quantidade_bloqueada   = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND COALESCE(quantidade_em_inspecao,0) >= ? ${Q.FOLGA_SQL}
      RETURNING id`, [quantidade, reprovadaQtd, material_id, quantidade]);
    if (!claim) {
      throw Object.assign(
        new Error(`Quantidade em inspeção insuficiente: ${numeroPtBr(Q.qtd(material.quantidade_em_inspecao || 0))}`),
        { status: 400 });
    }
    retencaoAplicada = { bloqueada: reprovadaQtd, emInspecao: -quantidade };
    saldoPosterior = saldoAnterior;
  } else if (tipo === 'REMESSA_TERCEIRO') {
    // Guarda no proprio WHERE, como o resto do motor: mandar para fora mais do que esta disponivel
    // criaria retencao sem lastro fisico. `disponivelSql()` (sem alias) porque o UPDATE e de tabela
    // unica — e usar o helper garante que a conta e A MESMA das outras leituras do disponivel.
    const claim = await dbGet(db, `UPDATE materiais_almoxarifado
      SET quantidade_em_terceiros = ${Q.qtdSql('COALESCE(quantidade_em_terceiros,0) + ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND ${caixaSql.livreDeCaixaSql()} >= ? ${Q.FOLGA_SQL}
      RETURNING id`, [quantidade, material_id, quantidade]);
    if (!claim) {
      // Etapa 97 (T1, M2): o claim pelo livre de caixa; com caixa a literal mostra o livre e o sufixo.
      const regua = await lerReguaDaCaixa(db, material_id);
      throw Object.assign(
        new Error(temCaixa(regua)
          ? `Saldo disponível insuficiente para enviar ao terceiro: ${numeroPtBr(livreMostrado(regua.livre))} ${material.unidade}`
            + `${await sufixoDaCaixa(db, material_id, material.unidade)}`
          : `Saldo disponível insuficiente para enviar ao terceiro: ${numeroPtBr(await getSaldoDisponivel(material, db))} ${material.unidade}`),
        { status: 400 });
    }
    saldoPosterior = saldoAnterior; // o material continua sendo nosso: quantidade_atual nao muda
  } else if (tipo === 'RETORNO_TERCEIRO') {
    // Guarda no WHERE em vez de MAX(0,...), mesma razao do DESBLOQUEIO: saturar em silencio
    // devolveria ao disponivel menos do que o pedido sem ninguem saber. E a mensagem DIZ o numero
    // — sem ele o operador tem de adivinhar quanto ainda esta no terceiro (licao da Etapa 7).
    const claim = await dbGet(db, `UPDATE materiais_almoxarifado
      SET quantidade_em_terceiros = ${Q.qtdSql('COALESCE(quantidade_em_terceiros,0) - ?')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND COALESCE(quantidade_em_terceiros,0) >= ? ${Q.FOLGA_SQL}
      RETURNING id`, [quantidade, material_id, quantidade]);
    if (!claim) {
      throw Object.assign(
        new Error(`Retorno acima do que está no terceiro: ainda há ${numeroPtBr(Q.qtd(material.quantidade_em_terceiros || 0))} ${material.unidade} lá fora`),
        { status: 400 });
    }
    saldoPosterior = saldoAnterior;
  }

  let saldoAnteriorReal = saldoAnterior;
  let drenadasDoAjuste = []; // Etapa 256 (RN-256.01): [{ id, quantidade }] que o AJUSTE sem localizacao drenou
  // `seriesAfetadas` (Etapa 6b): populada só quando a entrada cria/reativa série. Escopo aberto
  // aqui (fora do try) de propósito — o catch abaixo precisa dela para compensar; para qualquer
  // tipo que não seja entrada com série ela permanece [] e a compensação vira no-op.
  let seriesAfetadas = [];
  // `seriesClaim` (Etapa 6b, Task 4): o equivalente de `seriesAfetadas` para o lado da SAÍDA —
  // populada quando a saída reivindica série(s) especificas. Mesmo escopo aberto: usada depois do
  // INSERT do ledger para vincular `movimentacao_saida_id`, no mesmo padrão de `seriesAfetadas`.
  let seriesClaim = [];
  // Etapa 62 (Fase 5): o fisico ANTERIOR de um AJUSTE com serie ja gravado — o catch amplo o restaura
  // (antes o comentario prometia a compensacao e so as series voltavam).
  let ajusteSerieFisicoAnterior = null;
  let result;

  // ── Compensação do catch AMPLO para o efeito FÍSICO (Etapa 6b, Task 4, fix round 1) ──────────
  // Achado do review: antes deste fix, o catch amplo só desfazia SÉRIE (`desfazerEntrada` na
  // entrada; nada na saída) quando o INSERT do ledger falhava DEPOIS que o crédito/débito físico
  // já tinha rodado. Na ENTRADA isso furava o próprio invariante que a etapa promete: a série
  // sumia (desfeita) e `quantidade_atual` continuava creditada — `presentes=0 != quantidade_atual
  // =N`. Na SAÍDA o mesmo buraco existe na direção oposta: sem isto, a série reivindicada e o
  // débito físico ficavam órfãos do movimento que os causou.
  //
  // - `entradaCreditoAplicado`: null até a entrada creditar `quantidade_atual`; guarda o que foi
  //   aplicado (quantidade e, se mexeu em custo médio, os valores ANTERIORES — capturados do
  //   `material` lido no topo da função, antes de qualquer efeito) para o catch reverter
  //   EXATAMENTE o que este movimento aplicou, não uma suposição.
  // - `saldoLinhasSaidaParaReverter` / `saidaFisicoAplicado`: os equivalentes para a SAÍDA.
  //   Setados pelo bloco de saída mais abaixo; ZERADOS por qualquer compensação que já rodou
  //   (local, no catch do claim de série, ou no claim de lote) — o catch amplo lê o estado destas
  //   variáveis e não repete uma compensação que já aconteceu.
  let entradaCreditoAplicado = null;
  // Etapa 104 (C186, B704): o ajuste COM endereco grava a contagem e, no fim, avisa se o total ficou abaixo da caixa.
  let ajusteComEndereco = false;
  let saldoLinhasSaidaParaReverter = [];
  let saidaFisicoAplicado = false;
  // Reverte SÓ o físico agregado (quantidade_atual [+ reserva]) desta saída — nunca a(s) linha(s)
  // de saldo por localização/lote, que cada chamador reverte à sua maneira. Hoisted para escopo de
  // função (fix round 1): tanto o catch LOCAL do claim de série quanto o catch AMPLO (INSERT do
  // ledger falhando depois de um claim já bem-sucedido) precisam poder chamá-la. Idempotente via
  // `saidaFisicoAplicado`: chamar duas vezes (uma localmente, outra no catch amplo) não desfaz o
  // físico duas vezes.
  const reverterFisicoDaSaida = async () => {
    if (!saidaFisicoAplicado) return;
    if (consumindoReserva) {
      // Achado do review round 1 (claim de lote): compensar só quantidade_atual não bastava
      // quando a saída consumia reserva — o claim da reserva e o débito de
      // quantidade_reservada/quantidade_atual já tinham acontecido. Sem desfazer os três, a
      // reserva ficava "queimada" (quantidade_utilizada maior, e às vezes status CONSUMIDA) sem
      // NENHUMA saída física real ter ocorrido — reserva de outra OS perdida, e o disponível do
      // material inflado (quantidade_reservada a menos do que deveria).
      await dbRun(db, `UPDATE materiais_almoxarifado
        SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')},
            quantidade_reservada = ${Q.qtdSql('COALESCE(quantidade_reservada,0) + ?')},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`, [quantidade, quantidade, material_id]);
      await dbRun(db, `UPDATE reservas_material_almoxarifado SET quantidade_utilizada = ${Q.qtdSql('MAX(0, quantidade_utilizada - ?)')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [quantidade, reserva_id]);
      // A reserva só vira CONSUMIDA dentro desta mesma chamada, quando zera — reverter para
      // ATIVA aqui é seguro porque o claim atômico do topo já exigiu status = 'ATIVA' para a
      // execução sequer chegar até este ponto.
      await dbRun(db, "UPDATE reservas_material_almoxarifado SET status = 'ATIVA', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'CONSUMIDA'", [reserva_id]);
    } else if (baixandoTerceiro) {
      // Devolve os DOIS efeitos do claim de PERDA_TERCEIRO/CONSUMO_TERCEIRO. Compensar so
      // quantidade_atual deixaria a retencao baixada sem a saida que a justificava — o oposto
      // exato do saldo orfao, e igualmente errado: o material voltaria ao disponivel como se nunca
      // tivesse ido para o terceiro.
      await dbRun(db, `UPDATE materiais_almoxarifado
        SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')},
            quantidade_em_terceiros = ${Q.qtdSql('COALESCE(quantidade_em_terceiros,0) + ?')},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`, [quantidade, quantidade, material_id]);
    } else if (baixandoBloqueado) {
      // Etapa 45 — espelho do bloco acima. Devolve os DOIS efeitos do claim: compensar so o fisico
      // deixaria o material de volta no galpao e FORA do bloqueio, ou seja, disponivel para sair —
      // material reprovado virando utilizavel por causa de uma falha no ledger.
      //
      // ⚠️ E POR ISSO `retencaoAplicada` NAO E USADO NESTE TIPO, embora ele mexa em coluna de
      // retencao: aquele mecanismo serve aos ramos que aplicam a retencao FORA do `try` (BLOQUEIO,
      // QUARENTENA e os de inspecao). Aqui a retencao e baixada DENTRO do claim, junto do fisico,
      // e quem a devolve e este ramo. Usar os dois compensaria EM DOBRO — a revisao do plano da 45
      // pegou isso antes de virar codigo: `bloqueada` voltaria a 6 para uma reprovacao de 3.
      // Etapa 69: vale IGUAL para a `SUCATA` com `doBloqueado` — mesmo claim, mesma compensacao,
      // e o mesmo motivo para NAO setar `retencaoAplicada` (o cenario (7) de
      // `sucataBloqueadoMotor.api.test.js` prende a igualdade exata).
      await dbRun(db, `UPDATE materiais_almoxarifado
        SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')},
            quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`, [quantidade, quantidade, material_id]);
    } else {
      await dbRun(db, `UPDATE materiais_almoxarifado
        SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [quantidade, material_id]);
    }
    saidaFisicoAplicado = false;
  };

  // Envolve aplicação física + linha de saldo + INSERT do ledger: se a série já foi criada
  // (entradaSeries rodou) e QUALQUER passo posterior falhar (custo médio, getOrCreateSaldo,
  // o próprio INSERT), a série tem de ser desfeita — senão fica uma série EM_ESTOQUE sem
  // contrapartida no físico, furando o invariante COUNT(série) == quantidade_atual.
  try {
  // A lista literal que existia aqui era, letra por letra, TIPOS_RETENCAO + TRANSFERENCIA — e
  // manter as duas em paralelo significava que todo tipo de retencao novo tinha de ser lembrado
  // em DOIS lugares, com a falha silenciosa de esquecer o segundo (o tipo cairia no bloco fisico e
  // escreveria linha de saldo para um movimento que nao mexe no fisico). Derivar mata a
  // duplicacao: REMESSA_TERCEIRO/RETORNO_TERCEIRO (Etapa 8b) entram sozinhos.
  if (!TIPOS_RETENCAO.includes(tipo) && tipo !== 'TRANSFERENCIA') {
    if (tiposSaida.includes(tipo)) {
      // Decremento atômico: o próprio UPDATE valida o disponível sob o lock de linha do
      // SQLite, fechando a janela de corrida entre a leitura acima e a escrita. RETURNING
      // captura o quantidade_atual pós-update NA MESMA instrução — uma SELECT separada
      // reabriria uma segunda janela de corrida entre o UPDATE e a leitura do saldo, que é
      // o que vai para o par saldo_anterior/saldo_posterior do livro, da auditoria e da resposta.
      if (consumindoReserva) {
        // ── Consumo contra reserva ──
        // Reivindica a reserva PRIMEIRO: é o recurso escasso específico desta saída, e o
        // UPDATE condicional impede que duas entregas concorrentes consumam o mesmo saldo
        // reservado. `saldo` da reserva = quantidade - quantidade_utilizada.
        const reserva = await dbGet(db, `UPDATE reservas_material_almoxarifado
          SET quantidade_utilizada = ${Q.qtdSql('quantidade_utilizada + ?')}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND material_id = ? AND status = 'ATIVA'
            AND (quantidade - COALESCE(quantidade_utilizada,0)) >= ? - ${EPS}
          RETURNING quantidade, quantidade_utilizada`,
          [quantidade, reserva_id, material_id, quantidade]);
        if (!reserva) {
          const atual = await dbGet(db, 'SELECT quantidade, quantidade_utilizada, status FROM reservas_material_almoxarifado WHERE id = ? AND material_id = ?', [reserva_id, material_id]);
          if (!atual) throw Object.assign(new Error('Reserva não encontrada para este material'), { status: 400 });
          if (atual.status !== 'ATIVA') throw Object.assign(new Error(`Reserva ${atual.status.toLowerCase()} não pode ser consumida`), { status: 400 });
          const saldoReserva = Q.qtd(atual.quantidade - (atual.quantidade_utilizada || 0));
          throw Object.assign(new Error(`Quantidade acima do saldo da reserva: ${numeroPtBr(saldoReserva)} ${material.unidade}`), { status: 400 });
        }

        // Agora o material: baixa o físico E o reservado juntos, porque a quantidade sai do
        // estoque e deixa de estar reservada na mesma operação. A guarda exige apenas que o
        // disponível não fique negativo IGNORANDO a parte reservada que está sendo consumida —
        // por isso `+ ?` (a quantidade) no cálculo.
        //
        // Etapa 8b: o `+ ?` ficava DENTRO da subtração escrita à mão; agora a subtração vem de
        // `disponivelSql()` e o `+ ?` ficou FORA dos parênteses. Soma e subtração comutam, e a
        // ORDEM DOS PLACEHOLDERS no texto do statement não mudou (id, permiteNegativo, `+`, `>=`),
        // então os parâmetros abaixo continuam os mesmos — é o único claim do motor onde a conta
        // aparece somada, e trocar essa ordem faria a guarda comparar números invertidos em
        // silêncio.
        const rowRes = await dbGet(db, `UPDATE materiais_almoxarifado
          SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')},
              quantidade_reservada = ${Q.qtdSql('MAX(0, COALESCE(quantidade_reservada,0) - ?)')},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND (? = 1 OR (${disponivelSql()} + ?) >= ? ${Q.FOLGA_SQL})
          RETURNING quantidade_atual`,
          [quantidade, quantidade, material_id, permiteNegativo ? 1 : 0, quantidade, quantidade]);
        if (!rowRes) {
          // Não há transação neste serviço (padrão do módulo: UPDATE condicional único).
          // Compensa a reivindicação acima à mão para não deixar a reserva consumida sem a
          // baixa correspondente de estoque.
          await dbRun(db, `UPDATE reservas_material_almoxarifado SET quantidade_utilizada = ${Q.qtdSql('MAX(0, quantidade_utilizada - ?)')} WHERE id = ?`, [quantidade, reserva_id]);
          throw Object.assign(new Error(`Saldo físico insuficiente para consumir a reserva. Disponível: ${numeroPtBr(await getSaldoDisponivel(material, db))} ${material.unidade}`), { status: 400 });
        }
        saldoPosterior = rowRes.quantidade_atual;
        saidaFisicoAplicado = true;

        // Reserva zerada não deve seguir ATIVA segurando saldo (reserva zumbi).
        // Etapa 67 (Fase 5): com tolerancia EPS — a soma de 0,1 dez vezes da 0,9999999999999999, e
        // `<= 0` deixava a reserva ATIVA para sempre com 1,1e-16 de saldo. A sobra (>= 0) sai do
        // reservado do material junto, e o reservado que sobra <= EPS vira zero.
        // Etapa 96 (Fase 5, R1): a sobra ARREDONDADA — a reserva legada de 1/3 (0.3333333333333333) consumida pelos
        // 0,333333 que a entrega arredondada manda sobrava 3,3e-7 > EPS e ficava ATIVA para sempre (zumbi).
        const sobraReserva = reserva.quantidade - reserva.quantidade_utilizada;
        if (Q.qtd(sobraReserva) <= 0) {
          await dbRun(db, "UPDATE reservas_material_almoxarifado SET status = 'CONSUMIDA', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [reserva_id]);
          const sobra = Math.max(0, sobraReserva);
          await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_reservada = ${RESERVADA_MENOS_SQL},
            updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [sobra, sobra, sobra, material_id]);
        }
      } else if (baixandoTerceiro) {
        // Baixa fisico E retencao NO MESMO UPDATE — molde de DECISAO_INSPECAO, e pela mesma razao:
        // como duas chamadas independentes, uma decisao concorrente poderia consumir o em_terceiros
        // pela metade, e o resultado seria material baixado do fisico com retencao presa para
        // sempre (ou o contrario). As duas guardas no WHERE: nao baixar mais do que esta la fora, e
        // nao negativar o fisico. `permiteNegativo` NAO se aplica aqui de proposito — o que esta no
        // terceiro e uma quantidade conhecida e finita; "perdi 40 de uma remessa de 30" e erro de
        // digitacao, nao operacao com saldo negativo.
        const rowT = await dbGet(db, `UPDATE materiais_almoxarifado
          SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')},
              quantidade_em_terceiros = ${Q.qtdSql('COALESCE(quantidade_em_terceiros,0) - ?')},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND COALESCE(quantidade_em_terceiros,0) >= ? ${Q.FOLGA_SQL} AND quantidade_atual >= ? ${Q.FOLGA_SQL}
          RETURNING quantidade_atual`,
          [quantidade, quantidade, material_id, quantidade, quantidade]);
        if (!rowT) {
          throw Object.assign(
            new Error(`Baixa acima do que está no terceiro: há ${numeroPtBr(Q.qtd(material.quantidade_em_terceiros || 0))} `
              + `${material.unidade} nessa situação (físico: ${numeroPtBr(Q.qtd(material.quantidade_atual))})`),
            { status: 400 });
        }
        saldoPosterior = rowT.quantidade_atual;
        saidaFisicoAplicado = true;
      } else if (baixandoBloqueado) {
        // Etapa 45 — molde EXATO do bloco acima, com `quantidade_bloqueada` no lugar. As duas
        // guardas no proprio WHERE, e pelas mesmas duas razoes: nao devolver mais do que a
        // inspecao reteve, e nao negativar o fisico. `permiteNegativo` NAO se aplica aqui de
        // proposito — o que esta bloqueado e quantidade conhecida e finita, e "devolvi 40 de uma
        // reprovacao de 3" e erro de digitacao, nao operacao com saldo negativo.
        //
        // ⚠️ E a mensagem diz os DOIS numeros. Com so um deles, o operador nao sabe qual das duas
        // condicoes falhou — e `bloqueada > atual` e estado alcancavel neste modulo.
        // ⚠️ O claim tolera EPSILON, e a tolerancia e PAR com a da precedencia em
        // `nonConformityService.efeitoExecucaoPrevisto` — as duas tem de concordar, ou o conserto
        // do CRITICAL so muda o sintoma de lugar. Com a precedencia tolerante e o claim cru,
        // devolver 3.4 de um pool que a aritmetica deixou em 3.3999999999999995 deixaria de
        // responder "ja havia saido do bloqueio" (200 mentindo) e passaria a estourar no motor,
        // derrubando a execucao e trancando o documento em PENDENTE. Trocar um defeito silencioso
        // por um beco nao e conserto.
        //
        // O raio e SO este ramo: `baixandoBloqueado` vale para um unico tipo (e, desde a Etapa 69,
        // para a `SUCATA` cujo chamador declara `doBloqueado` no 4o argumento). Afrouxar por
        // epsilon todo claim de saida do motor e decisao de outro tamanho, e nao desta etapa.
        const rowB = await dbGet(db, `UPDATE materiais_almoxarifado
          SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')},
              quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) - ?')},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND COALESCE(quantidade_bloqueada,0) >= ? - ${EPSILON_DIVERGENCIA}
            AND quantidade_atual >= ? - ${EPSILON_DIVERGENCIA}
          RETURNING quantidade_atual`,
          [quantidade, quantidade, material_id, quantidade, quantidade]);
        if (!rowB) {
          // Etapa 69: a literal nomeia a OPERACAO — "Devolucao acima..." numa sucata mandaria o
          // operador procurar uma devolucao que ninguem pediu. Os dois numeros continuam.
          const oQue = tipo === 'SUCATA' ? 'Sucateamento' : 'Devolução';
          throw Object.assign(
            new Error(`${oQue} acima do que está bloqueado: há ${numeroPtBr(Q.qtd(material.quantidade_bloqueada || 0))} `
              + `${material.unidade} bloqueado(s) (físico: ${numeroPtBr(Q.qtd(material.quantidade_atual))})`),
            { status: 400 });
        }
        saldoPosterior = rowB.quantidade_atual;
        saidaFisicoAplicado = true;
      } else {
      // Etapa 97 (T1, B491/B492): o claim da saida comum pelo livre de caixa (a regua de hoje so com a marca do 4o
      // argumento — a entrega e o par da devolucao).
      const row = await dbGet(db, `UPDATE materiais_almoxarifado
        SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND ${reguaDeHoje ? `(? = 1 OR ${disponivelSql()} >= ? ${Q.FOLGA_SQL})` : guardaSaidaPelaCaixaSql()}
        RETURNING quantidade_atual`,
        reguaDeHoje ? [quantidade, material_id, permiteNegativo ? 1 : 0, quantidade]
          : [quantidade, material_id, permiteNegativo ? 1 : 0, quantidade, quantidade]);
      if (!row) {
        const regua = reguaDeHoje ? null : await lerReguaDaCaixa(db, material_id);
        if (temCaixa(regua)) {
          throw Object.assign(new Error(`Saldo insuficiente. Disponível: ${numeroPtBr(livreMostrado(livreParaSaida(regua, permiteNegativo)))} `
            + `${material.unidade}${await sufixoDaCaixa(db, material_id, material.unidade)}`), { status: 400 });
        }
        throw Object.assign(new Error(`Saldo insuficiente. Disponível: ${numeroPtBr(await getSaldoDisponivel(material, db))} ${material.unidade}`), { status: 400 });
      }
      saldoPosterior = row.quantidade_atual;
      saidaFisicoAplicado = true;
      }
    } else if (tiposEntrada.includes(tipo)) {
      // Serie (Etapa 6b): cria/reativa as N series ANTES do credito fisico — se a lista tiver
      // duplicata ou serie ja em estoque, entradaSeries falha e NADA do credito abaixo roda.
      // localizacao_id usa a MESMA resolucao que a linha de saldo vai usar mais abaixo
      // (locEntrada, calculado de novo la por ser uma funcao pura sem efeito colateral).
      if (serieObrigatoria) {
        seriesAfetadas = await seriesService.entradaSeries(db, user, {
          material_id, numeros: seriesEntrada, lote_id: loteIdFinal,
          localizacao_id: resolveLocalizacaoEntrada(material, localizacao_destino_id) || null,
          movimentacao_id: null,
        });
      }
      if (custoInformado && custoInformado > 0) {
        const row = await dbGet(db, `UPDATE materiais_almoxarifado SET
            quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')},
            custo_medio = CASE WHEN quantidade_atual > 0
              THEN ROUND(((quantidade_atual * ${custoUnitarioSql()}) + (? * ?)) / (quantidade_atual + ?), 4)
              ELSE ? END,
            custo_unitario = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
          RETURNING quantidade_atual`,
          [quantidade, quantidade, custoInformado, quantidade, custoInformado, custoInformado, material_id]);
        saldoPosterior = row.quantidade_atual;
        // `entradaCreditoAplicado` (fix round 1): guarda custo_medio/custo_unitario ANTERIORES
        // (do `material` lido no topo da função) para o catch amplo poder restaurar os valores
        // exatos, não só zerar a quantidade — este UPDATE mexeu nos três campos juntos.
        entradaCreditoAplicado = {
          quantidade: parseFloat(quantidade), custoAplicado: true,
          custoMedioAnterior: material.custo_medio, custoUnitarioAnterior: material.custo_unitario,
          saldoLinhaId: null,
        };
      } else {
        // entrada sem custo informado: comportamento atual (só quantidade), inalterado
        const row = await dbGet(db, `UPDATE materiais_almoxarifado
          SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? RETURNING quantidade_atual`, [quantidade, material_id]);
        saldoPosterior = row.quantidade_atual;
        entradaCreditoAplicado = { quantidade: parseFloat(quantidade), custoAplicado: false, saldoLinhaId: null };
      }
    } else if (tiposAjuste.includes(tipo) && localizacao_destino_id) {
      // AJUSTE escopado a uma localização: define o saldo APENAS daquela localização (não o
      // total do material) e recalcula o total a partir da soma de TODAS as localizações/lotes
      // — inclui o caso de zerar (quantidade 0), daí `syncMaterialTotals` contar linhas em vez de
      // exigir total > 0.
      //
      // Round 3 (decisão de negócio do cliente, não achado técnico): esta task chegou a trocar
      // isto por um delta local (round 2), argumentando que a soma era uma segunda fonte de
      // verdade frágil. Tecnicamente funcionava, mas a SEMÂNTICA estava errada: o cliente decidiu
      // que contagem por localização REDEFINE o saldo do material — "aqui tem 40" quer dizer que
      // o total daquele lugar é 40, e o total do material é a soma de tudo que se sabe onde está,
      // não um incremento sobre o que havia antes sem endereço. É exatamente a semântica
      // "soma das linhas é a verdade" que `syncMaterialTotals` implementa. Restaurada.
      // loteIdFinal (Etapa 6, Task 3): AJUSTE citando lote define o saldo daquela linha de lote
      // específica; sem lote, loteIdFinal é null e o comportamento é o de sempre.
      // Etapa 51 (RN-04): checa ANTES de escrever se o total projetado ficaria negativo num material
      // que não permite — e se as linhas sem lote negativas ("sem localização atribuída") cobrem a
      // diferença. Só recusa se nem absorvendo o total chega a 0; senão absorve depois do SET.
      // Etapa 54 (RN-03): numa localização INATIVA o ajuste só reduz ou zera — subir saldo nela
      // recriaria o estado "inativa e ocupada" que a Etapa 52 fechou (o mapa não mostra).
      const locAjuste = await dbGet(db, 'SELECT codigo, ativo FROM localizacoes_almoxarifado WHERE id = ?', [localizacao_destino_id]);
      if (locAjuste && Number(locAjuste.ativo) !== 1) {
        const atualAqui = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
          WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [material_id, localizacao_destino_id, loteIdFinal || null]);
        // Fase 5: o teto e max(atual, 0) — numa linha NEGATIVA (saida de origem inativa com saldo
        // negativo permitido), zerar e subir em relacao a ela, e ficaria preso para sempre.
        if (parseFloat(quantidade) > Math.max(Number(atualAqui.q) || 0, 0) + EPS) {
          throw Object.assign(new Error(
            `Localização ${locAjuste.codigo} está inativa — o ajuste só pode reduzir ou zerar o saldo dela`,
          ), { status: 400 });
        }
      }
      if (!permiteNegativo) {
        const chave = [material_id, localizacao_destino_id, loteIdFinal || null];
        const proj = await dbGet(db, `SELECT
            COALESCE(SUM(CASE WHEN localizacao_id IS ? AND lote_id IS ? THEN 0 ELSE quantidade END), 0) as outras,
            COALESCE(SUM(CASE WHEN lote_id IS NULL AND quantidade < 0 AND NOT (localizacao_id IS ? AND lote_id IS ?)
                              THEN -quantidade ELSE 0 END), 0) as absorvivel
          FROM estoque_saldo_almoxarifado WHERE material_id = ?`,
        [chave[1], chave[2], chave[1], chave[2], material_id]);
        const totalProjetado = (Number(proj.outras) || 0) + parseFloat(quantidade);
        if (totalProjetado < -EPS && totalProjetado + (Number(proj.absorvivel) || 0) < -EPS) {
          throw Object.assign(new Error(
            `Ajuste deixaria o saldo do material negativo (${numeroPtBr(totalProjetado)}). O material não permite saldo negativo.`,
          ), { status: 400 });
        }
      }
      const saldo = await getOrCreateSaldo(db, material_id, localizacao_destino_id, loteIdFinal);
      await dbRun(db, 'UPDATE estoque_saldo_almoxarifado SET quantidade = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [parseFloat(quantidade), saldo.id]);
      if (!permiteNegativo) await absorverNegativosSemLote(db, material_id, { excluirId: saldo.id });
      await syncMaterialTotals(db, material_id);
      const atual = await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [material_id]);
      saldoPosterior = atual.quantidade_atual;
      ajusteComEndereco = true;
    } else if (tiposAjuste.includes(tipo)) { // AJUSTE sem localização — define valor absoluto (last-writer-wins é aceitável para ajuste)
      // Etapa 62 (RN-01): as series ANTES do SET do fisico — uma recusa aqui nao deixa o fisico
      // mudado; e se algo falhar depois, o catch amplo desfaz as series E restaura o fisico.
      if (serieAjuste && serieAjusteDelta > 0) {
        seriesAfetadas = await seriesService.entradaSeries(db, user, {
          material_id, numeros: seriesEntrada, lote_id: loteIdFinal, localizacao_id: material.localizacao_padrao_id || null, movimentacao_id: null,
        });
      } else if (serieAjuste && serieAjusteDelta < 0) {
        seriesClaim = await seriesService.claimSaidaSeries(db, user, {
          material_id, serie_ids: serieIdsSaida, lote_id: loteIdFinal, tipo, movimentacao_id: null,
        });
      }
      if (serieAjuste) {
        // Fase 5 (corrida): o fisico e um VALOR ABSOLUTO e as series mudam pela DIFERENCA — duas abas
        // (ou um ajuste e uma entrega) lendo as mesmas presentes quebravam o invariante (fisico 4,
        // presentes 6). So grava se as presentes, JA com as series deste ajuste, batem com o novo
        // total; senao 409 e o catch amplo desfaz as series. Mesmo padrao da regularizacao.
        const r = await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_atual = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND (SELECT COUNT(*) FROM series_almoxarifado WHERE material_id = ? AND status IN ('EM_ESTOQUE','BLOQUEADA')) = ?`,
        [saldoPosterior, material_id, material_id, saldoPosterior]);
        if (!r.changes) {
          throw Object.assign(new Error('as series do material mudaram durante o ajuste — recarregue e tente de novo'), { status: 409 });
        }
        ajusteSerieFisicoAnterior = saldoAnterior;
      } else {
        await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [saldoPosterior, material_id]);
      }
    } else {
      // Tipo neutro ao saldo (ex.: RETRABALHO) — achado do review final: este ramo antes caía
      // no "else" de AJUSTE acima e disparava um UPDATE...SET quantidade_atual = <valor lido no
      // início da função>, um last-writer-wins stale que podia sobrescrever saldo alterado por
      // outra transação concorrente. Tipos aqui não devem tocar quantidade_atual — saldoPosterior
      // permanece = saldoAnterior (setado no topo da função); o movimento ainda é registrado.
    }

    // saldo_anterior derivado do valor real pós-update (não da leitura pré-corrida):
    // entrada: anterior = posterior - qtd; saída: anterior = posterior + qtd; ajuste: mantém a leitura inicial.
    if (tiposEntrada.includes(tipo)) saldoAnteriorReal = Q.qtd(saldoPosterior - parseFloat(quantidade));
    else if (tiposSaida.includes(tipo)) saldoAnteriorReal = Q.qtd(saldoPosterior + parseFloat(quantidade));
    else saldoAnteriorReal = saldoAnterior;

    const locEntrada = tiposEntrada.includes(tipo) ? resolveLocalizacaoEntrada(material, localizacao_destino_id) : null;
    const locSaida = tiposSaida.includes(tipo) ? resolveLocalizacaoSaida(material, localizacao_origem_id) : null;

    // A linha de saldo por localização/lote é criada numa entrada/saída — mesmo sem localização
    // nem lote — desde o round 1 desta task (achado do review round 1). ESTRITAMENTE
    // NECESSÁRIO de novo a partir do round 3: `syncMaterialTotals` (chamada pelo
    // AJUSTE-com-localização e pelo estorno de qualquer AJUSTE, ver mais abaixo) recalcula
    // quantidade_atual pela SOMA de TODAS as linhas do material — se só PARTE das entradas/saídas
    // criasse linha, a soma ficaria PARCIAL e um AJUSTE-com-localização (ou o estorno dele)
    // sobrescreveria quantidade_atual com essa soma incompleta, evaporando a parte "invisível".
    // (O round 2 chegou a trocar essa reconciliação por um delta local, que não dependia desta
    // linha sempre existir — mas o cliente decidiu que a soma É a semântica de negócio correta:
    // contagem por localização redefine o saldo, não soma ao que havia sem endereço. Ver o
    // comentário no ramo AJUSTE-com-localização, abaixo.)
    //
    // ÚNICA EXCEÇÃO, e ela não fura a invariante (review final da Etapa 6): a SAÍDA com lote em
    // material que não permite negativo não cria linha nenhuma — ela DEBITA linhas que já existem
    // (`claimSaldoDoLote`). O que `syncMaterialTotals` precisa é que `quantidade_atual` e a soma
    // das linhas andem juntas, e andam: o claim tira do conjunto exatamente o mesmo que foi
    // tirado do total. Criar a linha ali era o que deixava um `(loc, lote, 0)` para trás em toda
    // saída RECUSADA.
    if (tiposEntrada.includes(tipo)) {
      const saldo = await getOrCreateSaldo(db, material_id, locEntrada, loteIdFinal);
      await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [quantidade, saldo.id]);
      // fix round 1: guarda a linha para o catch amplo poder reverter esta linha especifica se o
      // INSERT do ledger falhar depois — `entradaCreditoAplicado` so existe quando serieObrigatoria
      // ou nao, entao a guarda aqui e so defensiva (este ramo sempre roda pra ENTRADA).
      if (entradaCreditoAplicado) entradaCreditoAplicado.saldoLinhaId = saldo.id;
    }
    if (tiposSaida.includes(tipo)) {
      // `saldoLinhasSaidaParaReverter` (Etapa 6b, Task 4; hoisted no fix round 1): registra a(s)
      // linha(s) de saldo que este bloco efetivamente debitou, para a compensação do claim de
      // série logo abaixo (ou o catch amplo, se o INSERT do ledger falhar depois) poder devolver
      // exatamente o que foi tirado. O claim de LOTE autocompensa as próprias linhas quando RECUSA
      // (`ok: false`, esvaziando o rastreador); quando uma linha LANÇA no meio (erro de banco), as
      // já debitadas estão no rastreador e quem as devolve é o catch amplo (Etapa 119, C249). Aqui
      // o débito físico já teve SUCESSO quando o claim de série roda, então a reversão da(s)
      // linha(s) é responsabilidade de quem debitou.
      // Etapa 265 (C545, RN-265.10/.11; B1626): a saida avulsa (so quem declara `saidaPelaSerie`, a v2) de material com serie, SEM
      // origem e sem saldo negativo, baixa da prateleira de cada serie (uma baixa por prateleira, guarda no WHERE) quando o registro das
      // series serve (`fatiasDaSerieNaSaida`); senao, o claim de sempre logo abaixo. Antes a serie de B saia e a linha de A (a maior)
      // baixava: A com peca que nao existe, B com serie sem saldo. O rastreador e o de sempre: o catch amplo devolve as linhas e o fisico,
      // e o registro da 257 grava de onde saiu (o estorno devolve a cada prateleira).
      const fatiasDaSerie = (opcoes.saidaPelaSerie === true && serieObrigatoria && !localizacao_origem_id && !permiteNegativo
        && !baixandoTerceiro && !baixandoBloqueado && ['SAIDA', 'PERDA'].includes(tipo))
        ? await fatiasDaSerieNaSaida(db, material, serieIdsSaida, loteIdFinal) : null;
      if (fatiasDaSerie) {
        saldoLinhasSaidaParaReverter = [];
        for (const f of fatiasDaSerie) {
          // eslint-disable-next-line no-await-in-loop
          const claimFatia = await dbGet(db, `UPDATE estoque_saldo_almoxarifado
            SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND quantidade >= ? ${Q.FOLGA_SQL}
            RETURNING id`, [f.n, f.saldo_id, f.n]);
          if (!claimFatia) {
            throw Object.assign(new Error(`O saldo da prateleira ${f.codigo} mudou durante a saída — recarregue e tente de novo`),
              { status: 409 });
          }
          saldoLinhasSaidaParaReverter.push({ id: f.saldo_id, quantidade: f.n });
        }
      } else if (loteIdFinal && !permiteNegativo) {
        // Guarda no WHERE, como o resto do motor. Sem isto a subtracao negativa a linha do lote em
        // silencio: a guarda de saldo insuficiente la em cima compara com o disponivel do
        // MATERIAL, e o total do material (debitado direto, sem depender desta linha) continua
        // coerente e nada denuncia (reproduzido em 2026-08-09: lote B com 2 aceitou saida de 10 e
        // ficou em -8).
        // O claim e contra o CONJUNTO de linhas do lote, nao contra uma linha so, e NAO cria linha
        // — ver a docstring de `claimSaldoDoLote` para os dois motivos (alinhar com o saldo
        // agregado que a tela mostra; e nao deixar linha zerada atras de toda saida recusada).
        // Etapa 119 (C249): o rastreador da compensacao vai como acumulador (a linha ja debitada entra nele).
        saldoLinhasSaidaParaReverter = [];
        const claim = await claimSaldoDoLote(db, material_id, loteIdFinal, locSaida, quantidade,
          { aplicados: saldoLinhasSaidaParaReverter, bloqueadasPorUltimo: saidaDoLoteSemOrigem });
        if (!claim.ok) {
          // O físico do material já foi debitado acima (linha ~439-452/rowRes quando a saída
          // consumia reserva, ou ~460-468 no caminho simples) antes deste claim rodar — não há
          // transação neste módulo, então recusar aqui sem devolver deixaria quantidade_atual
          // debitado sem contrapartida (trocaria um bug pelo outro). Compensa antes de lançar.
          await reverterFisicoDaSaida();
          throw Object.assign(
            new Error(`Saldo insuficiente no lote ${loteCodigoFinal}. Disponível: ${numeroPtBr(claim.disponivel)} ${material.unidade}`),
            { status: 400 });
        }
      } else if (!loteIdFinal) {
        // Etapa 51 (RN-01/02): sem lote, a saída drena os ENDEREÇOS com saldo (a origem declarada
        // ou a padrão primeiro) e só o resto vai para a linha "sem localização atribuída". A
        // condição é `!loteIdFinal`, e não o `else` inteiro: este ramo também atendia saída COM
        // lote de material que permite negativo, que segue no ramo de baixo (Fase 2, IMPORTANT 3).
        // Etapa 118 (Fase 5, I-3): o rastreador da compensacao vai como acumulador (a linha ja debitada entra nele).
        saldoLinhasSaidaParaReverter = [];
        await claimSaldoSemLote(db, material_id, locSaida, quantidade, { aplicados: saldoLinhasSaidaParaReverter });
      } else {
        // Com lote em material que permite saldo negativo: a linha continua sendo criada, porque
        // aqui ela PODE ficar negativa e precisa existir para `syncMaterialTotals` somar.
        const saldo = await getOrCreateSaldo(db, material_id, locSaida, loteIdFinal);
        await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [quantidade, saldo.id]);
        saldoLinhasSaidaParaReverter = [{ id: saldo.id, quantidade }];
      }
      // Etapa 56 (Fase 5, reproduzido por sonda): a checagem de saldo da origem CONFIRMADA roda antes
      // do claim, com varios await no meio — duas saidas de 10 confirmadas em A (A:10, B:50) passavam
      // as duas, e a segunda drenava B gravando codigo_lido_origem = A. Confere DEPOIS do claim que
      // tudo saiu da origem; se nao, o catch amplo abaixo compensa as linhas e o fisico.
      const origemConferida = confirmadoOrigem || codigoOrigemEstrita;
      if (origemConferida && saldoLinhasSaidaParaReverter.length) {
        const ids = saldoLinhasSaidaParaReverter.map((l) => l.id);
        const fora = await dbGet(db, `SELECT COUNT(*) as n FROM estoque_saldo_almoxarifado
          WHERE id IN (${ids.map(() => '?').join(',')}) AND (localizacao_id IS NULL OR localizacao_id <> ?)`,
        [...ids, localizacao_origem_id]);
        if (Number(fora.n) > 0) {
          throw Object.assign(new Error(
            `O saldo em ${origemConferida} mudou durante a saída e não cobre mais a quantidade — confira e tente de novo`,
          ), { status: 400 });
        }
      }

      // Serie (Etapa 6b, Task 4): reivindica as series ESPECIFICAS depois que o debito fisico ja
      // aconteceu acima (agregado + linha de saldo) — cardinalidade (N series para N unidades) ja
      // foi validada mais cedo por `serieObrigatoria`, entao aqui e so o claim linha a linha.
      // `claimSaidaSeries` JA se autocompensa por dentro (nao deixa claim parcial de series numa
      // falha no meio da lista — ver a docstring dela), mas o debito FISICO desta saida (linha(s)
      // de saldo + quantidade_atual [+ reserva]) e responsabilidade DESTE bloco reverter: nao ha
      // transacao neste modulo, e sem isto uma serie de outro material, BLOQUEADA, ou fora do
      // lote da saida deixaria quantidade_atual debitado sem contrapartida — exatamente o Critical
      // do review da Task 3 (saida aceitava serie_ids, debitava o saldo, e nunca tocava
      // series_almoxarifado; aqui e o inverso perigoso: se so o saldo fosse debitado e a serie
      // recusada, o invariante COUNT(serie)==quantidade_atual quebraria do mesmo jeito).
      if (serieObrigatoria) {
        try {
          seriesClaim = await seriesService.claimSaidaSeries(db, user, {
            material_id, serie_ids: serieIdsSaida, lote_id: loteIdFinal, tipo, movimentacao_id: null,
          });
        } catch (e) {
          // Compensação LOCAL: o claim de série falhou aqui mesmo (não é o caso do INSERT do
          // ledger falhando depois — esse é tratado pelo catch amplo, mais abaixo). Depois de
          // compensar, ZERA `saldoLinhasSaidaParaReverter` (e `reverterFisicoDaSaida` já zera
          // `saidaFisicoAplicado` sozinha) — fix round 1: sem isto, o catch amplo (que também olha
          // essas variáveis) tentaria reverter de novo o que esta compensação local já reverteu.
          // Etapa 119 (Fase 5, revisores 1 e 2; RN-10): CONSOME o rastreador linha a linha. Zerar só no fim deixava, com o 2o
          // credito falhando (uma falha de banco so, depois da recusa de negocio da serie), o rastreador cheio — e o catch amplo
          // creditava de novo a linha ja devolvida (medido: lote em A 3 e B 3, serie de outro lote -> A com 3 a mais; sem lote,
          // o mesmo). Anterior a etapa.
          while (saldoLinhasSaidaParaReverter.length) {
            const l = saldoLinhasSaidaParaReverter[0];
            await dbRun(db, `UPDATE estoque_saldo_almoxarifado
              SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              [l.quantidade, l.id]);
            saldoLinhasSaidaParaReverter.shift();
          }
          await reverterFisicoDaSaida();
          throw e;
        }
      }
    }
    if (tiposAjuste.includes(tipo) && !localizacao_destino_id) {
      // AJUSTE sem localização define quantidade_atual por um valor absoluto sem dizer onde ele
      // está — mas a linha de saldo "sem localização/lote" (ou a da localização padrão, se
      // houver) tem de acompanhar esse valor, senão a soma que `syncMaterialTotals` faz no
      // próximo AJUSTE-com-localização (ou no estorno de qualquer AJUSTE) não vê essa parte do
      // físico (achado do review round 3 — ver docstring de `syncSaldoLocalizacaoPadrao`).
      // AJUSTE COM localização já escreveu na localização certa acima — chamar isto aqui
      // reescreveria a localização padrão por engano.
      // Etapa 256 (RN-256.01): as linhas drenadas ficam para a gravacao depois do livro (o estorno as devolve).
      drenadasDoAjuste = await syncSaldoLocalizacaoPadrao(db, material_id, loteIdFinal, { drenar: true });
    }
  }

  // Etapa 265 (C76, RN-265.04): depois de o saldo mudar de prateleira, cada serie conferida passa a constar no destino. Guarda no WHERE
  // com o que foi conferido (material, presente, lote, prateleira de antes): dentro da trava nada a muda no meio, mas, se mudar, 409 e o
  // catch amplo devolve as series ja movidas e as linhas.
  if (tipo === 'TRANSFERENCIA') {
    for (const s of seriesTransferidas) {
      // eslint-disable-next-line no-await-in-loop
      const movida = await dbGet(db, `UPDATE series_almoxarifado SET localizacao_id = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND material_id = ? AND status IN ${SERIE_PRESENTE_SQL} AND lote_id IS ? AND localizacao_id IS ?
        RETURNING id`, [localizacao_destino_id, s.id, material_id, loteIdFinal || null, s.anterior]);
      if (!movida) {
        throw Object.assign(new Error(`A série ${s.numero} mudou durante a transferência — recarregue e tente de novo`), { status: 409 });
      }
      seriesMovidas.push(s);
    }
  }

  result = await dbRun(db, `INSERT INTO movimentacoes_almoxarifado
    (material_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia, observacoes,
     usuario_id, usuario_nome, localizacao_origem_id, localizacao_destino_id, lote, lote_id, unidade,
     projeto_id, os_id, cliente_id, documento_vinculado, justificativa, reserva_id, recebimento_id, requisicao_id,
     centro_custo_id, emergencial, regularizacao_pendente, codigo_lido_origem, codigo_lido_destino, motivo_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    material_id, tipo, quantidade, Q.qtd(saldoAnteriorReal), Q.qtd(saldoPosterior),
    motivo || null, referencia || null, observacoes || null,
    user.id, user.nome || user.email,
    localizacao_origem_id || null, localizacao_destino_id || null, loteCodigoFinal, loteIdFinal, material.unidade,
    projeto_id || null, os_id || null, cliente_id || null,
    documento_vinculado || null, justificativa || null,
    reserva_id || null, recebimento_id || null, requisicao_id || null,
    centro_custo_id || null, emergencial ? 1 : 0, regularizacaoPendente, confirmadoOrigem, confirmadoDestino,
    motivo_id || null,
  ]);
  } catch (e) {
    // Compensa ANTES de relançar — o caminho de entrada/saída com série termina aqui dentro
    // (aplicação física + linha de saldo + INSERT do ledger), então qualquer falha nesse trecho
    // (inclusive o próprio INSERT) precisa desfazer o que já rodou, senão fica série órfã do
    // físico (ou o inverso) e o invariante COUNT(série) == quantidade_atual quebra.
    //
    // Fix round 1 (achado do review da Task 4): até aqui, este catch só desfazia SÉRIE
    // (`desfazerEntrada`) e nunca o físico — se o INSERT do ledger falhasse DEPOIS que a entrada já
    // tinha creditado `quantidade_atual`, a série era desfeita e o crédito físico ficava intacto:
    // `presentes=0 != quantidade_atual=N`, o próprio invariante que a etapa promete. Do lado da
    // saída, o mesmo buraco existia ao contrário (série reivindicada e débito físico órfãos do
    // movimento). Compensa na ordem inversa de aplicação em cada lado.
    //
    // SAÍDA — ordem de aplicação foi (1) físico agregado, (2) linha de saldo, (3) claim de série;
    // reverte (3), (2), (1). Quando o claim de série FALHOU (não o INSERT), o catch LOCAL logo
    // acima já compensou e já zerou `saldoLinhasSaidaParaReverter`/`saidaFisicoAplicado` — os `if`
    // abaixo viram no-op nesse caminho, evitando compensar em dobro. `seriesClaim` só fica
    // populado quando o claim teve SUCESSO (se falhou, a atribuição nunca completou), então não há
    // ambiguidade equivalente para ele.
    // RETENÇÃO — desfaz o delta que os ramos de `BLOQUEIO`/`DESBLOQUEIO`/`QUARENTENA`/
    // `LIBERACAO_INSPECAO`/`REPROVACAO_INSPECAO`/`DECISAO_INSPECAO` aplicaram lá em cima, FORA
    // deste `try`. Ver o comentário de `retencaoAplicada` na declaração: sem isto, uma falha no
    // `INSERT` do ledger (ou em qualquer coisa entre o pool e ele) devolvia erro ao chamador com
    // o pool **já mexido e sem linha no livro** — e quem chama confia no `throw` para concluir que
    // nada aconteceu. Foi medido produzindo liberação em dobro na Etapa 44.
    //
    // Soma o INVERSO do delta em vez de restaurar o valor lido no topo: o pool é agregado por
    // material, e restaurar o valor absoluto apagaria o que outra operação tiver feito no meio.
    // Sem guarda no `WHERE` de propósito — isto é a reversão de algo que JÁ aconteceu, e uma
    // guarda que recusasse deixaria o estado pior que o inconsistente: deixaria o inconsistente
    // **e** em silêncio.
    if (retencaoAplicada) {
      await dbRun(db, `UPDATE materiais_almoxarifado
        SET quantidade_bloqueada   = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) - ?')},
            quantidade_em_inspecao = ${Q.qtdSql('COALESCE(quantidade_em_inspecao,0) - ?')},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`, [retencaoAplicada.bloqueada, retencaoAplicada.emInspecao, material_id]);
    }
    if (seriesClaim.length > 0) {
      await seriesService.desfazerSaida(db, seriesClaim);
    }
    // Etapa 265 (C76, RN-265.04): a TRANSFERENCIA — as series de volta a prateleira de antes, depois as linhas (consumindo os
    // rastreadores: o que ja voltou sai da lista).
    while (seriesMovidas.length) {
      const s = seriesMovidas[seriesMovidas.length - 1];
      await dbRun(db, 'UPDATE series_almoxarifado SET localizacao_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [s.anterior, s.id]);
      seriesMovidas.pop();
    }
    while (transferenciaLinhas.length) {
      const l = transferenciaLinhas[transferenciaLinhas.length - 1];
      await dbRun(db, `UPDATE estoque_saldo_almoxarifado
        SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [l.quantidade, l.id]);
      transferenciaLinhas.pop();
    }
    for (const l of saldoLinhasSaidaParaReverter) {
      await dbRun(db, `UPDATE estoque_saldo_almoxarifado
        SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [l.quantidade, l.id]);
    }
    await reverterFisicoDaSaida();

    // ENTRADA — ordem de aplicação foi (1) série criada/reativada, (2) crédito de quantidade_atual
    // [+ custo médio], (3) linha de saldo; reverte (3), (2), depois (1).
    if (entradaCreditoAplicado) {
      if (entradaCreditoAplicado.saldoLinhaId) {
        await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [entradaCreditoAplicado.quantidade, entradaCreditoAplicado.saldoLinhaId]);
      }
      if (entradaCreditoAplicado.custoAplicado) {
        // Restaura os valores EXATOS de antes (não só subtrai a quantidade) — o UPDATE de crédito
        // recalculou custo_medio/custo_unitario juntos com quantidade_atual num único statement.
        await dbRun(db, `UPDATE materiais_almoxarifado
          SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')}, custo_medio = ?, custo_unitario = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?`,
          [entradaCreditoAplicado.quantidade, entradaCreditoAplicado.custoMedioAnterior, entradaCreditoAplicado.custoUnitarioAnterior, material_id]);
      } else {
        await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [entradaCreditoAplicado.quantidade, material_id]);
      }
    }
    // Para todo tipo que não seja entrada com série obrigatória, seriesAfetadas é [] e este
    // bloco é um no-op.
    if (seriesAfetadas.length > 0) {
      await seriesService.desfazerEntrada(db, seriesAfetadas);
    }
    if (ajusteSerieFisicoAnterior !== null) {
      await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [Q.qtd(ajusteSerieFisicoAnterior), material_id]);
    }
    throw e;
  }

  // Vínculo série → movimentação (Etapa 6b): só agora o id da movimentação existe. Feito fora do
  // try acima de propósito — se este UPDATE falhar, a movimentação e o crédito físico já estão
  // gravados; desfazer a série aqui reabriria a compensação depois do ledger já ter sido escrito
  // (o que os testes do invariante rejeitam de outra forma: o vínculo é auxiliar, não afeta saldo
  // nem o invariante COUNT(série) == quantidade_atual).
  if (seriesAfetadas.length > 0) {
    await dbRun(db, `UPDATE series_almoxarifado SET movimentacao_entrada_id = ?
      WHERE id IN (${seriesAfetadas.map(() => '?').join(',')})`,
      [result.lastID, ...seriesAfetadas.map((a) => a.linha.id)]);
    // Etapa 119 (C242, B776): a serie REATIVADA guarda a entrada que tinha antes, chaveada por esta entrada — o estorno de uma
    // devolucao que citou a saida (`reverterEntrada` com `saidaId`) a devolve a ela. Nao-fatal pelo mesmo motivo do vinculo
    // acima (o livro ja esta gravado): sem a linha, o estorno da devolucao faz o de antes da etapa (a serie fica na entrada
    // da devolucao) — a A67 acha. Etapa 120 (C234, B779): a mesma linha guarda a SAIDA de onde a serie saiu (o vinculo que a
    // reativacao apaga) — o estorno da saida com a serie desligada e a exclusao da requisicao a leem; sem a linha (legado, ou
    // este INSERT falhando), nao veem a volta — a A68 acha.
    for (const a of seriesAfetadas) {
      if (a.acao !== 'REATIVACAO') continue;
      try {
        await dbRun(db, `INSERT OR IGNORE INTO series_entrada_anterior_almoxarifado
          (serie_id, movimentacao_entrada_id, entrada_anterior_id, saida_anterior_id) VALUES (?, ?, ?, ?)`,
        [a.linha.id, result.lastID, a.anterior.movimentacao_entrada_id ?? null, a.anterior.movimentacao_saida_id ?? null]);
      } catch (e) {
        console.warn(`[almoxarifado] entrada anterior da serie ${a.linha.id} nao registrada (movimentacao ${result.lastID}): ${e.message}`);
      }
    }
  }
  // Etapa 256 (C549, RN-256.01): grava de onde o AJUSTE sem localizacao tirou as pecas, para o estorno devolver a essas prateleiras.
  // Depois do livro (precisa do id) e ainda dentro da secao do material (o motor inteiro roda sob `naTravaDoMaterial`). NAO-FATAL, como
  // o vinculo de serie acima e a auditoria (Etapa 120, C250): o ajuste ja valeu e os chamadores leem a excecao como "nada aconteceu".
  // Sem o registro, o estorno deste ajuste faz o de antes (tudo na posicao padrao). So o AJUSTE: o AJUSTE_INVENTARIO nao e estornavel.
  // Etapa 257 (C544, RN-257.01): a SAIDA (todo `TIPOS_SAIDA`: avulsa, entrega, consumo...) grava do mesmo jeito as linhas que baixou — o
  // rastreador da compensacao (`saldoLinhasSaidaParaReverter`), que depois do livro tem exatamente o que saiu (as compensacoes o esvaziam
  // antes de lancar). Mesma tabela (B1603: a chave e o movimento; o nome ficou o da 256), mesma regra nao-fatal: sem o registro, o estorno
  // desta Saida faz o de antes (tudo na origem do livro ou na padrao).
  const baixadasParaRegistrar = tipo === 'AJUSTE' ? drenadasDoAjuste
    : (tiposSaida.includes(tipo) ? saldoLinhasSaidaParaReverter : []);
  if (baixadasParaRegistrar.length > 0) {
    // Tudo ou nada (Fase 2, achado 2): um INSERT so, com todas as linhas — o comando e atomico no SQLite. Linha a linha, uma falha no
    // meio deixava o registro pela metade e o estorno devolvia so parte, sem dizer.
    try {
      await dbRun(db, `INSERT INTO ajuste_linhas_drenadas_almoxarifado (movimentacao_id, saldo_id, quantidade)
        VALUES ${baixadasParaRegistrar.map(() => '(?, ?, ?)').join(', ')}`,
      baixadasParaRegistrar.flatMap((d) => [result.lastID, d.id, Q.qtd(d.quantidade)]));
    } catch (e) {
      console.warn(`[almoxarifado] linhas baixadas da movimentacao ${result.lastID} (${tipo}) nao registradas (o estorno devolve numa linha so): ${e.message}`);
    }
  }
  // Etapa 265 (C76, B1625): de onde e para onde cada serie da TRANSFERENCIA foi — o estorno a devolve. Depois do livro (precisa do id),
  // dentro da secao do material, NAO-FATAL como o registro de cima: sem ele, o estorno faz o de antes (so o saldo volta).
  if (seriesMovidas.length > 0) {
    try {
      await dbRun(db, `INSERT INTO transferencia_series_almoxarifado (movimentacao_id, serie_id, localizacao_anterior_id, localizacao_nova_id)
        VALUES ${seriesMovidas.map(() => '(?, ?, ?, ?)').join(', ')}`,
      seriesMovidas.flatMap((s) => [result.lastID, s.id, s.anterior, Number(localizacao_destino_id)]));
    } catch (e) {
      console.warn(`[almoxarifado] series da transferencia ${result.lastID} nao registradas (o estorno nao as devolve): ${e.message}`);
    }
  }
  // Vínculo série → movimentação de SAÍDA (Etapa 6b, Task 4): mesmo raciocínio e mesma janela que
  // a entrada acima — `claimSaidaSeries` roda com `movimentacao_id: null` porque o id do ledger
  // ainda não existia, então o vínculo é completado aqui, fora do try. É este UPDATE que fecha o
  // Critical do review da Task 3: sem ele a saída debitava o saldo e nunca tocava
  // `series_almoxarifado`.
  if (seriesClaim.length > 0) {
    await dbRun(db, `UPDATE series_almoxarifado SET movimentacao_saida_id = ?
      WHERE id IN (${seriesClaim.map(() => '?').join(',')})`,
      [result.lastID, ...seriesClaim.map((c) => c.linha.id)]);
  }

  // Etapa 25 (RN-04/RN-05): `ip` e `user_agent` de onde a movimentacao partiu. `camposDeOrigem`
  // e funcao PURA sobre `user.origem` — um objeto ja montado pelo middleware do modulo, sem
  // nenhum acesso a Express aqui dentro. Sem `req` (job de fundo, teste com `user` literal) o
  // retorno e `{}` e a trilha fica exatamente como era.
  //
  // Etapa 120 (C250, B778): NAO-FATAL. Ate a 120 este comentario declarava a semantica "auditoria que falha derruba a resposta
  // com 500" congelada de proposito (a Etapa 25 nao quis decidir) — e ela estava errada para o motor: aqui o lancamento ja
  // valeu (livro, estoque, series, vinculos), e todos os chamadores leem a excecao como "nada aconteceu". Medido na Fase 0 da
  // 120: a Entrada repetida lancava duas vezes; a entrega de requisicao nao gravava o entregue e a segunda baixava de novo; a
  // devolucao completa virava ESTADO_PARCIAL; o retalho estornava a baixa e deixava a entrada do retalho orfa; o Saldo Inicial
  // do cadastro apagava o material com a Entrada no livro. Nenhum dos 30 chamadores usa a excecao para desfazer o que o motor
  // gravou (sem ela nem tem o id). O log registra; o livro e o extrato continuam dizendo quem lancou e quando (`usuario_id`,
  // `usuario_nome`, `created_at`) — o que se perde e a linha na tela de Auditoria (com o ip/user_agent de origem; medido na
  // Fase 2: `GET /auditoria?entidade=movimentacao` -> total 0). So esta auditoria: a falha ANTES do livro continua erro (o
  // catch amplo acima).
  try {
    await registrarAuditoria(db, {
      entidade: 'movimentacao', entidade_id: result.lastID, acao: tipo,
      usuario_id: user.id, usuario_nome: user.nome || user.email,
      dados_novos: {
        material_id, tipo, quantidade, saldo_posterior: saldoPosterior, ...camposDeOrigem(user),
      },
      justificativa,
    });
  } catch (audErr) {
    console.warn(`[almoxarifado] auditoria do lancamento falhou (movimentacao ${result.lastID}): ${audErr.message}`);
  }

  // Etapa 190 (RN-190.05/07/08, B1274; Fase 2 I-1): a validade do lote, DEPOIS do livro (entrada recusada nao preenche) e FORA do
  // try do livro — o catch amplo de la desfaz fisico e series mas nao apaga a linha do livro. NAO-FATAL pelo mesmo motivo da
  // auditoria acima (C250): a entrada ja valeu, e um 500 aqui fazia o almoxarife lancar de novo (8 no livro, 4 no predio). Falhou ->
  // log + AVISO_FALHA. Perdeu o UPDATE (alguem gravou outra entre a leitura e a escrita) -> AVISO_CORRIDA, sem sobrescrever. Roda
  // dentro da trava do material (o motor inteiro esta nela).
  const avisosValidade = [];
  if (validadeInformada.informada && loteResolvido) {
    const msgV = lotService.MSG_VALIDADE;
    const nova = validadeInformada.data;
    let vigente = validadeDoLote ? null : nova; // sem acao: o lote ja tinha esta validade (ou nasceu com ela)
    if (validadeDoLote) {
      try {
        const r = validadeDoLote.modo === 'PREENCHER'
          ? await lotService.preencherValidadeSeVazia(db, user, loteIdFinal, nova,
            { movimentoId: result.lastID, anterior: validadeDoLote.anterior })
          : await lotService.redefinirValidadeDoLoteVazio(db, user, loteIdFinal, validadeDoLote.antiga, nova,
            { movimentoId: result.lastID });
        if (r.preenchida || r.redefinida) {
          vigente = nova;
          avisosValidade.push(r.preenchida ? msgV.AVISO_PREENCHIDA(loteCodigoFinal, nova)
            : msgV.AVISO_REDEFINIDA(loteCodigoFinal, validadeDoLote.antiga, nova));
        } else if (r.atual != null && String(r.atual).slice(0, 10) === nova) {
          vigente = nova; // a outra operacao gravou a mesma data: nada a avisar
        } else if (r.atual == null || String(r.atual).trim() === '') { // Etapa 269 (B1642): o branco nao e "outra operacao"
          // Perdeu o UPDATE e o lote continua SEM validade (ou sumiu): nao foi "outra operacao" — a validade nao gravou. Medido no
          // controle (b) da T4: o AVISO_CORRIDA saia com "()" no lugar da data.
          console.warn(`[almoxarifado] validade do lote nao gravada (movimentacao ${result.lastID}, lote ${loteIdFinal}): UPDATE nao casou`);
          avisosValidade.push(msgV.AVISO_FALHA(loteCodigoFinal, nova));
        } else {
          avisosValidade.push(msgV.AVISO_CORRIDA(loteCodigoFinal, r.atual));
        }
      } catch (valErr) {
        console.warn(`[almoxarifado] validade do lote nao gravada (movimentacao ${result.lastID}, lote ${loteIdFinal}): ${valErr.message}`);
        avisosValidade.push(msgV.AVISO_FALHA(loteCodigoFinal, nova));
      }
    }
    // RN-190.07 (B1271): passado = antes do hoje de Brasilia (a regua do `isVencido`); hoje nao e passado. Fix-round da Fase 5
    // (achado 1, B1281): "a saida fica bloqueada" so e verdade sem liberacao — o lote que ja tinha a mesma data e o vencimento
    // liberado deixa a saida passar. A redefinicao zera a liberacao (era da validade antiga), entao ali nunca ha liberacao.
    if (vigente != null && vigente < diaLocal.hojeLocalISO()) {
      const liberado = (!validadeDoLote || validadeDoLote.modo !== 'REDEFINIR') && lotService.vencimentoLiberado(loteResolvido);
      avisosValidade.push(liberado ? msgV.AVISO_VENCIDO_LIBERADO(loteCodigoFinal, vigente)
        : msgV.AVISO_VENCIDO(loteCodigoFinal, vigente));
    }
  } else if (opcoes.avisaLoteVencido === true && tipo === 'ENTRADA' && loteResolvido) {
    // Etapa 269 (C457, B1641, RN-269.10/11; revê a B1282): a Entrada da tela de Movimentacoes (so a v2 passa a opcao, no 4o argumento)
    // num lote que JA existe e esta vencido avisa mesmo sem a data digitada. So a data AAAA-MM-DD conta (a validade em branco ou com
    // espacos nao vence — Fase 2, achado 8: `'' < hoje` e verdadeiro em JS). As entradas internas e a v1 nao passam a opcao: como antes.
    const v = String(loteResolvido.data_validade == null ? '' : loteResolvido.data_validade).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v < diaLocal.hojeLocalISO()) {
      const msgV = lotService.MSG_VALIDADE;
      avisosValidade.push(lotService.vencimentoLiberado(loteResolvido) ? msgV.AVISO_VENCIDO_LIBERADO(loteCodigoFinal, v)
        : msgV.AVISO_VENCIDO(loteCodigoFinal, v));
    }
  }

  const verificarAlerta = async () => {
    try {
      // saldo_anterior (Etapa 12, revisao final C1): e a evidencia de "transicao observada" do
      // alerta de zerado — sem ela, a primeira zeragem de material recem-conhecido pela maquina
      // era engolida como se fosse estado pre-existente.
      await alertService.verificarAlertaPorMaterialId(db, material_id, { saldo_anterior: saldoAnteriorReal });
    } catch (alertErr) {
      console.warn('[almoxarifado-alertas] Falha ao verificar alerta pós-movimentação:', alertErr.message);
    }
  };
  // Etapa 91 (Fase 5, F3): dentro de uma secao da trava por material (as seis portas da 91) o alerta —
  // e o `sendMail` dele — roda DEPOIS de a trava ser solta; um SMTP lento segurava a fila inteira do
  // material. Fora de secao, sincrono como sempre (ver `travaPorMaterial.adiarParaDepoisDaSecao`).
  if (!trava.adiarParaDepoisDaSecao(verificarAlerta)) await verificarAlerta();

  // Etapa 12 (RN-04, D8): notificacao pos-commit — todas as escritas do motor ja tiveram
  // sucesso; movimentacao que falha em qualquer guarda nunca chega aqui. O gancho mora no
  // MOTOR porque movimentacao entra por varias portas (v1, v2, rotas dedicadas, servicos).
  // Config-gated (default '0') e try/catch: aviso NUNCA derruba movimentacao.
  try {
    if (await getConfig(db, 'notificar_movimentacoes') === '1') {
      await notificationQueueService.enfileirarMovimentacao(db, {
        id: result.lastID, tipo, quantidade, saldo_anterior: saldoAnteriorReal,
        saldo_posterior: saldoPosterior, justificativa, motivo, referencia,
        // Fase 2: loteIdFinal/loteCodigoFinal, NAO o lote_id cru — ele vem null sempre que a
        // chamada usou o CODIGO do lote (inclusive quando a entrada CRIOU o lote).
        lote_id: loteIdFinal, lote_codigo: loteCodigoFinal,
        // Revisao da Task 2 (I1): RN-04 pede "lote/serie quando houver" — os numeros vem das
        // linhas que o motor REALMENTE criou/reivindicou (RETURNING *), nao do input cru.
        serie_numeros: [...seriesAfetadas, ...seriesClaim]
          .map((s) => s.linha && s.linha.numero).filter(Boolean),
        projeto_id, os_id, cliente_id, requisicao_id, documento_vinculado,
      }, material, user);
    }
  } catch (notifErr) {
    console.warn('[almoxarifado-notificacoes] Falha ao enfileirar pos-movimentacao:', notifErr.message);
  }

  // Etapa 104 (C186, B704; RN-02/RN-04/RN-05): o ajuste com endereco que deixou o DISPONIVEL abaixo da caixa sem reserva
  // AVISA — a contagem continua gravando (opcao (b); a (a), recusar, descartada). A caixa e lida DEPOIS do livro e dentro
  // da trava do material (`registrarMovimentacao` envolve este corpo; a separacao e a entrega do material esperam), e a
  // leitura que falha nunca derruba o ajuste ja gravado: sai sem o aviso. A chave so vem quando ha aviso (aditivo).
  let avisoCaixa = null;
  if (ajusteComEndereco) {
    try {
      const disp = await dbGet(db, `SELECT ${disponivelSql()} AS d FROM materiais_almoxarifado WHERE id = ?`, [material_id]);
      avisoCaixa = caixaSql.avisoCaixaDoAjuste(await caixaSql.lerCaixa(db, material_id), disp && disp.d, material);
    } catch (avisoErr) {
      console.warn('[almoxarifado-caixa] Falha ao ler a caixa para o aviso do ajuste:', avisoErr.message);
    }
  }

  // Etapa 128 (C209, RN-11..RN-16, RN-19): o mesmo ajuste com endereco que deixou o DISPONIVEL negativo avisa da retencao — a caixa
  // coberta por reserva, que o `aviso_caixa` nao olha, e as retencoes sem caixa (o corte da Etapa 10). A linha relida aqui, dentro
  // da trava do material, depois do livro; a leitura que falha nunca derruba o ajuste ja gravado. Chave so com aviso (aditivo).
  let avisoRetencao = null;
  if (ajusteComEndereco) {
    try {
      const depois = await dbGet(db, `SELECT codigo, unidade, proprietario_cliente_id, quantidade_atual, ${COLUNAS_RETENCAO.join(', ')}
        FROM materiais_almoxarifado WHERE id = ?`, [material_id]);
      const opcoes = { permiteNegativo: !!permiteNegativo };
      const sem = depois ? avisoRetencaoDoAjuste(depois, 0, opcoes) : null;
      avisoRetencao = sem && (depois.quantidade_reservada || 0) > 0
        ? avisoRetencaoDoAjuste(depois, await caixaSql.lerCaixaComReserva(db, material_id), opcoes)
        : sem;
    } catch (avisoErr) {
      console.warn('[almoxarifado-retencao] Falha ao ler a retencao para o aviso do ajuste:', avisoErr.message);
    }
  }

  // Etapa 252 (RN-252.02, C495): os enderecos das linhas que a SAIDA debitou (distintos; null = a linha sem endereco), so para quem pede —
  // a troca da origem da separacao pelo automatico grava o endereco quando foi um so. O livro nao muda (a SAIDA sem endereco continua sem:
  // o estorno le `localizacao_origem_id` para devolver). Leitura depois do livro; falha aqui nao desfaz nada (devolve sem o campo).
  let enderecosSaida;
  if (opcoes.comEnderecosDaSaida && tiposSaida.includes(tipo) && saldoLinhasSaidaParaReverter.length) {
    try {
      const ids = saldoLinhasSaidaParaReverter.map((l) => l.id);
      // Fase 2 (item 5): a linha que ficou NEGATIVA (material que permite negativo) nao diz de onde a peca saiu -> null (desconhecido).
      const rows = await dbAll(db, `SELECT DISTINCT CASE WHEN quantidade < -${Q.QTD_FOLGA} THEN NULL ELSE localizacao_id END AS localizacao_id
        FROM estoque_saldo_almoxarifado WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
      enderecosSaida = rows.map((r) => (r.localizacao_id == null ? null : Number(r.localizacao_id)));
    } catch (endErr) {
      console.warn(`[almoxarifado] enderecos da saida nao lidos (movimentacao ${result.lastID}): ${endErr.message}`);
    }
  }

  return {
    id: result.lastID, saldo_anterior: saldoAnteriorReal, saldo_posterior: saldoPosterior,
    ...(enderecosSaida ? { enderecos_saida: enderecosSaida } : {}),
    ...(avisoCaixa ? { aviso_caixa: avisoCaixa } : {}),
    ...(avisoRetencao ? { aviso_retencao: avisoRetencao } : {}),
    ...(avisosValidade.length ? { aviso_validade: avisosValidade.join(' ') } : {}),
  };
}

/** Etapa 116 (C232): as series que a Saida baixou e continuam fora (o vinculo da Etapa 6b; a reentrada zera o vinculo). */
async function contarSeriesDaSaida(db, movimentoId) {
  const r = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
    WHERE movimentacao_saida_id = ? AND status IN ('ENTREGUE', 'SUCATEADA')`, [movimentoId]);
  return Number(r && r.n) || 0;
}

/** A recusa da 6b (series da saida que ja reentraram) — tambem usada pela 116 com a serie desligada (Fase 2, R3). */
const MSG_SERIES_REENTRARAM = 'estorno de saida recusado: series desta saida ja reentraram no estoque — a devolucao ja repos o material';
// Etapa 178 (C2): a saida de entrega de EPI nao se estorna pelo livro (a literal do plano).
const MSG_ESTORNO_SAIDA_EPI = 'Saída de entrega de EPI não pode ser estornada pelo livro — a ficha do colaborador continuaria dizendo que recebeu';
// Etapa 362 (RN-362.07, B1794).
const MSG_ESTORNO_DEVOLUCAO_EPI = 'Movimento da devolução de EPI não pode ser estornado pelo livro — a ficha do colaborador continuaria dizendo que devolveu';

// Etapa 116 (Fase 5, revisor 1): a devolucao "viva" — desde a 117 (C236) a regua mora em `devolucaoViva.js`, comum as cinco
// contas do que ja voltou de uma saida (ver la).
const { DEVOLUCAO_VIVA_SQL, ENTRADA_DA_DEVOLUCAO_SQL, estornoConcluidoSql } = require('./devolucaoViva');

/** RN-10: a recusa do estorno de uma Saida que ja teve devolucao viva, ou null. */
async function recusaDoEstornoDeSaidaDevolvida(db, mov, unidade) {
  const dev = await dbGet(db, `SELECT COALESCE(SUM(d.quantidade), 0) AS q FROM devolucoes_material_almoxarifado d
    WHERE d.movimentacao_saida_id = ? AND ${DEVOLUCAO_VIVA_SQL}`, [mov.id]);
  const devolvida = Q.qtd(Number(dev && dev.q) || 0);
  if (!(devolvida > Q.QTD_FOLGA)) return null;
  return mensagemEstornoDeSaidaDevolvida(devolvida, Q.qtd(mov.quantidade - devolvida), unidade || 'un');
}

/** E3 da Etapa 116 (400; Fase 2, R2): a saida que ja teve devolucao. */
function mensagemEstornoDeSaidaDevolvida(devolvida, restante, unidade) {
  if (restante > Q.QTD_FOLGA) {
    return `Não é possível estornar: ${numeroPtBr(devolvida)} ${unidade} desta saída já ${devolvida > 1 ? 'voltaram' : 'voltou'} pela devolução — o estorno devolveria `
      + `de novo o que já voltou. Para desfazer o resto, registre a devolução dos ${numeroPtBr(restante)} ${unidade} que faltam.`;
  }
  return `Não é possível estornar: esta saída já foi devolvida inteira (${numeroPtBr(devolvida)} ${unidade}) — o estorno devolveria de `
    + 'novo o que já voltou.';
}

/**
 * Etapa 117 (C237, RN-05; B760): a perna SUCATA viva da devolucao para sucata a que esta ENTRADA_DEVOLUCAO pertence. A
 * devolucao para SUCATA grava a entrada e logo depois a SUCATA (a mesma `referencia = DEV-<id>`, Etapa 7): o material voltou
 * e foi sucateado. Estornar so a entrada tirava do estoque de novo o que ja tinha saido pela sucata (medido: 8 -> 6). SQL
 * correlacionado: `refSql`/`matSql` sao a referencia e o material da entrada. A perna e a PRIMEIRA SUCATA com a referencia
 * do mesmo material (a da devolucao — a referencia e digitavel nas outras movimentacoes: Fase 2, R2), e ela so deixa de
 * estar de pe quando o estorno dela CONCLUIU (o claim provisorio de um estorno que ainda pode falhar conta como de pe — R3).
 */
const sucataViva = (refSql, matSql) => `EXISTS (SELECT 1 FROM movimentacoes_almoxarifado sc
  WHERE sc.id = (SELECT MIN(s2.id) FROM movimentacoes_almoxarifado s2
    WHERE s2.referencia = ${refSql} AND s2.tipo = 'SUCATA' AND s2.material_id = ${matSql})
    AND NOT ${estornoConcluidoSql('sc')})`;

/** E1 da Etapa 117 (400, contrato congelado no plano). */
function mensagemEntradaDaSucata(referencia) {
  return `Não é possível estornar: esta entrada é da devolução ${referencia}, que foi para a sucata — estornar só a entrada `
    + 'tiraria do estoque de novo o que já saiu pela sucata. Estorne primeiro a sucata desta devolução e depois esta entrada.';
}

/**
 * Etapa 262 (C552, RN-262.01; B1618): a recusa do estorno da entrada de uma devolucao que cita a saida de uma requisicao EXCLUIDA, ou
 * null. A exclusao (`requisitionService.excluirSemTrava`) credita o liquido de cada saida DESCONTADA a devolucao viva e grava `ativo = 0`
 * na mesma secao da trava do material; estornar depois a entrada da devolucao dizia que as pecas nao voltaram e as tirava de novo
 * (medido: entrega 2, devolucao 2, excluir -> 5; estorno -> 3). Todos os destinos. O caminho e um Ajuste.
 */
async function recusaDaDevolucaoDeRequisicaoExcluida(db, mov, dev) {
  if (!dev || !dev.movimentacao_saida_id) return null;
  const rq = await dbGet(db, `SELECT r.numero, r.id FROM movimentacoes_almoxarifado s
    JOIN requisicoes_almoxarifado r ON r.id = s.requisicao_id
    WHERE s.id = ? AND COALESCE(r.ativo, 1) = 0`, [dev.movimentacao_saida_id]);
  if (!rq) return null;
  return `Não é possível estornar: esta entrada é da devolução ${mov.referencia}, de uma entrega da requisição ${rq.numero || `#${rq.id}`}, `
    + 'que foi excluída — a exclusão já devolveu ao estoque o resto da entrega contando com esta devolução, e estornar a entrada tiraria '
    + 'estas peças de novo. Se a devolução foi registrada errada, acerte o estoque com um Ajuste.';
}

/**
 * Etapa 262 (C239, RN-262.02; B1617, revê a B761): a recusa do estorno da entrada de uma devolucao para QUARENTENA com o bloqueio dela
 * de pe, ou null. A devolucao grava ENTRADA_DEVOLUCAO + BLOQUEIO (a mesma `referencia DEV-<id>`, returnService); estornar so a entrada
 * deixava o bloqueado sem as pecas (medido: 10/2 -> 8/2). A perna e a PRIMEIRA BLOQUEIO do material com a referencia e id maior que a
 * entrada (so a devolucao grava BLOQUEIO com referencia). Estorno da perna concluido -> passa; em andamento (claim provisorio) -> recusa
 * propria (o claim tira a perna da soma do lote sem ter desfeito nada). De pe: o ALCANCE dela = min(q, regua) — com lote, o bloqueado
 * do lote pelo livro; sem lote, min(bloqueado − Σ com lote, o livro sem lote) (Fase 2, achado 2: a reprovacao da inspecao entra em
 * `quantidade_bloqueada` sem livro — so o total a contaria, e a mensagem mandaria tirar o bloqueio da reprovacao). Alcance 0 (a
 * quarentena liberada: Desbloquear) -> passa, so o fisico sai; alcance q -> estorne o bloqueio; parte (Fase 2, achado 1: liberada pela
 * metade, a entrada passava e ficava 1 bloqueado sem peca) -> desbloqueie o resto.
 */
async function recusaDaDevolucaoEmQuarentena(db, mov, dev, unidade) {
  if (!dev || dev.destino !== 'QUARENTENA') return null;
  const perna = await dbGet(db, `SELECT id, lote_id, COALESCE(cancelado, 0) AS cancelado, movimento_estorno_id
    FROM movimentacoes_almoxarifado WHERE id = (SELECT MIN(b.id) FROM movimentacoes_almoxarifado b
      WHERE b.referencia = ? AND b.tipo = 'BLOQUEIO' AND b.material_id = ? AND b.id > ?)`, [mov.referencia, mov.material_id, mov.id]);
  if (!perna) return null;
  if (Number(perna.cancelado) === 1) {
    if (perna.movimento_estorno_id != null) return null;
    return `Não é possível estornar agora: o estorno do bloqueio da devolução ${mov.referencia} está em andamento — tente de novo em instantes.`;
  }
  const loteId = perna.lote_id ? Number(perna.lote_id) : null;
  // Fase 5 da 262: (achado 1) o livro conta so DA PERNA EM DIANTE — um DESBLOQUEIO anterior (a liberacao da NC de uma reprovacao, que
  // somou no bloqueado sem livro) deixava o livro sem lote em -2 e a regua em 0: a entrada estornava com a quarentena de pe (8/2).
  // (achado 2) o claim provisorio de OUTRO estorno nao some da conta: o BLOQUEIO conta enquanto o estorno dele nao concluiu e o
  // DESBLOQUEIO so com `cancelado = 0` (a regua que mais bloqueia); o Σ com lote, ao contrario (ele e subtraido). Sem isto, o estorno de um
  // bloqueio avulso parado no claim fazia a entrada passar (20/20) e, se ele falhasse depois, ficava 8/2.
  const somaLivro = (filtro, desde, maximo) => `(SELECT ${Q.qtdSql(`COALESCE(SUM(CASE WHEN b.tipo = 'BLOQUEIO' THEN b.quantidade
      ELSE -b.quantidade END), 0)`)} FROM movimentacoes_almoxarifado b WHERE b.material_id = mq.id AND ${filtro} AND b.id >= ${desde}
      AND ${maximo
    ? `((b.tipo = 'BLOQUEIO' AND NOT ${estornoConcluidoSql('b')}) OR (b.tipo = 'DESBLOQUEIO' AND COALESCE(b.cancelado, 0) = 0))`
    : `((b.tipo = 'BLOQUEIO' AND COALESCE(b.cancelado, 0) = 0) OR (b.tipo = 'DESBLOQUEIO' AND NOT ${estornoConcluidoSql('b')}))`})`;
  const desde = Number(perna.id);
  const r = await dbGet(db, `SELECT COALESCE(mq.quantidade_bloqueada, 0) AS total,
      ${loteId ? somaLivro(`b.lote_id = ${loteId}`, desde, true) : '0'} AS no_lote,
      ${somaLivro('b.lote_id IS NOT NULL', 0, false)} AS com_lote,
      ${somaLivro('b.lote_id IS NULL', desde, true)} AS livro_sem_lote
    FROM materiais_almoxarifado mq WHERE mq.id = ?`, [mov.material_id]);
  if (!r) return null;
  const total = Number(r.total) || 0;
  const regua = loteId
    ? Math.min(total, Number(r.no_lote) || 0)
    : Math.min(total - (Number(r.com_lote) || 0), Number(r.livro_sem_lote) || 0);
  const alcance = Q.qtd(Math.max(0, Math.min(Number(mov.quantidade), regua)));
  if (!(alcance > Q.QTD_FOLGA)) return null;
  if (Q.cabe(mov.quantidade, alcance)) {
    return `Não é possível estornar: esta entrada é da devolução ${mov.referencia}, que foi para a quarentena, e o bloqueio dela continua `
      + 'de pé — estornar só a entrada deixaria bloqueadas peças que não estão mais no estoque. Estorne primeiro o bloqueio desta '
      + 'devolução e depois esta entrada.';
  }
  return `Não é possível estornar: esta entrada é da devolução ${mov.referencia}, que foi para a quarentena, e ainda há ${alcance} `
    + `${unidade || 'un'} dela no bloqueio — estornar só a entrada deixaria bloqueadas peças que não estão mais no estoque. Desbloqueie `
    + `${alcance} ${unidade || 'un'} e depois estorne esta entrada.`;
}

/**
 * Etapa 273 (C556, RN-273.04) — o bloqueado COM LOTE do material `alias`: a soma, por lote, do livro (BLOQUEIO/DESBLOQUEIO com lote) na
 * regua "que mais bloqueia" (o BLOQUEIO conta enquanto o estorno dele nao concluiu; o DESBLOQUEIO so com `cancelado = 0`), cada lote no
 * MAX(0, ...). E o que o total (`quantidade_bloqueada`) ja deve a lotes: a reprovacao de um lote so conta no que sobra alem disso (o teto
 * por familia da 264). Uma regua so para os dois estornos (a entrada, 264; o Desbloquear com lote, 272 Fase 5): com o teto pelo bloqueado
 * de UM lote, o bloqueio de outro lote devolvia a reprovacao ja liberada pelo "Sem lote" e o estorno era recusado com as pecas no lote.
 * Nao confundir com `bloqueioPorLote.bloqueadoComLoteSql` (a soma LIQUIDA, sem o MAX(0) por lote e com `cancelado = 0` no BLOQUEIO), que as
 * guardas do "Sem lote" usam (Fase 2 da 273, achado 1).
 */
function bloqueadoPorLotePositivoSql(alias) {
  return `(SELECT COALESCE(SUM(MAX(0, pl.q)), 0) FROM (SELECT SUM(CASE WHEN b.tipo = 'BLOQUEIO' THEN b.quantidade ELSE -b.quantidade END) AS q
        FROM movimentacoes_almoxarifado b WHERE b.material_id = ${alias}.id AND b.lote_id IS NOT NULL
          AND ((b.tipo = 'BLOQUEIO' AND NOT ${estornoConcluidoSql('b')}) OR (b.tipo = 'DESBLOQUEIO' AND COALESCE(b.cancelado, 0) = 0))
        GROUP BY b.lote_id) pl)`;
}

/**
 * Etapa 264 (C547, RN-264.06/.08; B1622, revista pela Fase 2 achado 2) — a recusa do estorno da ENTRADA com lote quando, sem ela, o lote
 * ficaria com menos pecas que as PRESAS nele, ou null. As parcelas cruas que apontam para o lote (a regua do Bloquear com lote, 249): o
 * bloqueado do livro (BLOQUEIO/DESBLOQUEIO com o lote) na regua "que mais bloqueia" — a lição do claim provisorio da 262: o BLOQUEIO conta
 * enquanto o estorno dele nao concluiu, o DESBLOQUEIO so com `cancelado = 0` — limitado ao total (`quantidade_bloqueada`); a reprovacao da
 * inspecao do lote (o documento, sem carimbo) e o que esta com terceiro (a remessa nao baixa o lote). A inspecao em curso fica fora (o
 * estorno da nota a desfaz por conta propria). O saldo do lote e a soma das linhas dele. So o bloqueio -> a literal do plano; com outra
 * parcela -> a literal geral, com o caminho de cada uma.
 */
async function recusaDoEstornoDeEntradaDoLoteBloqueado(db, mov, unidade) {
  const rdl = require('./retidoDoLote');
  const r = await dbGet(db, `SELECT COALESCE(mq.quantidade_bloqueada, 0) AS total,
      COALESCE(mq.quantidade_em_terceiros, 0) AS em_terceiros,
      (SELECT ${Q.qtdSql(`COALESCE(SUM(CASE WHEN b.tipo = 'BLOQUEIO' THEN b.quantidade ELSE -b.quantidade END), 0)`)}
        FROM movimentacoes_almoxarifado b WHERE b.material_id = mq.id AND b.lote_id = lq.id
          AND ((b.tipo = 'BLOQUEIO' AND NOT ${estornoConcluidoSql('b')}) OR (b.tipo = 'DESBLOQUEIO' AND COALESCE(b.cancelado, 0) = 0)))
        AS no_lote,
      ${bloqueadoPorLotePositivoSql('mq')} AS com_lote,
      ${rdl.reprovadoDoLoteSql('lq')} AS repr, ${rdl.terceirosDoLoteSql('mq', 'lq')} AS terc,
      (SELECT COALESCE(SUM(s.quantidade), 0) FROM estoque_saldo_almoxarifado s WHERE s.material_id = mq.id AND s.lote_id = lq.id) AS saldo,
      lq.codigo AS codigo
    FROM materiais_almoxarifado mq JOIN lotes_almoxarifado lq ON lq.id = ? WHERE mq.id = ?`, [mov.lote_id, mov.material_id]);
  if (!r) return null;
  const n = (v) => Q.qtd(Math.max(0, Number(v) || 0));
  const bloq = Q.qtd(Math.max(0, Math.min(Number(r.total) || 0, Number(r.no_lote) || 0)));
  // Fase 5 da 264 (achado 1): a reprovacao so conta no que o bloqueado do material ainda cobre depois do bloqueio com lote (a reprovacao ja
  // liberada pelo "Sem lote" deixa o documento sem carimbo — C501 — e mandaria para uma NC que nao destrava); terceiros, no que o material
  // ainda tem em terceiros. O mesmo teto por familia de `lotesComRetidoSql` (B1436), aplicado por parcela. Etapa 273 (C556, RN-273.01): o
  // teto desconta o bloqueado de TODOS os lotes (`bloqueadoPorLotePositivoSql`), nao so deste — com 4 bloqueadas no L2, a reprovacao de 2 ja
  // liberada no L1 voltava a contar e o estorno da entrada do L1 era recusado mandando para a NC, que nao destrava nada.
  const repr = Q.qtd(Math.min(n(r.repr), Math.max(0, (Number(r.total) || 0) - Math.max(bloq, Number(r.com_lote) || 0))));
  const terc = Q.qtd(Math.min(n(r.terc), n(r.em_terceiros)));
  const presa = Q.qtd(bloq + repr + terc);
  if (!(presa > Q.QTD_FOLGA)) return null;
  const fica = Q.qtd(Math.max(0, (Number(r.saldo) || 0) - Number(mov.quantidade)));
  if (Q.cabe(presa, fica)) return null;
  const un = unidade || 'UN';
  const L = r.codigo || mov.lote_id;
  const um = (x) => x > Q.QTD_FOLGA && x < 2 - Q.QTD_FOLGA;
  const tem = (x) => x > Q.QTD_FOLGA;
  if (!tem(repr) && !tem(terc)) {
    return `Não é possível estornar: o lote ${L} tem ${numeroPtBr(bloq)} ${un} ${um(bloq) ? 'bloqueada' : 'bloqueadas'} e, sem esta entrada, ficaria com `
      + `${numeroPtBr(fica)} ${un} — o bloqueio ficaria apontando para peças que não estão no lote. Desbloqueie ${numeroPtBr(Q.qtd(bloq - fica))} ${un} do lote ${L} `
      + `(Desbloquear Material, escolhendo o lote ${L}) e depois estorne esta entrada.`;
  }
  const partes = [
    tem(bloq) && `${numeroPtBr(bloq)} ${um(bloq) ? 'bloqueada' : 'bloqueadas'}`,
    tem(repr) && `${numeroPtBr(repr)} ${um(repr) ? 'reprovada' : 'reprovadas'} na inspeção`,
    tem(terc) && `${numeroPtBr(terc)} com terceiro`,
  ].filter(Boolean);
  const caminhos = [
    tem(bloq) && `o bloqueio no Desbloquear Material, escolhendo o lote ${L}`,
    tem(repr) && 'a reprovação pela não conformidade',
    tem(terc) && 'a peça com terceiro pelo retorno da remessa',
  ].filter(Boolean);
  return `Não é possível estornar: o lote ${L} tem ${numeroPtBr(presa)} ${un} ${um(presa) ? 'presa' : 'presas'} nele (${partes.join('; ')}) e, sem esta `
    + `entrada, ficaria com ${numeroPtBr(fica)} ${un} — o lote ficaria apontando para peças que não estão nele. Libere ${numeroPtBr(Q.qtd(presa - fica))} ${un} do `
    + `lote ${L} (${caminhos.join('; ')}) e depois estorne esta entrada.`;
}

/**
 * Etapa 272 (C504, RN-272.01..03; Fase 2 achado 2) — o que esta PRESO no lote `loteId` e o saldo dele, para o estorno do Desbloquear com
 * lote: a caixa viva de todas as requisicoes no lote, o em inspecao no lote e as parcelas da 264 (o bloqueado do livro na regua "que mais
 * bloqueia", limitado ao total; a reprovacao so no que o total ainda cobre; terceiros so no que o material tem em terceiros — o teto por
 * familia da Fase 5 da 264, B1436). Sem o teto, a reprovacao ja liberada pelo "Sem lote" (C501) recusava um estorno com as pecas no lote.
 * So le; quem chama segura a trava do material. `{ saldo, preso, codigo }` ou null.
 */
async function presoNoLoteParaEstorno(db, materialId, loteId) {
  const rdl = require('./retidoDoLote');
  const r = await dbGet(db, `SELECT COALESCE(mq.quantidade_bloqueada, 0) AS total,
      COALESCE(mq.quantidade_em_terceiros, 0) AS em_terceiros,
      (SELECT ${Q.qtdSql(`COALESCE(SUM(CASE WHEN b.tipo = 'BLOQUEIO' THEN b.quantidade ELSE -b.quantidade END), 0)`)}
        FROM movimentacoes_almoxarifado b WHERE b.material_id = mq.id AND b.lote_id = lq.id
          AND ((b.tipo = 'BLOQUEIO' AND NOT ${estornoConcluidoSql('b')}) OR (b.tipo = 'DESBLOQUEIO' AND COALESCE(b.cancelado, 0) = 0)))
        AS no_lote,
      ${bloqueadoPorLotePositivoSql('mq')} AS com_lote,
      COALESCE((SELECT SUM(ri.quantidade_em_inspecao) FROM recebimentos_material_itens_almoxarifado ri
        WHERE ri.lote_id = lq.id AND COALESCE(ri.quantidade_em_inspecao, 0) > 0), 0) AS insp,
      ${rdl.reprovadoDoLoteSql('lq')} AS repr, ${rdl.terceirosDoLoteSql('mq', 'lq')} AS terc,
      (SELECT COALESCE(SUM(s.quantidade), 0) FROM estoque_saldo_almoxarifado s WHERE s.material_id = mq.id AND s.lote_id = lq.id) AS saldo,
      lq.codigo AS codigo
    FROM materiais_almoxarifado mq JOIN lotes_almoxarifado lq ON lq.id = ? WHERE mq.id = ?`, [loteId, materialId]);
  if (!r) return null;
  const n = (v) => Q.qtd(Math.max(0, Number(v) || 0));
  const total = Number(r.total) || 0;
  const bloq = Q.qtd(Math.max(0, Math.min(total, Number(r.no_lote) || 0)));
  // Fase 5 (achado 1): a reprovacao so no que o total cobre alem do bloqueado de TODOS os lotes (nao so deste) — com o bloqueio de outro lote
  // no total, a reprovacao ja liberada pelo "Sem lote" deste voltava a contar e o estorno era recusado com as pecas no lote.
  const repr = Q.qtd(Math.min(n(r.repr), Math.max(0, total - Math.max(bloq, Number(r.com_lote) || 0))));
  const terc = Q.qtd(Math.min(n(r.terc), n(r.em_terceiros)));
  // eslint-disable-next-line global-require
  const caixa = Q.qtd(await require('./requisitionService').guardadoNoLoteDeOutras(db, materialId, loteId, null));
  return { saldo: Q.qtd(Number(r.saldo) || 0), preso: Q.qtd(caixa + n(r.insp) + bloq + repr + terc), codigo: r.codigo };
}

/** E2 da Etapa 116 (400, contrato congelado no plano). */
function mensagemEstornoSemSerie(codigo, n) {
  return `Não é possível estornar: esta saída baixou ${n} série(s) do material ${codigo} e o controle por número de série `
    + 'foi desligado depois — o estorno devolveria o saldo sem devolver as séries. Religue o controle por número de série no '
    + 'cadastro do material e estorne de novo.';
}

/**
 * Etapa 116 (C232, RN-07; Fase 2, R3): a recusa do estorno de Saida de material com a serie DESLIGADA, ou null. Sem serie
 * vinculada -> null (a Saida sem serie e estornavel). Parte das series ja reentrou (a Entrada v2 zera o vinculo) -> a
 * literal da 6b: religar nao adiantaria, a guarda da 6b recusaria depois. Todas ainda fora -> a E2 (religar destrava).
 */
async function recusaDoEstornoDeSaidaSemSerie(db, mov, codigo) {
  const baixadas = await contarSeriesDaSaida(db, mov.id);
  if (baixadas === 0) {
    // Etapa 120 (C234, B779): sem serie vinculada nao quer dizer "Saida sem serie" — as series dela podem ter voltado TODAS por
    // uma Entrada (a reativacao apaga o vinculo). Antes desta etapa o estorno devolvia a quantidade em dobro (medido: Entrada 2,
    // Saida 2, Entrada avulsa das 2, desliga, estorno -> fisico 4). A reativacao grava a saida de onde a serie saiu (motor, a
    // tabela da 119); com a serie ligada a guarda da 6b recusa o mesmo caso. Reativada antes da 120 (sem a coluna): a A68 acha.
    const voltou = await dbGet(db, 'SELECT 1 AS v FROM series_entrada_anterior_almoxarifado WHERE saida_anterior_id = ? LIMIT 1',
      [mov.id]);
    return voltou ? MSG_SERIES_REENTRARAM : null;
  }
  if (baixadas < Math.round(mov.quantidade)) return MSG_SERIES_REENTRARAM;
  return mensagemEstornoSemSerie(codigo, baixadas);
}

// Decisão (Etapa 2, Task 2): cancelarMovimentacao NÃO chama validarLocalizacaoParaMovimento.
// Reverter um movimento precisa ser sempre possível, mesmo que a localização envolvida tenha
// sido bloqueada (ou teve seus tipos_material_permitidos alterados) DEPOIS que o movimento
// original aconteceu — senão o saldo fica preso sem forma de estornar. Restrições de endereço
// só se aplicam a movimentos NOVOS via registrarMovimentacao.
/**
 * Etapa 97 (T1): `opcoesEstorno.compensacao === true` — o estorno de ENTRADA fica na regua de hoje (sem descontar a
 * caixa). So para as compensacoes de um evento que falhou no meio (`scrapService.compensarRetalho`,
 * `thirdPartyService.compensarTransformacao`): o credito que se desfaz e do MESMO evento, o par soma zero, e no legado
 * (caixa > fisico) a regua nova recusaria e deixaria retalho/peca fantasma (Fase 2, I-4). A rota nunca passa.
 */
async function cancelarMovimentacao(db, user, movimentoId, motivo, opcoesEstorno = {}) {
  if (!motivo) throw Object.assign(new Error('Justificativa obrigatória para cancelamento'), { status: 400 });
  const mov = await dbGet(db, 'SELECT * FROM movimentacoes_almoxarifado WHERE id = ?', [movimentoId]);
  if (!mov) throw Object.assign(new Error('Movimentação não encontrada'), { status: 404 });
  // Etapa 96 (Fase 2, M3): o livro antigo pode guardar a quantidade torta — o estorno reverte o numero arredondado.
  mov.quantidade = Q.qtd(mov.quantidade);
  // Etapa 74 (Fase 5): a movimentacao ja cancelada e recusada AQUI, antes de qualquer efeito — ate a Fase 5 so
  // o claim (la embaixo) recusava, e o segundo POST de estorno numa ENTRADA_COMPRA ja estornada liberava ANTES
  // a reserva da chegada de quem esperava (liberarParaEstorno) e so depois respondia "ja cancelada": a
  // requisicao perdia o material para quem fosse aprovado depois (C121 de volta). Mesma literal do claim, que
  // continua sendo a guarda da corrida (duas chamadas que passam aqui juntas).
  if (Number(mov.cancelado) === 1) throw Object.assign(new Error('Movimentação já cancelada'), { status: 400 });
  if (mov.tipo === 'ESTORNO') throw Object.assign(new Error('Estorno não pode ser estornado'), { status: 400 });
  if (['RESERVA', 'LIBERACAO_RESERVA'].includes(mov.tipo)) {
    throw Object.assign(new Error('Use a liberação de reserva para desfazer reservas'), { status: 400 });
  }
  // Etapa 5 (achado do review final): os tipos da quarentena não têm ramo de reversão aqui —
  // sem esta recusa, estornar uma QUARENTENA gravava a linha ESTORNO e marcava a original
  // cancelada SEM tocar em quantidade_em_inspecao: o livro afirmava uma reversão que não
  // aconteceu. Reverter de verdade também não caberia aqui: o retido de uma decisão pertence ao
  // ITEM do recebimento (recebimentos_material_itens_almoxarifado.quantidade_em_inspecao), que
  // este serviço não conhece — devolver só o pool do material recriaria o descasamento
  // item x material que a Task 4 fechou. A porta certa é a tela de Inspeções.
  if (['QUARENTENA', 'LIBERACAO_INSPECAO', 'REPROVACAO_INSPECAO', 'DECISAO_INSPECAO'].includes(mov.tipo)) {
    throw Object.assign(
      new Error('Movimento de inspeção não pode ser estornado pelo livro — use a tela de Inspeções para rever a decisão'),
      { status: 400 });
  }
  // Etapa 44 (achado IMPORTANT da revisão adversarial): a LIBERAÇÃO por não conformidade é um
  // `DESBLOQUEIO` — tipo que **é** estornável pelo livro, e por isso escapava das duas guardas ao
  // lado. Estorná-la devolvia a quantidade a `quantidade_bloqueada` e deixava o documento
  // `DECIDIDA` dizendo "aceito" com o material preso: o furo C57 ressuscitado, e desta vez **sem
  // saída** — a NC não pode ser redecidida (409) e uma NC nova da mesma inspeção devolve
  // `JA_LIBERADA`, porque `liberacao_nc_em` continua carimbado.
  //
  // Pior: o ramo `BLOQUEIO` do estorno **não tem guarda** contra `quantidade_atual`, então
  // liberar → consumir → estornar deixa `bloqueada > atual`, ou seja, **disponível negativo** —
  // exatamente a "retenção sem lastro físico" que o desenho da etapa evitou no caminho normal e
  // que voltaria por aqui, a dois cliques na tela do livro.
  //
  // A recusa casa pelo MOTIVO, e não por `documento_vinculado LIKE 'NC-%'`: o número é dado de
  // usuário em outros tipos de movimento, e o motivo é escrito por um único ponto do código.
  // Etapa 45: a devolução ao fornecedor herda a razão da recusa acima, e a herda mais forte.
  // Estorná-la traria o material de volta ao galpão com o documento dizendo "devolvido" — e **sem
  // saída**, porque a execução não se registra duas vezes (claim em `execucao_em` e no carimbo da
  // inspeção). O material voltaria bloqueado, sem ninguém para decidir de novo o que fazer com ele.
  //
  // Casa por **tipo**, e não por motivo como a recusa acima: `DEVOLUCAO_FORNECEDOR` é DEDICADO —
  // só nasce do documento —, então o tipo já é a régua exata. A recusa da liberação teve de casar
  // por motivo justamente porque `DESBLOQUEIO` é público e nasce também do bloqueio avulso.
  if (mov.tipo === 'DEVOLUCAO_FORNECEDOR') {
    throw Object.assign(
      new Error('Devolução ao fornecedor não pode ser estornada pelo livro — o material voltaria bloqueado com o documento dizendo que foi devolvido'),
      { status: 400 });
  }
  // Etapa 69 (D3/RN-02) — a SUCATA do material reprovado herda a recusa da devolucao, e pela mesma
  // razao: o estorno comum de SUCATA devolve ao DISPONIVEL (ramo `tiposSaida`), entao estorna-la
  // liberaria material CONDENADO, com a inspecao carimbada, a NC `EXECUTADA` e o sucateamento
  // `APROVADO` — sem nenhuma porta (as tres olham o carimbo). Correcao de sucateamento indevido = AJUSTE.
  //
  // O discriminador e `referencia = 'SUC-<id>'` + `nao_conformidade_id IS NOT NULL` no sucateamento
  // (Fase 2): a `referencia` e escrita no MESMO INSERT do livro (atomica com a linha), ao contrario
  // de `movimentacao_sucata_id`, gravado depois. Nao casa por `motivo`: o `returnService` grava
  // `SUCATA` com o motivo DIGITADO pelo usuario. A SUCATA do sucateamento COMUM continua estornavel.
  if (mov.tipo === 'SUCATA' && /^SUC-\d+$/.test(String(mov.referencia || ''))) {
    const sucId = Number(String(mov.referencia).slice(4));
    const ligado = await dbGet(db, `SELECT id FROM sucateamentos_almoxarifado
      WHERE id = ? AND material_id = ? AND nao_conformidade_id IS NOT NULL`, [sucId, mov.material_id]);
    if (ligado) {
      throw Object.assign(
        new Error('Sucateamento de material reprovado não pode ser estornado pelo livro — o material voltaria ao estoque disponível com a não conformidade dizendo que foi sucateado'),
        { status: 400 });
    }
  }
  if (mov.tipo === 'DESBLOQUEIO' && mov.motivo === MOTIVO_LIBERACAO_NC) {
    throw Object.assign(
      new Error('Liberação por não conformidade não pode ser estornada pelo livro — o documento continuaria dizendo "aceito" com o material bloqueado'),
      { status: 400 });
  }
  // Etapa 8b (achado da Task 4, que o plano não previa): mesma recusa, mesmo motivo. O par de
  // RETENÇÃO da remessa não tem ramo de reversão no if-chain abaixo — sem esta guarda, estornar
  // uma REMESSA_TERCEIRO gravaria a linha de ESTORNO e marcaria a original cancelada SEM tocar em
  // quantidade_em_terceiros: o livro afirmaria uma reversão que não aconteceu e a retenção ficaria
  // presa. Reverter de verdade também não caberia aqui: o retido pertence ao ITEM da remessa
  // (itens_remessa_terceiro_almoxarifado.quantidade_retornada e o status do documento), que este
  // serviço não conhece — mexer só no pool do material recriaria o descasamento item x material.
  // A porta certa é cancelar/encerrar a própria remessa.
  // (Contraste deliberado com PERDA_TERCEIRO/CONSUMO_TERCEIRO, que SÃO estornáveis pelo livro:
  // aqueles são saída de verdade e o estorno devolve ao disponível — ver tiposSaida abaixo.)
  if (['REMESSA_TERCEIRO', 'RETORNO_TERCEIRO'].includes(mov.tipo)) {
    throw Object.assign(
      new Error('Movimento de remessa a terceiro não pode ser estornado pelo livro — use a tela de Remessas para cancelar ou encerrar a remessa'),
      { status: 400 });
  }
  if (mov.requisicao_id) {
    throw Object.assign(new Error('Movimentação vinculada a requisição — use os fluxos da requisição (exclusão/encerramento)'), { status: 400 });
  }
  // Etapa 178 (C2): a SAIDA de uma entrega de EPI nao se estorna pelo livro — o material voltaria e a ficha do colaborador
  // (append-only, com a assinatura) continuaria dizendo que ele recebeu. Casa pelo VINCULO (`movimentacao_id` da entrega), nao
  // por `documento_vinculado LIKE 'EPI-%'` (o documento e digitavel na Saida avulsa). So a compensacao do proprio epiService
  // (a transacao da entrega falhou depois da saida) passa. A mesma condicao vai no claim, abaixo.
  if (opcoesEstorno.compensacao !== true
    && await dbGet(db, 'SELECT 1 AS v FROM entregas_epi_almoxarifado WHERE movimentacao_id = ?', [movimentoId])) {
    throw Object.assign(new Error(MSG_ESTORNO_SAIDA_EPI), { status: 400 });
  }
  // Etapa 362 (RN-362.07, B1794): as pernas da devolucao de EPI (ENTRADA_DEVOLUCAO + BLOQUEIO da quarentena) nao se estornam pelo livro — a
  // ficha (append-only) continuaria dizendo que devolveu. Casa pela REFERENCIA da propria perna (reservada no motor, gravada no mesmo INSERT
  // do livro), NAO pela tabela da devolucao: ela e gravada depois das pernas, e o claim abaixo roda fora da trava — um estorno reivindicado
  // nessa janela esperaria a trava e debitaria o fisico com o bloqueio de pe. Tirar o EPI da quarentena e o Desbloqueio. So a compensacao
  // da propria devolucao (a gravacao falhou depois das pernas) passa. Etapa 377 (RN-377.14, B1874): e o desfazer da devolucao, que grava o
  // registro dele na ficha — passa so por esta guarda (`desfazDevolucaoEpi`); a caixa, o material inativo e as outras continuam valendo.
  if (opcoesEstorno.compensacao !== true && opcoesEstorno.desfazDevolucaoEpi !== true && /^DEVEPI-/i.test(String(mov.referencia || '').trim())) {
    throw Object.assign(new Error(MSG_ESTORNO_DEVOLUCAO_EPI), { status: 400 });
  }

  // SEGUNDA declaracao de tiposSaida deste arquivo (a outra esta em registrarMovimentacao). Sao
  // duplicadas de proposito historico, e esquecer uma ao acrescentar tipo torna o motor
  // assimetrico — a saida entra pela regra nova e o estorno dela nao.
  //
  // Etapa 8: a guarda do dono (ownerRules.assertSaidaPermitida) NAO e chamada aqui, e isso e
  // decisao, nao esquecimento: o cancelamento DEVOLVE a chapa do cliente ao estoque — o oposto
  // de aplica-la no cliente errado. Espelhar a guarda aqui deixaria a saida errada sem como ser
  // desfeita, que e exatamente o contrario do que a guarda quer.
  //
  // Etapa 8, Task 6: DEVOLUCAO_CLIENTE entra em tiposSaida NOS DOIS lugares, e a decisao foi
  // tomada olhando este ramo, nao copiada do outro. Aqui nao ha "guarda a mais": o if-chain
  // abaixo nao tem `else` final, entao tipo que nao esta em tiposEntrada/tiposSaida/AJUSTE/
  // TRANSFERENCIA/BLOQUEIO/DESBLOQUEIO seria marcado `cancelado = 1` e ganharia linha de ESTORNO
  // com saldo_anterior == saldo_posterior — o livro diria que a devolucao foi desfeita e o
  // material NUNCA voltaria ao saldo. Assimetria silenciosa, do tipo que esta etapa inteira caca.
  // (Contraste deliberado com a guarda do dono acima, que fica SO em registrarMovimentacao: la o
  // motivo para nao espelhar e que o cancelamento devolve a chapa ao estoque.)
  //
  // Etapa 8b: PERDA_TERCEIRO/CONSUMO_TERCEIRO entram aqui tambem, e a decisao foi tomada olhando
  // ESTE ramo. O ramo de saida abaixo credita quantidade_atual e NAO recria
  // quantidade_em_terceiros — o que e exatamente o comportamento certo, e nao um efeito colateral
  // aceito de ma vontade: quando alguem estorna a baixa, a remessa ja esta ENCERRADA, e recriar a
  // retencao seria um hold sem remessa viva por tras — o saldo orfao que a decisao 4 do design
  // rejeita. O material volta ao DISPONIVEL, que e o unico estado que sobra fazendo sentido.
  // Deixa-los FORA seria o pior dos mundos: cairiam no if-chain sem ramo, marcados cancelado = 1
  // com linha de ESTORNO de saldo_anterior == saldo_posterior, e o material baixado nunca voltaria.
  //
  // Etapa 8c: RETORNO_TRANSFORMACAO entra aqui TAMBEM, e a decisao foi tomada olhando ESTE ramo e
  // nao copiada do outro. O ramo de entrada abaixo subtrai quantidade_atual e NAO reverte custo
  // (decisao explicita da Etapa 1, ~:1548) — comportamento aceito e testado como tal em
  // tests/api/transformacaoMotor.api.test.js. Deixa-lo FORA seria o pior dos mundos: cairia no
  // if-chain sem ramo (nao ha `else` final), marcado cancelado=1 com linha de ESTORNO de
  // saldo_anterior == saldo_posterior, e a peca creditada nunca sairia do saldo.
  const tiposEntrada = movementTypes.TIPOS_ENTRADA;
  const tiposSaida = movementTypes.TIPOS_SAIDA;
  const material = await getMaterial(db, mov.material_id);
  // Etapa 113 (Fase 5, RN-09): o estorno e um movimento — estornar a Saida de um material inativado devolvia o saldo a
  // ele (inativo com saldo: o estado que o "Inativar" passou a proibir, e a Saida seguinte recusada). A mesma literal do
  // motor; reativar (Materiais -> Inativos) destrava. A compensacao interna (desfazer o proprio evento que acabou de
  // falhar) nao passa por aqui, como na guarda do dono abaixo.
  if (!material.ativo && opcoesEstorno.compensacao !== true) {
    throw Object.assign(new Error('Material inativo não pode ser movimentado'), { status: 400 });
  }

  // Etapa 106 (C211, RN-01/RN-05/RN-07; B707): o estorno do ajuste de material de cliente exige `ajustar_material_cliente`
  // — a mesma permissao do ajuste (Etapa 8, decisao 7). AQUI, antes de qualquer efeito (inspecao, serie, reserva da
  // chegada, claim): a recusa nao toca o livro nem o saldo. Depois das recusas por tipo e da "ja cancelada" (lidas antes
  // do material). A compensacao interna nao passa (nenhuma estorna ajuste hoje; compensar o proprio evento que falhou
  // nunca pode parar em permissao). Os outros estornos de material de cliente ficam so com o gate da rota (B708).
  const donoEstornoAjuste = opcoesEstorno.compensacao === true ? null
    : await ownerRules.assertEstornoDeAjustePermitido(db, material, mov.tipo, user);

  // Etapa 71 (Fase 2, corrige a RN-08/C108 do plano, que estavam ERRADAS): a ENTRADA_COMPRA de nota
  // cujo item ainda tem quantidade EM INSPECAO nao e estornavel. O plano dizia que o motor ja recusava
  // (falta de disponivel, "material ja consumido") — so recusava SEM outro estoque do material. Com
  // outro saldo cobrindo o disponivel (saldo global, regra do CLAUDE.md) o estorno passava, a inspecao
  // continuava com o retido e depois aprovava o que "nao entrou" (sonda 71r-b). A porta certa e a
  // inspecao: decidida ela, o estorno segue o caminho normal. Antes do claim: nada foi tocado.
  //
  // O item e o do vinculo (T1); sem vinculo (legado), os itens do par recebimento+material ainda sem
  // dono — conservador: um irmao retido do mesmo material tambem recusa.
  if (mov.tipo === 'ENTRADA_COMPRA' && mov.recebimento_id) {
    const retido = await dbGet(db, `SELECT COALESCE(SUM(COALESCE(quantidade_em_inspecao, 0)), 0) AS q
      FROM recebimentos_material_itens_almoxarifado
      WHERE recebimento_id = ? AND (movimentacao_entrada_id = ?
        OR (movimentacao_entrada_id IS NULL AND material_id = ?))`,
    [mov.recebimento_id, movimentoId, mov.material_id]);
    const emInspecao = parseFloat(retido && retido.q) || 0;
    if (emInspecao > EPSILON_DIVERGENCIA) {
      const qtdTexto = Number(emInspecao.toFixed(6));
      throw Object.assign(new Error(
        `Esta entrada tem ${numeroPtBr(qtdTexto)} ${material.unidade || 'un'} em inspeção — decida a inspeção antes de estornar a entrada`),
      { status: 400 });
    }

    // Etapa 71, Fase 5 (decisao reversivel, letra B): a entrada cujo item teve QUALQUER inspecao com
    // REPROVADO tambem nao e estornavel. A reprovacao zera o em_inspecao e passa o retido para
    // `quantidade_bloqueada` com NC aberta — a guarda acima nao via, e o estorno passava: sem lote o
    // reprovado saia DUAS vezes (estorno + devolucao/sucata da NC); com lote a NC ficava presa
    // ("Saldo insuficiente no lote"). O reprovado tem caminho proprio (a NC: devolver/sucatear); o
    // estorno da entrada inteira debitaria de novo o que ja saiu ou esta bloqueado. Descartado:
    // estornar so a parte aprovada (o livro tem UMA movimentacao por item; partir o estorno e motor
    // novo) e liberar o bloqueado no estorno (apagaria a NC aberta). Inspecao so com aprovado
    // continua estornavel. Mesma resolucao de item da guarda acima (vinculo ou par legado sem dono).
    const reprovado = await dbGet(db, `SELECT COALESCE(SUM(COALESCE(i.quantidade_reprovada, 0)), 0) AS q
      FROM inspecoes_recebimento_almoxarifado i
      JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = i.recebimento_item_id
      WHERE ri.recebimento_id = ? AND (ri.movimentacao_entrada_id = ?
        OR (ri.movimentacao_entrada_id IS NULL AND ri.material_id = ?))`,
    [mov.recebimento_id, movimentoId, mov.material_id]);
    const qtdReprovada = parseFloat(reprovado && reprovado.q) || 0;
    if (qtdReprovada > EPSILON_DIVERGENCIA) {
      throw Object.assign(new Error(
        `Esta entrada teve ${numeroPtBr(qtdReprovada)} ${material.unidade || 'un'} reprovado(s) na inspeção — `
        + 'o reprovado sai pela não conformidade; esta entrada não pode ser estornada'),
      { status: 400 });
    }
  }

  // Etapa 117: a devolucao a que esta ENTRADA_DEVOLUCAO pertence (identidade: a primeira ENTRADA_DEVOLUCAO com a referencia, do mesmo
  // material — Fase 2, R2: uma entrada digitada com a referencia DEV-<id> nao e da devolucao). Lida aqui desde a Etapa 262 (antes, la
  // embaixo, junto da guarda da Sucata): a RN-262.01 vem antes das guardas de serie (Fase 2 da 262, achado 4 — numa requisicao excluida
  // a guarda de serie mandaria estornar saidas a toa e depois recusaria do mesmo jeito).
  const devolucaoDaEntrada = mov.tipo === 'ENTRADA_DEVOLUCAO' && /^DEV-\d+$/.test(String(mov.referencia || ''))
    ? await dbGet(db, `SELECT d.id, d.destino, d.movimentacao_saida_id FROM devolucoes_material_almoxarifado d
        WHERE d.id = ? AND d.material_id = ? AND ${ENTRADA_DA_DEVOLUCAO_SQL} = ?`,
    [Number(String(mov.referencia).slice(4)), mov.material_id, mov.id])
    : null;
  // Etapa 262 (C552, RN-262.01; B1618): a devolucao de uma requisicao excluida — antes de tudo da entrada da devolucao (Sucata,
  // Quarentena, series): nenhum outro estorno a destrava. De novo dentro da secao da trava (RN-262.04: a exclusao pega a mesma trava).
  const guardaDaDevolucao = !!devolucaoDaEntrada && opcoesEstorno.compensacao !== true;
  if (guardaDaDevolucao) {
    const msg = await recusaDaDevolucaoDeRequisicaoExcluida(db, mov, devolucaoDaEntrada);
    if (msg) throw Object.assign(new Error(msg), { status: 400 });
  }

  // Serie (Etapa 6b, Task 5): guarda ANTES do claim `cancelado = 1` — antes de marcar a
  // movimentação como cancelada, precisa ficar claro que a reversão é possível. Estornar uma
  // ENTRADA de material com série só é seguro se TODAS as unidades daquela entrada ainda
  // estiverem EM_ESTOQUE; se alguma já saiu (ENTREGUE/SUCATEADA), `reverterEntrada` marcaria
  // ESTORNADA só as que sobraram e o par serie<->movimentação ficaria inconsistente com o
  // saldo estornado (o invariante COUNT(serie)==quantidade_atual quebra do lado da série ficar
  // "presente" numa entrada que o livro diz ter sido desfeita). Recusar aqui, antes do claim, é
  // mais simples que reverter o claim no catch — nada foi tocado ainda.
  if (tiposEntrada.includes(mov.tipo) && material.controle_serie) {
    const presentes = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
      WHERE movimentacao_entrada_id = ? AND status = 'EM_ESTOQUE'`, [movimentoId]);
    if (presentes.n < Math.round(mov.quantidade)) {
      throw Object.assign(new Error(
        'estorno de entrada recusado: ha series desta entrada ja movimentadas — estorne as saidas primeiro'),
        { status: 400 });
    }
  }

  // Serie (Etapa 6b, review final do branch): guarda simétrica à de cima, para o ramo de SAÍDA.
  // Sonda do review: entrada da série SN-1 -> saída (série ENTREGUE, movimentacao_saida_id=M) ->
  // reentrada manual via ENTRADA v2 (`entradaSeries` reativa e ANULA movimentacao_saida_id, ver
  // seriesService.js) -> cancelar a saída M: `reverterSaida` filtra por
  // `movimentacao_saida_id = M AND status IN ('ENTREGUE','SUCATEADA')` e não acha nada (a série
  // escapou do filtro porque a reentrada zerou o vínculo) — sem esta guarda o cancelamento seguia
  // em frente e devolvia o saldo mesmo assim: quantidade_atual contava a unidade que já estava
  // fisicamente presente de novo desde a reentrada, dobrada. Invariante COUNT(série presente) ==
  // quantidade_atual quebrado pra sempre — não há segunda chance depois: o claim abaixo já teria
  // marcado `cancelado=1`, não sobra estorno para desfazer isto.
  // Etapa 116 (Fase 2, R2; B756): a Saida que ja teve devolucao (tela de Devolucoes) nao e estornavel — o estorno credita
  // a quantidade inteira da saida de novo, e o que voltou pela devolucao era contado duas vezes (medido: entrada 5, saida 2,
  // devolucao 2 -> 5; estorno -> 7), em material com ou sem serie. A devolucao ja recusa a saida estornada (returnService);
  // este e o lado que faltava. A conta e a mesma da devolucao (`SUM(quantidade)` das devolucoes da saida). Antes das guardas
  // de serie: com devolucao, religar a serie (a E2) nao adiantaria. A compensacao interna nao passa.
  // Etapa 178 (Fase 5, importante 2): a compensacao da entrega de EPI pede `semDevolucaoViva: true` e passa por esta guarda
  // (e pela do claim) — uma devolucao gravada entre a saida e a transacao da entrega ja devolveu o material; estornar a saida
  // por cima contava duas vezes (medido: 10 -> 11). As outras compensacoes ficam como estavam.
  const exigeSemDevolucao = opcoesEstorno.compensacao !== true || opcoesEstorno.semDevolucaoViva === true;
  if (tiposSaida.includes(mov.tipo) && exigeSemDevolucao) {
    const msgDevolvida = await recusaDoEstornoDeSaidaDevolvida(db, mov, material.unidade);
    if (msgDevolvida) throw Object.assign(new Error(msgDevolvida), { status: 400 });
  }

  // Etapa 117 (C237, RN-05; B760): a ENTRADA_DEVOLUCAO de uma devolucao para SUCATA nao se estorna com a perna SUCATA de pe —
  // o material ja saiu pela sucata, e o estorno da entrada o tirava de novo (8 -> 6). Estornada a sucata (o material volta,
  // como numa devolucao para o estoque), a entrada estorna. Antes do claim: nada tocado; a condicao tambem no claim (a
  // sucata nao pode voltar a ficar de pe entre esta leitura e a gravacao — o estorno dela que falha desfaz o proprio claim).
  // A compensacao interna nao passa. So a entrada DA devolucao (identidade: a primeira ENTRADA_DEVOLUCAO com a referencia,
  // do mesmo material — Fase 2, R2): uma entrada digitada com a referencia DEV-<id> nao e da devolucao.
  // `devolucaoDaEntrada` (lida la em cima desde a 262) serve tambem as series (Fase 2, R1): o estorno da entrada de uma devolucao que
  // citou a saida devolve as series a "Entregue" naquela saida (o material nao voltou), em vez de "Estornada".
  const entradaDaSucata = !!devolucaoDaEntrada && devolucaoDaEntrada.destino === 'SUCATA' && opcoesEstorno.compensacao !== true;
  if (entradaDaSucata) {
    const viva = await dbGet(db, `SELECT 1 AS v WHERE ${sucataViva('?', '?')}`, [mov.referencia, mov.material_id]);
    if (viva) throw Object.assign(new Error(mensagemEntradaDaSucata(mov.referencia)), { status: 400 });
  }
  // Etapa 262 (C239, RN-262.02; B1617): a devolucao para Quarentena com o bloqueio dela de pe. De novo dentro da secao (RN-262.04: o
  // estorno do Desbloquear e o do Bloqueio pegam a mesma trava).
  if (guardaDaDevolucao) {
    const msg = await recusaDaDevolucaoEmQuarentena(db, mov, devolucaoDaEntrada, material.unidade);
    if (msg) throw Object.assign(new Error(msg), { status: 400 });
  }

  if (tiposSaida.includes(mov.tipo) && material.controle_serie) {
    const entregues = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
      WHERE movimentacao_saida_id = ? AND status IN ('ENTREGUE', 'SUCATEADA')`, [movimentoId]);
    if (entregues.n < Math.round(mov.quantidade)) {
      throw Object.assign(new Error(MSG_SERIES_REENTRARAM), { status: 400 });
    }
  }

  // Etapa 116 (C232, RN-07; B754): a Saida que baixou series de um material com a serie DESLIGADA depois nao e estornavel —
  // o ramo de saida so devolve serie com o controle ligado, entao o fisico voltava e as series ficavam "Entregue": religar
  // deixava fisico e series sem bater, e cadastrar de novo o numero de uma serie Entregue e recusado. Antes do claim: nada
  // e tocado. O caminho e religar e estornar de novo (a guarda acima e o ramo de saida devolvem as series). A compensacao
  // interna nao passa (desfazer o proprio evento que falhou nunca para aqui). A mesma recusa sob a trava, no ramo de saida,
  // para o desligar que cai entre esta leitura e a reversao (RN-08).
  if (tiposSaida.includes(mov.tipo) && !material.controle_serie && opcoesEstorno.compensacao !== true) {
    const recusa = await recusaDoEstornoDeSaidaSemSerie(db, mov, material.codigo);
    if (recusa) throw Object.assign(new Error(recusa), { status: 400 });
  }

  // Etapa 62 (Fase 2, critico): o estorno do AJUSTE reverte so o fisico — com series, as criadas pelo
  // ajuste ficavam presentes e as baixadas ficavam BAIXADA, e o invariante quebrava de novo. O livro
  // nao guarda com seguranca QUAIS series desfazer (uma entrada posterior reativa a BAIXADA e zera o
  // vinculo), entao: recusa, e o caminho e um NOVO ajuste (que pede as series). Letra B.
  if (mov.tipo === 'AJUSTE' && material.controle_serie) {
    throw Object.assign(new Error(
      'estorno de ajuste de material com serie recusado — faca um novo ajuste (ele pede as series)'),
      { status: 400 });
  }

  // Etapa 74 (T3, D8/B374): o estorno da ENTRADA_COMPRA desfaz, antes do claim, a reserva que a propria nota
  // criou para quem esperava (reservaChegadaService) — so o necessario, da ultima na ordem para a primeira,
  // so de quem espera sem nada separado. Sem isto a nota que atendeu alguem ficava inestornavel ("material ja
  // consumido") ate alguem liberar a mao. Se nem assim cabe, nada e tocado e a recusa abaixo e a da 71.
  // `require` lazy: reservaChegadaService requer este motor no topo. Nao-fatal: a falha cai na recusa de hoje.
  //
  // Etapa 74 (Fase 5): duas defesas para a reserva liberada nao se perder num estorno que nao acontece.
  //  (1) PRE-CHECAGEM do lote, antes de liberar: a recusa da linha do lote (ramo de ENTRADA, `minimo`) vinha
  //      DEPOIS da liberacao — a requisicao perdia a reserva e o estorno nao acontecia. Mesma condicao e mesma
  //      literal do ramo (que continua la, para a corrida). So ENTRADA_COMPRA: e o unico tipo que libera.
  //  (2) RECRIACAO geral: se o estorno falhar por QUALQUER motivo depois de liberar (claim perdido, ledger,
  //      guarda do ramo), `recriarReservasDoEstorno` recria exatamente o que foi liberado e o status e
  //      recalculado; a falha original continua sendo a resposta.
  // Descartado: mover a liberacao para DEPOIS do debito do ramo de entrada (ela existe justamente para o
  // debito caber no disponivel) e envolver tudo numa transacao (o motor nao tem transacao — Postgres depois).
  //
  // Etapa 248 (C525 + C534, B1506 revista): a pre-checagem e a liberacao rodam DENTRO da secao da trava do material (o comeco do
  // `try` da secao, depois do claim) — `contaDaNotaSobTrava` abaixo. Ate a 247 rodavam aqui, ANTES do claim e fora da trava: a
  // liberacao do lote (que reserva para quem espera sob a trava) no meio fazia o estorno nao soltar nada e ser recusado (C525), e o
  // lote liberado entre a leitura e a soltura fazia o estorno soltar a reserva de quem ja podia sair (C534). Medido com gancho
  // (`estornoNotaSobTrava.api.test.js`, 0/4 antes). Com a conta depois do claim, o claim perdido nao tem nada a recriar.
  let liberadasNoEstorno = [];
  let requisicoesDoEstorno = [];
  const contaDaNotaSobTrava = async () => {
    if (!(mov.tipo === 'ENTRADA_COMPRA' && mov.recebimento_id)) return;
    const permiteNegativoPre = material.permite_saldo_negativo || (await getConfig(db, 'permite_saldo_negativo_global')) === '1';
    if (mov.lote_id && !permiteNegativoPre) {
      const linhaLote = await dbGet(db, `SELECT quantidade FROM estoque_saldo_almoxarifado
        WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS ?`,
      [mov.material_id, (mov.localizacao_destino_id || material.localizacao_padrao_id) || null, mov.lote_id]);
      if (linhaLote && Number(linhaLote.quantidade) < Number(mov.quantidade)) {
        throw Object.assign(new Error(mensagemLoteNaoComportaEstorno(mov, linhaLote.quantidade)), { status: 400 });
      }
    }
    try {
      // eslint-disable-next-line global-require
      liberadasNoEstorno = await require('./reservaChegadaService').liberarParaEstorno(db, user, mov);
      // Etapa 171 (T2, I5): a reserva da OS liberada no estorno nao tem requisicao (`requisicao_id: null`).
      requisicoesDoEstorno = [...new Set(liberadasNoEstorno.map((l) => l.requisicao_id).filter((x) => x != null))];
    } catch (e) {
      console.warn(`[almoxarifado] liberacao das reservas da chegada no estorno falhou (movimentacao ${movimentoId}): ${e.message}`);
    }
  };

  // Claim atômico ANTES de aplicar qualquer efeito inverso (achado do review final: double-cancel
  // race). O UPDATE...WHERE cancelado = 0 é a própria seção crítica sob o lock de linha do SQLite:
  // de duas chamadas concorrentes para o mesmo movimentoId, só uma tem changes = 1 — essa é a
  // única que segue para reverter saldo; a outra falha aqui, antes de tocar em qualquer saldo.
  // Também zera regularizacao_pendente aqui (achado do review: estorno deixava a pendência viva).
  // Etapa 116 (Fase 5, revisor 2): na Saida, o claim so vale se nenhuma devolucao viva cita a saida — a conferencia e a
  // gravacao num comando so. A guarda acima le fora de qualquer trava, e a devolucao concorrente (que grava a linha dela com
  // a condicao inversa, `cancelado = 0`, em returnService) passava entre as duas: 30/30 rodadas com o fisico em dobro.
  const claimSemDevolucao = tiposSaida.includes(mov.tipo) && exigeSemDevolucao;
  const claim = await dbRun(db, `UPDATE movimentacoes_almoxarifado
    SET cancelado = 1, cancelado_por = ?, cancelado_em = CURRENT_TIMESTAMP, cancelamento_motivo = ?, regularizacao_pendente = 0
    WHERE id = ? AND cancelado = 0${claimSemDevolucao ? ` AND NOT EXISTS (SELECT 1 FROM devolucoes_material_almoxarifado d
      WHERE d.movimentacao_saida_id = movimentacoes_almoxarifado.id AND ${DEVOLUCAO_VIVA_SQL})` : ''}${
  entradaDaSucata ? ` AND NOT ${sucataViva('movimentacoes_almoxarifado.referencia', 'movimentacoes_almoxarifado.material_id')}` : ''}${
  // Etapa 178 (C2): a entrega de EPI gravada entre a guarda la de cima e este claim tambem recusa (a transacao da entrega so
  // grava com a saida de pe — as duas condicoes ordenam a corrida).
  opcoesEstorno.compensacao !== true ? ` AND NOT EXISTS (SELECT 1 FROM entregas_epi_almoxarifado ee
      WHERE ee.movimentacao_id = movimentacoes_almoxarifado.id)` : ''}`,
  [user.id, motivo, movimentoId]);
  if (!claim.changes) {
    if (opcoesEstorno.compensacao !== true
      && await dbGet(db, 'SELECT 1 AS v FROM entregas_epi_almoxarifado WHERE movimentacao_id = ?', [movimentoId])) {
      await recriarReservasDoEstorno(db, user, liberadasNoEstorno, movimentoId);
      await recalcularStatusAposEstorno(db, requisicoesDoEstorno);
      throw Object.assign(new Error(MSG_ESTORNO_SAIDA_EPI), { status: 400 });
    }
    if (entradaDaSucata && await dbGet(db, `SELECT 1 AS v WHERE ${sucataViva('?', '?')}`, [mov.referencia, mov.material_id])) {
      throw Object.assign(new Error(mensagemEntradaDaSucata(mov.referencia)), { status: 400 });
    }
    if (claimSemDevolucao) {
      const msgDevolvida = await recusaDoEstornoDeSaidaDevolvida(db, mov, material.unidade);
      if (msgDevolvida) throw Object.assign(new Error(msgDevolvida), { status: 400 });
    }
    // Etapa 74 (Fase 5): outro estorno ganhou o claim — o que ESTE liberou volta para quem esperava.
    await recriarReservasDoEstorno(db, user, liberadasNoEstorno, movimentoId);
    await recalcularStatusAposEstorno(db, requisicoesDoEstorno);
    throw Object.assign(new Error('Movimentação já cancelada'), { status: 400 });
  }

  let estornoId;

  // Fix round 1 (Task 5, achado do review por sonda): rastreadores de compensação, populados
  // só pelos ramos de ENTRADA/SAIDA (os únicos que tocam série). Até este fix, o `catch` abaixo
  // só desfazia o CLAIM (`cancelado = 0`) — se o efeito inverso (saldo + série) já tinha
  // aplicado com sucesso e só o INSERT do ledger de ESTORNO falhasse depois, saldo e série
  // ficavam no estado REVERTIDO (como se o estorno tivesse acontecido) mas a movimentação
  // original voltava a `cancelado = 0`, livre para ser cancelada de novo. Sonda do review:
  // entrada de 2 séries -> saída das 2 -> cancelar a saída com o INSERT do ledger forçado a
  // falhar -> saldo volta a 2 e séries a EM_ESTOQUE (efeito aplicado), mas `cancelado` volta a
  // 0 -> um SEGUNDO `/cancelar` na mesma movimentação tem sucesso e soma o saldo de novo (2 ->
  // 4) sem tocar série (que já estava EM_ESTOQUE, fora do filtro de `reverterSaida`) ->
  // `presentes=2 != quantidade_atual=4`, invariante corrompido PERMANENTEMENTE (o segundo
  // cancelamento é bem-sucedido, não há mais claim para tentar de novo).
  let compensarQuantidadeMaterial = null; // delta a devolver em quantidade_atual, se o ledger falhar
  let compensarLinha = null; // { loc, loteId, delta } — delta a reaplicar na linha específica de saldo
  // Etapa 51 (Fase 5): o estorno de entrada sem lote pode debitar VARIAS linhas (claimSaldoSemLote) —
  // a compensacao devolve cada uma pelo id.
  let compensarLinhasClaim = null;
  let compensarSyncLocalizacaoPadrao = null; // { loteId } — reconciliarEstornoSemLinha sincronizou a linha padrão; refazer DEPOIS de restaurar quantidade_atual
  let seriesEntradaRevertidas = []; // afetadas[] de reverterEntrada, para desfazerReverterEntrada
  let seriesSaidaRevertidas = []; // afetadas[] de reverterSaida, para desfazerReverterSaida
  // Etapa 118 (C238, RN-01..RN-05; B769): os ramos que nao tinham desfazer. Com o livro falhando, o estorno respondia 500 com
  // `cancelado = 0` e o efeito aplicado — bloqueio 2 -> 0 (e o estorno de novo recusava: preso), desbloqueio 0 -> 2 (e de novo:
  // 4), AJUSTE com localizacao 7 -> 5 (e de novo: 3), transferencia com as linhas trocadas (preso). Medido.
  let compensarBloqueada = null; // delta a somar em quantidade_bloqueada (BLOQUEIO: +q; DESBLOQUEIO: -q)
  let compensarLinhasPorId = null; // [{ id, quantidade }] — TRANSFERENCIA: o delta de volta em cada linha, pelo id
  let compensarSeriesTransferencia = null; // Etapa 265 (RN-265.05): [{ serie_id, localizacao_nova_id }] — as series que ja voltaram
  // Etapa 117 (C235, RN-06): o desfazer dos efeitos de serie e saldo numa funcao so, chamada de dentro da secao do ramo de
  // saida (sob a trava) ou do catch de fora (os outros ramos). Idempotente: zera os rastreadores ao terminar — o catch de
  // fora, chamado depois do de dentro, nao desfaz em dobro. A ordem e a do fix round 1 da 6b (comentario no catch).
  // Fase 5 (revisor 2, A1): cada rastreador e zerado logo DEPOIS do seu passo dar certo — se um passo falhar, o catch de fora
  // refaz so o que falta (o que falhou e os seguintes); zerar so no fim fazia o de fora repetir os ja feitos (a linha de saldo
  // debitada duas vezes: fisico 3 com as linhas em 1).
  const desfazerEfeitosDoEstorno = async () => {
    if (seriesSaidaRevertidas.length > 0) {
      await seriesService.desfazerReverterSaida(db, seriesSaidaRevertidas);
      seriesSaidaRevertidas = [];
    }
    if (seriesEntradaRevertidas.length > 0) {
      await seriesService.desfazerReverterEntrada(db, seriesEntradaRevertidas);
      seriesEntradaRevertidas = [];
    }
    if (compensarLinha) {
      const linha = compensarLinha;
      await dbRun(db, `UPDATE estoque_saldo_almoxarifado
        SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP
        WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS ?`,
        [linha.delta, mov.material_id, linha.loc || null, linha.loteId || null]);
      compensarLinha = null;
    }
    if (compensarLinhasClaim) {
      // linha a linha: a que ja voltou sai da lista (o refazer de fora devolve so as que faltam)
      while (compensarLinhasClaim.length) {
        const l = compensarLinhasClaim[0];
        await dbRun(db, `UPDATE estoque_saldo_almoxarifado
          SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [l.quantidade, l.id]);
        compensarLinhasClaim.shift();
      }
      compensarLinhasClaim = null;
    }
    if (compensarQuantidadeMaterial) {
      const delta = compensarQuantidadeMaterial;
      await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [delta, mov.material_id]);
      compensarQuantidadeMaterial = null;
    }
    if (compensarSyncLocalizacaoPadrao) {
      await syncSaldoLocalizacaoPadrao(db, mov.material_id, compensarSyncLocalizacaoPadrao.loteId);
      compensarSyncLocalizacaoPadrao = null;
    }
    if (compensarSeriesTransferencia) {
      // Etapa 265 (RN-265.05): as series que ja voltaram para a origem vao de novo para o destino (antes das linhas, o inverso da ordem)
      while (compensarSeriesTransferencia.length) {
        const s = compensarSeriesTransferencia[compensarSeriesTransferencia.length - 1];
        await dbRun(db, 'UPDATE series_almoxarifado SET localizacao_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [s.localizacao_nova_id, s.serie_id]);
        compensarSeriesTransferencia.pop();
      }
      compensarSeriesTransferencia = null;
    }
    if (compensarLinhasPorId) {
      while (compensarLinhasPorId.length) {
        const l = compensarLinhasPorId[0];
        await dbRun(db, `UPDATE estoque_saldo_almoxarifado
          SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [l.quantidade, l.id]);
        compensarLinhasPorId.shift();
      }
      compensarLinhasPorId = null;
    }
    if (compensarBloqueada) {
      const delta = compensarBloqueada;
      await dbRun(db, `UPDATE materiais_almoxarifado
        SET quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [delta, mov.material_id]);
      compensarBloqueada = null;
    }
  };
  // Etapa 118 (Fase 2, achado 4c): o claim desfeito tambem de dentro da secao — solto antes, um estorno de novo nessa janela
  // ouvia "Movimentação já cancelada" (falso) e a devolucao da saida a recusa de "estorno em andamento" (C240) por mais tempo.
  // UMA vez so (Fase 5, revisor 2): o catch de fora o repetia depois de soltar a trava, com um UPDATE incondicional — um segundo
  // estorno da mesma movimentacao que gravasse o claim entre os dois desfazeres tinha o claim apagado, concluia com 200 e deixava
  // o original com cancelado = 0 e o estorno no livro (o terceiro estorno creditava de novo: 10 -> 12, 30/30 com o desfazer de
  // dentro atrasado). O de fora so roda se o de dentro nao rodou (a falha antes da secao, ou o de dentro que falhou).
  let claimDesfeito = false;
  const desfazerClaim = async () => {
    if (claimDesfeito) return;
    await dbRun(db, `UPDATE movimentacoes_almoxarifado SET cancelado = 0, cancelado_por = NULL, cancelado_em = NULL,
      cancelamento_motivo = NULL, regularizacao_pendente = ? WHERE id = ?`, [mov.regularizacao_pendente, movimentoId]);
    claimDesfeito = true;
  };

  try {
    let saldoAntes = material.quantidade_atual;
    let saldoDepois = saldoAntes;
    // Etapa 117 (C235, RN-06; B762): o registro do estorno no livro numa funcao so — o ramo de saida o chama DENTRO da secao
    // da trava (ver la); os outros ramos, depois do if-chain, como sempre. Le saldoAntes/saldoDepois na hora da chamada.
    const gravarLivroDoEstorno = async () => {
      const r = await dbRun(db, `INSERT INTO movimentacoes_almoxarifado
        (material_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia, observacoes,
         usuario_id, usuario_nome, localizacao_origem_id, localizacao_destino_id, lote, lote_id, unidade,
         projeto_id, os_id, cliente_id, documento_vinculado, justificativa, centro_custo_id, motivo_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
        mov.material_id, 'ESTORNO', mov.quantidade, Q.qtd(saldoAntes), Q.qtd(saldoDepois),
        `Estorno mov. #${movimentoId}`, mov.referencia, null,
        user.id, user.nome || user.email,
        mov.localizacao_destino_id, mov.localizacao_origem_id, mov.lote, mov.lote_id, mov.unidade,
        mov.projeto_id, mov.os_id, mov.cliente_id, `ESTORNO-${movimentoId}`, motivo,
        mov.centro_custo_id,
        // Etapa 344 (B1729): o motivo do cadastro do estorno, ja validado pela rota fora da trava — so gravado aqui, dentro da secao.
        // Nunca o da original (o ESTORNO nao herda, Etapa 66 (8)); os outros chamadores (sucata, remessa, EPI) nao passam.
        Number.isInteger(opcoesEstorno.motivoId) && opcoesEstorno.motivoId > 0 ? opcoesEstorno.motivoId : null,
      ]);
      // `movimento_estorno_id` e a ULTIMA escrita do estorno que deu certo — a regua da devolucao viva le so o estorno com
      // ele (devolucaoViva.js, Fase 2 R3). Se ele falhar, a linha ESTORNO acabada de gravar sai de novo (Fase 2, R4): sem
      // isto o livro ficava com um estorno de algo que o desfazer devolveu.
      try {
        await dbRun(db, 'UPDATE movimentacoes_almoxarifado SET movimento_estorno_id = ? WHERE id = ?', [r.lastID, movimentoId]);
      } catch (eVinculo) {
        await dbRun(db, "DELETE FROM movimentacoes_almoxarifado WHERE id = ? AND tipo = 'ESTORNO'", [r.lastID]);
        throw eVinculo;
      }
      estornoId = r.lastID;
    };

    // Etapa 118 (C238, C243; B769, B770): UMA secao da trava do material do efeito ao livro, em TODOS os ramos — a forma que a
    // 117 deu ao ramo de saida (C235). Ate a 118 o ramo de entrada travava so o debito (as linhas, as series e o livro rodavam
    // fora: uma devolucao avulsa das mesmas series cabia entre a troca das series e o desfazer — fisico 4 com 2 series, 3/3),
    // e BLOQUEIO e TRANSFERENCIA nao travavam nada (o desfazer do bloqueio subtrai do disponivel). Se algo falha aqui dentro, o
    // desfazer dos efeitos e do claim roda ANTES de soltar. Fora da secao: o recalculo das requisicoes (pega a mesma trava por
    // `comLockDosMateriais` — ela nao e reentrante; o descartado da B762), o pedido de compra, o alerta e a notificacao. Esta linha
    // dizia que a liberacao e a recriacao das reservas da chegada tambem ficavam fora — valeu ate a 247; desde a Etapa 248 (C525,
    // C534) as duas rodam aqui dentro (`contaDaNotaSobTrava` e o catch abaixo). As `naTravaDoMaterial` de dentro (as escritas do motor chamadas daqui) passam direto.
    await trava.naTravaDoMaterial(mov.material_id, async () => {
      try {
        // Etapa 295 (Fase 5, achado 1; B1699): o "saldo antes" do livro do estorno relido DENTRO da secao. A leitura de cima e de antes da
        // trava: uma Saida do mesmo material no meio deixava o ESTORNO do Ajuste com 7 -> 8 num total que foi de 5 para 8, e o da Saida com
        // 6 -> 10 num total que ficou em 9 (o credito e relativo; so o livro errava). As telas mostram o numero por |depois - antes| desde a 295.
        const totalNaSecao = await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [mov.material_id]);
        if (totalNaSecao) { saldoAntes = totalNaSecao.quantidade_atual; saldoDepois = saldoAntes; }
        // Etapa 248 (C525 + C534): a conta do estorno da nota (pre-checagem do lote + soltar a reserva da chegada) sob a trava,
        // colada no debito — a liberacao, o bloqueio e a correcao de validade do lote (que pegam esta trava) esperam o estorno inteiro.
        // Etapa 262 (RN-262.04): as duas guardas da entrada da devolucao de novo, sob a trava e antes de qualquer efeito (o catch desfaz
        // o claim). Fora dela, a exclusao da requisicao (que conta este claim provisorio como devolucao viva e a desconta) ou o estorno do
        // Desbloquear (que poe o bloqueio da quarentena de pe de novo) cabiam entre a guarda la de cima e o debito: fisico 3 em vez de 5;
        // bloqueado 2 sem as pecas.
        if (guardaDaDevolucao) {
          const msgSecao = await recusaDaDevolucaoDeRequisicaoExcluida(db, mov, devolucaoDaEntrada)
            || await recusaDaDevolucaoEmQuarentena(db, mov, devolucaoDaEntrada, material.unidade);
          if (msgSecao) throw Object.assign(new Error(msgSecao), { status: 400 });
        }
        await contaDaNotaSobTrava();
        if (tiposEntrada.includes(mov.tipo)) {
          // Reverter entrada = saída com guarda de disponível (a mercadoria pode já ter sido consumida).
          // Mesmo padrão atômico de registrarMovimentacao (Task 3): UPDATE...RETURNING sob o lock de
          // linha do SQLite fecha a janela de corrida entre a leitura acima e a escrita; saldoAntes é
          // derivado do valor pós-update (não da leitura pré-corrida) para manter o par saldo_anterior/
          // saldo_posterior do livro coerente mesmo sob concorrência.
          const permiteNegativo = material.permite_saldo_negativo || (await getConfig(db, 'permite_saldo_negativo_global')) === '1';
          // Etapa 97 (T1, B491/B494): o estorno de entrada e uma porta avulsa — compara com o livre de caixa (a regra da
          // flag e a da saida, B498 invertida). Desde a 118 o ramo inteiro roda na secao de fora (ate la so este claim).
          const deHoje = opcoesEstorno.compensacao === true;
          // Etapa 118 (Fase 5, revisor 1, I-1): a guarda das series desta entrada DE NOVO, sob a trava e antes de qualquer
          // efeito. A de cima roda fora da trava: um bloqueio de serie (ou outra porta) entre ela e esta secao fazia
          // `reverterEntrada` pular a serie em silencio — estorno 200, fisico 0 e a serie Bloqueada contada como presente (3/3).
          if (material.controle_serie) {
            const presentesAgora = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
              WHERE movimentacao_entrada_id = ? AND status = 'EM_ESTOQUE'`, [movimentoId]);
            if (presentesAgora.n < Math.round(mov.quantidade)) {
              throw Object.assign(new Error(
                'estorno de entrada recusado: ha series desta entrada ja movimentadas — estorne as saidas primeiro'),
              { status: 400 });
            }
          }
          // Etapa 264 (C547, RN-264.06/.08; B1622): a entrada de um lote com pecas bloqueadas NELE — sem ela, o lote nao pode ficar com
          // menos que o bloqueado do lote (o livro). Antes passava: L1 4 todo bloqueado, estorno -> L1 0 e o bloqueio apontando para o L1
          // (o total caia sobre o L2). Depois das guardas da devolucao (RN-262.01/.02 primeiro, com as mensagens delas) e da releitura das
          // series; antes do debito (o claim volta pelo catch). Sob a trava: o Bloquear com lote pega a mesma.
          if (mov.lote_id && !deHoje) {
            const recusaLote = await recusaDoEstornoDeEntradaDoLoteBloqueado(db, mov, material.unidade);
            if (recusaLote) throw Object.assign(new Error(recusaLote), { status: 400 });
          }
          const row = await dbGet(db, `UPDATE materiais_almoxarifado
            SET quantidade_atual = ${Q.qtdSql('quantidade_atual - ?')}, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND ${deHoje ? `(? = 1 OR ${disponivelSql()} >= ? ${Q.FOLGA_SQL})` : guardaSaidaPelaCaixaSql()}
            RETURNING quantidade_atual`,
            deHoje ? [mov.quantidade, mov.material_id, permiteNegativo ? 1 : 0, mov.quantidade]
              : [mov.quantidade, mov.material_id, permiteNegativo ? 1 : 0, mov.quantidade, mov.quantidade]);
          if (!row) {
            const sufixo = deHoje ? '' : await sufixoDaCaixa(db, mov.material_id, material.unidade);
            throw Object.assign(new Error(`${await mensagemEstornoSemDisponivel(db, mov)}${sufixo}`), { status: 400 });
          }
          saldoDepois = row.quantidade_atual;
          saldoAntes = saldoDepois + parseFloat(mov.quantidade);
          // A partir daqui quantidade_atual JÁ foi debitado — se qualquer coisa adiante falhar
          // (linha não comporta, ledger do estorno), o catch precisa devolver este delta (fix round
          // 1, Task 5: antes deste fix, só a "linha não comporta" abaixo compensava isto — a
          // falha do INSERT do ledger, mais adiante, não compensava nada).
          compensarQuantidadeMaterial = mov.quantidade;
          // reverter localização da entrada original — mov.lote_id (Etapa 6, Task 3) devolve para a
          // MESMA linha de lote que a entrada creditou, lida do próprio ledger (imutável), não
          // recalculada. Sem gate por localização desde o review round 3: `syncMaterialTotals` soma
          // TODAS as linhas do material, então uma linha sem localização nem lote também precisa
          // acompanhar o estorno, senão fica "fantasma" com o valor de antes e um
          // AJUSTE-com-localização posterior ressuscita quantidade já removida.
          // Mas o estorno NUNCA cria a linha DESTA chave (review round 4): se a movimentação original é
          // legada e nunca escreveu linha, criar uma agora com −quantidade inventa uma linha negativa
          // que inverte a primeira contagem daquele material — ver `ajustarSaldoExistente`.
          // Quando a chave não casa, quem decide é `reconciliarEstornoSemLinha` (round 5): material sem
          // nenhuma linha segue no-op; material que já tem linha reconcilia o residual, senão
          // `quantidade_atual` desgarra da soma e a contagem seguinte apaga este estorno. O miss também
          // acontece sem nada de legado — a chave usa a localização padrão de HOJE, e o forward usou a
          // da época.
          //
          // O PISO da linha (review final da Etapa 6): a guarda acima protege o disponível do
          // MATERIAL, e a subtração acerta a linha do LOTE — exatamente a assimetria do −8 original,
          // só que na direção inversa. Sem `minimo`, estornar a entrada de um lote cujo saldo já saiu
          // deixava a linha daquele lote NEGATIVA em silêncio (medido: −10), com o total do material
          // coerente e a listagem FEFO passando a exibir saldo negativo num material que não permite
          // saldo negativo. Só vale quando há lote E o material não permite negativo — a mesma
          // condição do ramo forward, e a que preserva `loteGuardasSaida.api.test.js`
          // (`material que permite negativo continua podendo negativar a linha no estorno`).
          // NAO e restricoesEndereco.api.test.js:213 — aquele teste (achado do review final) e sobre
          // DELETE de localizacao com SUM(quantidade) das linhas dando zero (net-zero), sem lote nem
          // permite_saldo_negativo envolvidos.
          const loc = mov.localizacao_destino_id || material.localizacao_padrao_id;
          // Etapa 51 (Fase 5, IMPORTANT): desde que a saída sem lote drena os endereços, a linha desta
          // entrada pode já ter sido consumida por uma saída de OUTRO lugar do raciocínio — entradas de
          // 100 em A e em B, saída de 100 que drenou A, estorno da entrada de A ⇒ A:−100 e B:100 com o
          // físico em 0 (o endereço fantasma que a etapa existe para eliminar). Sem lote e sem negativo,
          // quando a linha da entrada não comporta a reversão, o estorno debita como uma SAÍDA: a linha
          // da entrada primeiro, depois as outras com saldo (`claimSaldoSemLote`).
          if (!mov.lote_id && !permiteNegativo) {
            const linhaEntrada = await dbGet(db, `SELECT quantidade FROM estoque_saldo_almoxarifado
              WHERE material_id = ? AND localizacao_id IS ? AND lote_id IS NULL`, [mov.material_id, loc || null]);
            if (linhaEntrada && Number(linhaEntrada.quantidade) < Number(mov.quantidade) - EPS) {
              // Etapa 118 (Fase 5, I-3): o rastreador como acumulador.
              compensarLinhasClaim = [];
              await claimSaldoSemLote(db, mov.material_id, loc, Number(mov.quantidade), { aplicados: compensarLinhasClaim });
            }
          }
          const pisoLinha = (mov.lote_id && !permiteNegativo) ? mov.quantidade : null;
          const r = compensarLinhasClaim
            ? { aplicado: true, existe: true, viaClaim: true }
            : await ajustarSaldoExistente(db, mov.material_id, loc, mov.lote_id, -mov.quantidade, { minimo: pisoLinha });
          if (!r.aplicado && r.existe) {
            // A linha existe e não comporta a reversão. `quantidade_atual` já foi debitado logo acima
            // e não há transação aqui — o `catch` deste método devolve o físico agora (fix round 1,
            // Task 5: `compensarQuantidadeMaterial`, setado acima, cobre exatamente este caso; a
            // compensação manual que existia aqui foi removida para não devolver em dobro).
            throw Object.assign(new Error(mensagemLoteNaoComportaEstorno(mov, r.quantidade)), { status: 400 });
          }
          if (r.aplicado && r.viaClaim) {
            // a compensacao das N linhas fica em `compensarLinhasClaim`, devolvida no catch.
          } else if (r.aplicado) {
            // Fix round 1 (Task 5): se o ledger falhar depois, a compensação é o delta oposto na
            // MESMA chave (loc, lote) — espelha exatamente o que este `ajustarSaldoExistente` acabou
            // de aplicar (−mov.quantidade), sem piso (a compensação está devolvendo, não retirando).
            compensarLinha = { loc, loteId: mov.lote_id, delta: mov.quantidade };
          } else {
            const sincronizou = await reconciliarEstornoSemLinha(db, mov.material_id, mov.lote_id);
            // Fix round 1 (Task 5): reconciliarEstornoSemLinha só mexeu em algo (via
            // syncSaldoLocalizacaoPadrao) quando o material já tinha alguma linha — `sincronizou`
            // distingue isso do no-op de material legado sem linha nenhuma, que não precisa de
            // compensação. A compensação em si só pode rodar DEPOIS que quantidade_atual tiver
            // voltado ao valor original (ver ordem no catch), porque syncSaldoLocalizacaoPadrao lê
            // quantidade_atual para calcular o residual.
            if (sincronizou) compensarSyncLocalizacaoPadrao = { loteId: mov.lote_id };
          }
          // Serie (Etapa 6b, Task 5): so depois que o saldo reverteu de verdade — a guarda lá em
          // cima (antes do claim) já garantiu que todas as séries desta entrada seguem EM_ESTOQUE,
          // então aqui é só marcar ESTORNADA. Condicionado a controle_serie para não gastar o
          // SELECT + laço à toa em material sem série (reverterEntrada é no-op de qualquer forma,
          // sem linha vinculada a este movimentacao_entrada_id). Fix round 1 (Task 5): guarda o
          // retorno (afetadas[], não mais a contagem) para o catch poder compensar via
          // `desfazerReverterEntrada` se o ledger falhar depois.
          // Etapa 117 (Fase 2, R1): a entrada da devolucao que citou uma saida devolve as series a "Entregue" NAQUELA saida — o
          // estorno diz que o material nao voltou. Como "Estornada" (sem vinculo), a devolucao morta (C236) deixava a saida sem
          // series para devolver de novo (a tela: "Nenhuma serie em aberto"), a exclusao da requisicao entrava sem serie (o
          // invariante quebrado para sempre) e o estorno da saida recusava dizendo que as series reentraram.
          if (material.controle_serie) {
            // Etapa 118 (C245): o rastreador vai como acumulador — a serie que ja mudou entra no desfazer mesmo se a seguinte falhar.
            await seriesService.reverterEntrada(db, user, mov.id,
              { saidaId: devolucaoDaEntrada ? devolucaoDaEntrada.movimentacao_saida_id : null, afetadas: seriesEntradaRevertidas });
          }
          // Decisão (Etapa 1): estorno NÃO reverte custo_medio/custo_unitario — reversão exata é
          // mal-definida após movimentos intermediários; corrigir via nova entrada com custo. Ver
          // specs/modulo-almoxarifado/03-motor-estoque/README.md.
        } else if (tiposSaida.includes(mov.tipo)) {
          // Etapa 116 (C232, RN-08; Fase 2, R4): o ramo de saida INTEIRO roda sob a trava do material, com o controle de serie
          // relido no comeco. Ate a 116 so a reversao das series estava sob a trava (115, Fase 5) e o credito vinha antes, fora
          // dela: a recusa do desligar que caisse no meio desfazia um credito ja aplicado, e nessa janela uma Saida sem serie
          // podia consumir o saldo creditado (a compensacao do catch subtrai sem guarda -> fisico negativo). Sob a trava, o
          // desligar cai antes (recusa aqui, nada creditado — o catch so desfaz o claim) ou depois (as series ja voltaram e o
          // desligar as ve). Dentro da secao so escrita de saldo e de serie: nenhuma porta que pegue a trava de novo (ela nao e
          // reentrante); recalculo/aviso continuam depois, fora.
          //
          // Etapa 117 (C235, RN-06; B762): o registro no livro e o desfazer TAMBEM dentro da secao. Ate a 117 o INSERT do livro
          // e o catch (que subtrai o credito sem guarda) rodavam depois de soltar: com o livro falhando, uma Saida do mesmo
          // material cabia entre o credito e o desfazer e levava o que o estorno tinha creditado — fisico -2 (medido: entrada 5,
          // saida 2, estorno com o livro falhando e uma saida de 5 no meio). Aqui dentro a Saida espera, e o desfazer acha o
          // credito onde o deixou. O catch de fora so desfaz o claim e recria as reservas (o desfazer ja zerou os rastreadores).
          // Etapa 118: a secao e o desfazer de dentro dela sao os de fora (iguais aos que este ramo tinha desde a 117).
          const agora = await dbGet(db, 'SELECT controle_serie FROM materiais_almoxarifado WHERE id = ?', [mov.material_id]);
          const serieLigada = !!agora && Number(agora.controle_serie) === 1;
          // Etapa 118 (Fase 5, revisor 1, I-2): a guarda das series que reentraram DE NOVO, sob a trava e antes do credito. A
          // de cima roda fora: uma Entrada com o numero de uma serie desta saida entre ela e esta secao fazia o estorno
          // creditar sem a serie voltar (estorno 200, fisico 3 com 2 series presentes, 3/3).
          if (serieLigada) {
            const entreguesAgora = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
              WHERE movimentacao_saida_id = ? AND status IN ('ENTREGUE', 'SUCATEADA')`, [movimentoId]);
            if (entreguesAgora.n < Math.round(mov.quantidade)) throw Object.assign(new Error(MSG_SERIES_REENTRARAM), { status: 400 });
          }
          if (!serieLigada && opcoesEstorno.compensacao !== true) {
            const recusa = await recusaDoEstornoDeSaidaSemSerie(db, mov, material.codigo);
            if (recusa) throw Object.assign(new Error(recusa), { status: 400 });
          }
          // Etapa 113 (Fase 5, RN-09): `AND ativo = 1` — o material inativado entre a leitura acima e este credito nao recebe
          // o saldo de volta (o "Inativar" confere o saldo sob a trava do material — desde a 116 este credito roda sob ela
          // tambem). Sem linha -> a recusa de material inativo, e o catch desfaz o claim. A compensacao interna credita como
          // sempre.
          const credito = await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_atual = ${Q.qtdSql('quantidade_atual + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?${opcoesEstorno.compensacao === true ? '' : ' AND ativo = 1'}`,
            [mov.quantidade, mov.material_id]);
          if (credito.changes === 0) throw Object.assign(new Error('Material inativo não pode ser movimentado'), { status: 400 });
          saldoDepois = saldoAntes + parseFloat(mov.quantidade);
          // Fix round 1 (Task 5): a partir daqui quantidade_atual JÁ foi creditado — se algo adiante
          // falhar (ledger do estorno), o catch precisa devolver este delta (subtrair de volta).
          compensarQuantidadeMaterial = -mov.quantidade;
          // mov.lote_id (Etapa 6, Task 3): devolve para a linha do lote que a saída original debitou.
          // Sem gate por localização (round 3), sem CRIAR a linha desta chave (round 4) e com
          // reconciliação do residual quando o material já tem linha (round 5) — mesmos motivos do ramo
          // de ENTRADA acima; aqui a linha inventada seria +quantidade, que soma ao próximo inventário
          // uma quantidade que nunca teve endereço.
          //
          // SEM piso aqui, e isso é decisão, não esquecimento (review final da Etapa 6): o delta é
          // POSITIVO, então nenhum valor de `quantidade` da linha pode torná-lo inválido — devolver
          // saldo não cria negativo. Um "teto" simétrico ao piso do ramo de ENTRADA precisaria de um
          // limite superior por linha, que não existe: o almoxarifado não tem capacidade máxima
          // modelada, e inventar uma aqui recusaria estornos legítimos. O que existe de assimetria
          // real é de DISTRIBUIÇÃO: quando a saída original drenou linhas de mais de uma localização
          // (`claimSaldoDoLote`), o estorno devolve tudo na linha desta chave. O total volta exato; o
          // endereçamento pode consolidar. Pendência declarada na spec 10.
          // Etapa 257 (C544, RN-257.02..05): o paragrafo acima vale so para a saida SEM registro (antiga, ou o registro falhou). Com o
          // registro da ida (`ajuste_linhas_drenadas_almoxarifado`, as linhas que o claim baixou), devolve a cada linha, pelo id, o que
          // saiu dela — sem limite nem guarda (delta positivo; a soma e a quantidade da saida). A linha que nao existe mais ou nao e
          // deste lote e pulada e a parte dela segue o caminho de antes (`resto`). Cada devolucao entra no rastreador do desfazer
          // (`compensarLinhasClaim`, que SOMA a quantidade — aqui negativa) logo depois de aplicada; o desfazer o roda antes do total.
          // Prateleira bloqueada recebe de volta (B1604; o estorno nao confere endereco, Etapa 2).
          let resto = Q.qtd(mov.quantidade);
          const baixadas = await dbAll(db, `SELECT saldo_id AS id, SUM(quantidade) AS quantidade, MIN(id) AS ordem
            FROM ajuste_linhas_drenadas_almoxarifado WHERE movimentacao_id = ? GROUP BY saldo_id ORDER BY ordem`, [mov.id]);
          if (baixadas.length) {
            compensarLinhasClaim = [];
            for (const b of baixadas) {
              const q = Q.qtd(Math.min(Number(b.quantidade) || 0, resto));
              if (!(q > EPS)) continue;
              const u = await dbGet(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade + ?')},
                updated_at = CURRENT_TIMESTAMP WHERE id = ? AND material_id = ? AND lote_id IS ? RETURNING id`,
              [q, b.id, mov.material_id, mov.lote_id || null]);
              if (!u) continue;
              compensarLinhasClaim.push({ id: b.id, quantidade: -q });
              resto = Q.qtd(resto - q);
            }
          }
          const loc = mov.localizacao_origem_id || material.localizacao_padrao_id;
          if (resto > EPS) {
            const r = await ajustarSaldoExistente(db, mov.material_id, loc, mov.lote_id, resto);
            if (r.aplicado) {
              // Fix round 1 (Task 5): compensação é o delta oposto na mesma chave (−resto),
              // espelhando o +resto que este `ajustarSaldoExistente` acabou de aplicar.
              compensarLinha = { loc, loteId: mov.lote_id, delta: -resto };
            } else {
              const sincronizou = await reconciliarEstornoSemLinha(db, mov.material_id, mov.lote_id);
              if (sincronizou) compensarSyncLocalizacaoPadrao = { loteId: mov.lote_id };
            }
          }
          // Serie (Etapa 6b, Task 5): devolve a EM_ESTOQUE as series ENTREGUE/SUCATEADA desta saida,
          // logo apos o saldo ja ter voltado. Sem guarda de disponibilidade aqui (diferente do ramo
          // de ENTRADA acima) — devolver serie ao estoque nunca pode ficar "negativo". Fix round 1
          // (Task 5): guarda o retorno (afetadas[]) para o catch poder compensar via
          // `desfazerReverterSaida` se o ledger falhar depois.
          //
          // Etapa 115 (Fase 5, revisor 2): o controle de serie e o relido sob a trava (acima), nao o do `material` lido fora
          // dela — lendo o velho, este estorno devolvia as series a EM_ESTOQUE depois do desligar do Almoxarife e deixava-as
          // orfas (26/30 rodadas).
          // Etapa 118 (C245): o rastreador como acumulador.
          if (serieLigada) await seriesService.reverterSaida(db, user, mov.id, { afetadas: seriesSaidaRevertidas });
        } else if (mov.tipo === 'AJUSTE') {
          // Etapa 97 (T1; Fase 2, B-2): o estorno do AJUSTE que REDUZ o total (o de ida subiu) e uma porta avulsa — levava a
          // caixa (e, sem caixa, o reservado: r1b). A guarda e a do ajuste (`motivoRecusaAjustePorRetencao` com a caixa,
          // literal M8), sob a trava do material em volta da guarda e da escrita. Estorno que AUMENTA o total: sem guarda.
          const guardaEstornoAjuste = async (totalDepois, totalAntes) => {
            if (opcoesEstorno.compensacao === true || !(Q.qtd(totalDepois) < Q.qtd(totalAntes) - Q.QTD_FOLGA)) return;
            // Total que ficaria NEGATIVO: quem responde e a guarda de sempre logo abaixo ("o saldo ja foi consumido", Etapa
            // 51) — sem caixa e sem retencao a recusa continua byte a byte a de antes (saidaPorLocalizacao (17)).
            // Etapa 258 (Fase 2, achado 1): so quando o material NAO permite negativo — com negativo permitido (no cadastro ou na
            // configuracao global) ninguem respondia, e o estorno pulava a retencao e a caixa (Ajuste para 10, Bloqueio 5, Saida 4,
            // estorno -> total -2 com 5 bloqueados; o Ajuste de ida para o mesmo numero e recusado). Agora a retencao responde.
            const matG = await getMaterial(db, mov.material_id);
            if (Q.qtd(totalDepois) < -Q.QTD_FOLGA && !(matG.permite_saldo_negativo
              || (await getConfig(db, 'permite_saldo_negativo_global')) === '1')) return;
            const caixaG = (await caixaSql.lerCaixa(db, mov.material_id)).caixa;
            // Negativo permitido e nada retido: o total negativo e o que o material aceita — nada a recusar (a conta da retencao,
            // com retido 0, recusaria qualquer total negativo).
            if (Q.qtd(totalDepois) < -Q.QTD_FOLGA && !(partesDaRetencao(matG, caixaG).retido > Q.QTD_FOLGA)) return;
            const recusa = motivoRecusaAjustePorRetencao(matG, Q.qtd(totalDepois), caixaG);
            if (recusa) throw Object.assign(new Error(`Não é possível estornar: ${recusa}`), { status: 400 });
          };
          // Etapa 261 (RN-261.01; B1614): a recusa da contagem mais recente (RN-258.07) virou uma funcao — os dois ramos a usam, cada um com
          // a sua condicao de "esta contagem conta a parte que este estorno mexe" (`condicaoDaLinha`, SQL sobre o movimento posterior). O
          // AJUSTE_INVENTARIO (sempre do total) e o AJUSTE sem localizacao contam sempre; a condicao acrescenta os ajustes com localizacao
          // que contam. Lido sob a trava do material: nenhum ajuste dele grava no meio. Antes de qualquer efeito (o claim volta pelo catch).
          const recusarSeContagemDepois = async (condicaoDaLinha, paramsDaLinha) => {
            if (opcoesEstorno.compensacao === true) return;
            // Etapa 261 (Fase 5, achado 1): "vivo" e "o estorno dele nao CONCLUIU" (a regua de `devolucaoViva.js`), nao `cancelado = 0`:
            // o claim do estorno roda fora da trava do material, e o `cancelado = 1` provisorio de um estorno do ajuste mais recente que
            // ainda vai falhar o escondia — os dois estornos juntos (A 5, Ajuste de A para 8, Ajuste de A para 10, Saida 6) deixavam o mais
            // antigo estornado com o mais recente vivo, total 1 (o certo, 2): 17/30 rodadas, nos dois ramos. Agora, enquanto o estorno do
            // mais recente esta em andamento, este e recusado e a pessoa tenta de novo.
            const contagemDepois = await dbGet(db, `SELECT mc.id, mc.tipo FROM movimentacoes_almoxarifado mc WHERE mc.material_id = ? AND mc.id > ?
              AND NOT ${estornoConcluidoSql('mc')} AND (tipo = 'AJUSTE_INVENTARIO' OR (tipo = 'AJUSTE' AND (localizacao_destino_id IS NULL
                OR ${condicaoDaLinha})))
              ORDER BY mc.id DESC LIMIT 1`, [mov.material_id, mov.id, ...paramsDaLinha]);
            if (contagemDepois && contagemDepois.tipo === 'AJUSTE_INVENTARIO') {
              throw Object.assign(new Error(`Não é possível estornar: há uma conferência de inventário deste material feita depois deste `
                + `ajuste (movimentação #${contagemDepois.id}) — a contagem mais recente vale. Faça um novo ajuste.`), { status: 400 });
            }
            if (contagemDepois) {
              throw Object.assign(new Error(`Não é possível estornar: há um ajuste deste material feito depois deste `
                + `(movimentação #${contagemDepois.id}) — a contagem mais recente vale. Estorne primeiro o ajuste mais recente ou faça um `
                + 'novo ajuste.'), { status: 400 });
            }
          };
          if (mov.localizacao_destino_id) {
            // Etapa 261 (D (258) 5, RN-261.01/02; B1614): o Ajuste de PRATELEIRA tambem respeita a contagem feita depois — A 5, Ajuste de A
            // para 3, Ajuste do total para 7, estorno do primeiro -> 9 (a contagem diz 7); com Ajuste de A para 6 no lugar, 8 (a de A diz 6).
            // Conta o do total, o inventario e o Ajuste da MESMA linha (prateleira e lote): o de outra prateleira ou de outro lote contou
            // so a linha dele, e o estorno pela diferenca continua certo ali.
            await recusarSeContagemDepois('(localizacao_destino_id = ? AND lote_id IS ?)',
              [mov.localizacao_destino_id, mov.lote_id || null]);
            // AJUSTE escopado a uma localização (Task 6): um SET absoluto do total, como no ramo
            // global abaixo, ignoraria as OUTRAS localizações do material — a soma das linhas de
            // estoque_saldo_almoxarifado deixaria de bater com quantidade_atual (achado do review
            // pós-Task 6). O delta que o ajuste aplicou à localização é o mesmo que aplicou ao total
            // (saldo_posterior - saldo_anterior do livro, ambos totais do material), então revertemos
            // SÓ a localização por esse delta e recalculamos o total a partir da soma real
            // (`syncMaterialTotals` — restaurada no review round 3, decisão de negócio do cliente:
            // ver o comentário no ramo forward de registrarMovimentacao).
            // Etapa 96 (Fase 2, K1): o delta e uma DIFERENCA calculada em JS (1 - 0,7 = 0.30000000000000004) — sem arredondar
            // e sem folga, a linha 0,3 limpa recusava o estorno.
            const delta = Q.qtd(mov.saldo_posterior - mov.saldo_anterior);
            if (delta > Q.QTD_FOLGA) {
              const soma = await dbGet(db, 'SELECT COALESCE(SUM(quantidade),0) t FROM estoque_saldo_almoxarifado WHERE material_id = ?',
                [mov.material_id]);
              await guardaEstornoAjuste(Number(soma.t) - delta, Number(soma.t));
            }
            const saldoLoc = await getOrCreateSaldo(db, mov.material_id, mov.localizacao_destino_id, mov.lote_id);
            if (!Q.cabe(delta, saldoLoc.quantidade)) {
              throw Object.assign(new Error('Não é possível estornar: a localização não comporta a reversão (saldo já consumido)'), { status: 400 });
            }
            await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              [delta, saldoLoc.id]);
            // Etapa 118 (C238, RN-04): a linha volta pelo desfazer (a mesma chave de `getOrCreateSaldo`) — tambem na recusa abaixo,
            // que devolvia a linha a mao.
            compensarLinha = { loc: mov.localizacao_destino_id, loteId: mov.lote_id, delta };
            // Etapa 51 (RN-04; Fase 5, MINOR): o estorno do AJUSTE com localização recalcula o total
            // pela soma. No AJUSTE de IDA a absorção das linhas sem lote negativas se justifica — é uma
            // contagem, é verdade física. No ESTORNO não há contagem: absorver faria o livro registrar
            // uma quantidade que não se moveu (estorno de 50 com 45 sumindo na absorção). Então, se o
            // total ficaria negativo num material que não permite, RECUSA e devolve a linha.
            const matEstorno = await getMaterial(db, mov.material_id);
            const permiteNegEstorno = matEstorno.permite_saldo_negativo
              || (await getConfig(db, 'permite_saldo_negativo_global')) === '1';
            if (!permiteNegEstorno) {
              const tot = await dbGet(db, 'SELECT COALESCE(SUM(quantidade),0) as t FROM estoque_saldo_almoxarifado WHERE material_id = ?',
                [mov.material_id]);
              if (Number(tot.t) < -EPS) {
                throw Object.assign(new Error('Não é possível estornar: o saldo já foi consumido (o estorno deixaria o material negativo)'),
                  { status: 400 });
              }
            }
            // Etapa 118 (Fase 2, achado 2): o total volta por DELTA (o lido antes do sync menos o de depois), nao re-sincronizando
            // pela soma — num material cujo total ja nao batia com as linhas, re-sincronizar mudaria o fisico no desfazer.
            const antesDoSync = await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [mov.material_id]);
            await syncMaterialTotals(db, mov.material_id);
            const atual = await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [mov.material_id]);
            compensarQuantidadeMaterial = Q.qtd(Number(antesDoSync.quantidade_atual) - Number(atual.quantidade_atual)) || null;
            saldoDepois = atual.quantidade_atual;
          } else {
            // AJUSTE sem localização. Etapa 258 (C550, RN-258.01..04; B1605): o estorno desfaz a DIFERENCA que o ajuste aplicou
            // (saldo_posterior - saldo_anterior, os dois totais do material), como o ramo com localizacao acima — ate a 257 era um SET
            // absoluto em saldo_anterior, que apagava do total todo movimento do material feito DEPOIS do ajuste (padrao A 3, B 5, Saida
            // 6, Ajuste para 1, estorno da Saida, estorno do Ajuste -> total 2 e A -2, o certo 8). Sem movimento depois, o numero e o
            // mesmo de antes. Livro legado sem saldo_posterior: o SET de antes.
            const atualSemLoc = await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [mov.material_id]);
            const totalAgora = Q.qtd(Number(atualSemLoc && atualSemLoc.quantidade_atual) || 0);
            const deltaDoAjuste = mov.saldo_posterior === null || mov.saldo_posterior === undefined ? null
              : Q.qtd(Number(mov.saldo_posterior) - Number(mov.saldo_anterior));
            const novoTotal = deltaDoAjuste === null ? Q.qtd(mov.saldo_anterior) : Q.qtd(totalAgora - deltaDoAjuste);
            // Etapa 258 (Fase 2, achado 3; RN-258.07, B1606): um ajuste do total (ou de inventario) VIVO feito DEPOIS deste e uma contagem
            // mais recente — ela ja diz quanto ha. Desfazer a diferenca deste por cima dela inventa (ou some com) pecas: 5, Ajuste para 3,
            // Ajuste para 7, estorno do primeiro -> 9 (o SET de antes dava 5; a contagem diz 7). Recusa, antes de qualquer efeito; estornado
            // primeiro o mais recente, este passa. Lido sob a trava do material: nenhum ajuste dele grava no meio.
            // Etapa 258 (Fase 5, achado 1): tambem o Ajuste COM localizacao feito depois numa posicao onde a diferenca deste cai — a
            // padrao (o residuo) ou uma posicao que este drenou (o registro da 256): A 5, Ajuste para 3, Ajuste de A para 10, estorno do
            // primeiro -> 12 (a contagem de A diz 10). O de outra posicao nao trava (ele conta so a dele). E o inventario nao se estorna
            // (Etapa 10): a mensagem dele manda so fazer um novo ajuste (achado 4).
            if (opcoesEstorno.compensacao !== true) {
              const matC = await getMaterial(db, mov.material_id);
              await recusarSeContagemDepois(`localizacao_destino_id IS ? OR localizacao_destino_id IN (SELECT cs.localizacao_id
                    FROM ajuste_linhas_drenadas_almoxarifado cd JOIN estoque_saldo_almoxarifado cs ON cs.id = cd.saldo_id
                    WHERE cd.movimentacao_id = ? AND cs.localizacao_id IS NOT NULL)`, [matC.localizacao_padrao_id || null, mov.id]);
            }
            // RN-258.02: pela diferenca o total pode ficar negativo (ajuste para cima e o material saiu depois) — a mesma recusa do ramo
            // com localizacao, antes de qualquer efeito (o claim volta pelo catch). Material ou configuracao que permite negativo: passa.
            if (novoTotal < -EPS && opcoesEstorno.compensacao !== true) {
              const matN = await getMaterial(db, mov.material_id);
              if (!(matN.permite_saldo_negativo || (await getConfig(db, 'permite_saldo_negativo_global')) === '1')) {
                throw Object.assign(new Error('Não é possível estornar: o saldo já foi consumido (o estorno deixaria o material negativo)'),
                  { status: 400 });
              }
            }
            await guardaEstornoAjuste(novoTotal, totalAgora);
            // Etapa 253 (C475, RN-253.14): o estorno do ajuste com lote poe a diferenca na linha do lote — a mesma guarda do ajuste de
            // ida (negativo; abaixo do preso quando desce), antes de qualquer efeito; a recusa devolve o claim pelo catch de fora.
            if (mov.lote_id && opcoesEstorno.compensacao !== true) {
              const matL = await getMaterial(db, mov.material_id);
              const permiteNegL = matL.permite_saldo_negativo || (await getConfig(db, 'permite_saldo_negativo_global')) === '1';
              if (!permiteNegL) {
                const projL = await projecaoDoLoteNoAjuste(db, mov.material_id, mov.lote_id, novoTotal);
                const recusaL = recusaDoLoteNoAjuste(projL, { novoTotal, unidade: matL.unidade,
                  codigo: mov.lote || `#${mov.lote_id}`, estorno: true });
                if (recusaL) throw Object.assign(new Error(recusaL), { status: 400 });
              }
            }
            await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [novoTotal, mov.material_id]);
            // Etapa 118 (C238, RN-03): o desfazer volta o total por delta (o lido antes do SET) e re-sincroniza a linha padrao depois
            // (a ordem do desfazer: total, depois linha). Restaura as linhas exatas quando elas batiam com o total; material sem
            // linha nenhuma sai do desfazer com a linha padrao criada pelo sync, igual ao total (declarado, Fase 2 achado 3).
            compensarQuantidadeMaterial = Q.qtd(totalAgora - novoTotal) || null;
            compensarSyncLocalizacaoPadrao = { loteId: mov.lote_id };
            saldoDepois = novoTotal;
            // Etapa 253 (RN-253.14; Fase 2, achado 2): com lote, o estorno drena as linhas do lote nos outros enderecos (sem isto, um
            // ajuste para cima seguido de uma transferencia do lote deixava a linha padrao do lote negativa). As drenadas entram no
            // rastreador que o desfazer devolve ANTES do total e do sync (`compensarLinhasClaim`). Sem lote nao drenava ate a 257 — com o SET
            // absoluto o residuo nunca descia abaixo do de antes do ajuste. Etapa 258 (RN-258.04): pela diferenca ele desce (ajuste para cima
            // e saida da padrao depois: A 2, B 5, Ajuste para 10, Saida 5 de A, estorno -> A -3), entao sem lote tambem drena, como o ajuste
            // de ida (Etapa 51; o nao separado primeiro, Etapa 254), com as drenadas no mesmo rastreador.
            // Etapa 256 (C549, RN-256.02..05): antes do residuo, devolve as linhas que o ajuste drenou (gravadas na ida), limitado ao que
            // iria a mais para a padrao — dentro do sync, sob a mesma secao. As devolvidas entram no MESMO rastreador (negativas: o
            // desfazer soma), que o desfazer aplica antes de voltar o total e re-sincronizar. Ajuste antigo (sem registro): lista vazia,
            // o de antes. Lida aqui, sob a trava: nada escreve o registro de um ajuste ja gravado.
            const devolver = await dbAll(db, `SELECT saldo_id AS id, SUM(quantidade) AS quantidade, MIN(id) AS ordem
              FROM ajuste_linhas_drenadas_almoxarifado WHERE movimentacao_id = ? GROUP BY saldo_id ORDER BY ordem`, [mov.id]);
            compensarLinhasClaim = [];
            await syncSaldoLocalizacaoPadrao(db, mov.material_id, mov.lote_id,
              { drenar: true, drenadas: compensarLinhasClaim, devolver, devolvidas: compensarLinhasClaim });
          }
        } else if (mov.tipo === 'AJUSTE_INVENTARIO') {
          // RN-10/D11 (Etapa 10): AJUSTE_INVENTARIO representa uma contagem fisica HOMOLOGADA — nao
          // e um delta que faz sentido reverter para saldo_anterior (AJUSTE comum ja faz isso no ramo
          // acima; este e NOVO de proposito, nao reusa aquele ramo). Recusa explicita, mesmo
          // precedente de REMESSA_TERCEIRO (linha ~1360): o caminho de correcao e uma contagem nova.
          throw Object.assign(new Error(
            'Ajuste de inventário não pode ser estornado por aqui — o caminho de correção é uma '
            + 'nova conferência de inventário.'), { status: 400 });
        } else if (mov.tipo === 'TRANSFERENCIA') {
          // mov.lote_id (Etapa 6, Task 3): estorna a MESMA linha de lote que a transferência moveu.
          const origem = await getOrCreateSaldo(db, mov.material_id, mov.localizacao_origem_id, mov.lote_id);
          const destino = await getOrCreateSaldo(db, mov.material_id, mov.localizacao_destino_id, mov.lote_id);
          if (!Q.cabe(mov.quantidade, destino.quantidade)) {
            throw Object.assign(new Error('Não é possível estornar: o destino não tem mais o saldo transferido'), { status: 400 });
          }
          // Etapa 265 (C76, RN-265.05; B1625): as series que esta transferencia mudou de prateleira tem de estar presentes no destino —
          // senao a peca ja saiu ou foi para outro lugar e devolver o saldo deixaria a origem com peca que nao esta la. Lido sob a trava
          // (o bloquear/desbloquear serie e a saida pegam a mesma), antes de qualquer efeito. Sem registro (transferencia antiga, ou o
          // registro que falhou): como antes, so o saldo volta.
          const seriesDaTransf = await dbAll(db, `SELECT ts.serie_id, ts.localizacao_anterior_id, ts.localizacao_nova_id, s.numero, s.status,
              s.localizacao_id, lc.codigo AS nova_codigo
            FROM transferencia_series_almoxarifado ts LEFT JOIN series_almoxarifado s ON s.id = ts.serie_id
            LEFT JOIN localizacoes_almoxarifado lc ON lc.id = ts.localizacao_nova_id
            WHERE ts.movimentacao_id = ? ORDER BY ts.id`, [mov.id]);
          for (const x of seriesDaTransf) {
            if (!x.numero || !['EM_ESTOQUE', 'BLOQUEADA'].includes(x.status) || Number(x.localizacao_id) !== Number(x.localizacao_nova_id)
                || x.localizacao_id == null) {
              throw Object.assign(new Error(`Não é possível estornar: a série ${x.numero || `#${x.serie_id}`} não está mais na prateleira `
                + `${x.nova_codigo || `#${x.localizacao_nova_id}`} (saiu ou mudou de lugar depois da transferência)`), { status: 400 });
            }
          }
          await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade - ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [mov.quantidade, destino.id]);
          // Etapa 118 (C238, RN-05): cada linha entra no desfazer logo depois de mudar.
          compensarLinhasPorId = [{ id: destino.id, quantidade: mov.quantidade }];
          await dbRun(db, `UPDATE estoque_saldo_almoxarifado SET quantidade = ${Q.qtdSql('quantidade + ?')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [mov.quantidade, origem.id]);
          compensarLinhasPorId.push({ id: origem.id, quantidade: -mov.quantidade });
          // Etapa 265 (RN-265.05): cada serie volta a ORIGEM da transferencia, junto com o saldo (guarda no WHERE com o conferido acima).
          // Fase 2 (achado B): nao a `localizacao_anterior_id` — a transferencia aceita a serie sem prateleira ou com registro velho (B1624)
          // e afirma que ela estava na origem; devolve-la ao registro velho repunha a divergencia com o saldo de volta na origem. A coluna
          // fica como historico.
          compensarSeriesTransferencia = [];
          for (const x of seriesDaTransf) {
            // eslint-disable-next-line no-await-in-loop
            const voltou = await dbGet(db, `UPDATE series_almoxarifado SET localizacao_id = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ? AND localizacao_id = ? AND status IN ${SERIE_PRESENTE_SQL} RETURNING id`,
            [mov.localizacao_origem_id, x.serie_id, x.localizacao_nova_id]);
            if (!voltou) {
              throw Object.assign(new Error(`A série ${x.numero} mudou durante o estorno — recarregue e tente de novo`), { status: 409 });
            }
            compensarSeriesTransferencia.push(x);
          }
        } else if (mov.tipo === 'BLOQUEIO') {
          // Guarda condicional em vez de MAX(0,...) — mesma correção do ramo DESBLOQUEIO de
          // registrarMovimentacao (achado do review final). Com a saturação, estornar um BLOQUEIO
          // que o DESBLOQUEIO já tinha desfeito "passava" (0 - 10 saturava em 0) e o estorno
          // seguinte do DESBLOQUEIO somava 10 de volta: quantidade_bloqueada = 10 sem NENHUM
          // bloqueio vivo por trás, a dois cliques na tela do livro. Recusando aqui, o BLOQUEIO
          // continua vivo — e o catch abaixo desfaz o claim, então ele não fica preso como cancelado.
          // Etapa 209 (T3, M3; Fase 2 item 4): BLOQUEIO com lote — o lote tem de ter o que este bloqueio pos. Lido ANTES do
          // claim do material, dentro da secao (a mesma trava do material). O claim `cancelado = 1` do livro ja rodou (Achado 3,
          // conferido na T3 com log descartavel: cancelado = 1 aqui), entao a soma ja exclui este BLOQUEIO: a guarda e
          // `noLote >= -folga`. Ordem: total insuficiente -> a literal de hoje (abaixo); total cobre e o lote nao -> M3.
          // Sem ela, L1 2 + sem lote 2, desbloqueio de L1 2 e o estorno deste BLOQUEIO passava no total e deixava L1 em -2.
          if (mov.lote_id) {
            const atual = await dbGet(db, `SELECT COALESCE(quantidade_bloqueada,0) AS total,
                ${bloqueioPorLote.bloqueadoDoLoteSql('?', '?')} AS no_lote
              FROM materiais_almoxarifado WHERE id = ?`, [mov.material_id, mov.lote_id, mov.material_id]);
            if (atual && Q.cabe(mov.quantidade, Number(atual.total)) && Number(atual.no_lote) < -Q.QTD_FOLGA) {
              const lt = await dbGet(db, 'SELECT codigo FROM lotes_almoxarifado WHERE id = ?', [mov.lote_id]);
              throw Object.assign(new Error(`Não é possível estornar: o bloqueio do lote ${lt ? lt.codigo : mov.lote_id} já foi desfeito `
                + `(bloqueado no lote: ${numeroPtBr(Q.qtd(Math.max(0, Number(atual.no_lote) + Number(mov.quantidade))))} ${material.unidade})`),
              { status: 400 });
            }
          }
          // Etapa 209 (Fase 5, achado 1): o BLOQUEIO SEM lote so pode tirar do "sem lote" (total - Σ dos lotes), a mesma guarda M1
          // do desbloqueio. Sem ela, L1 2 + sem lote 2, desbloqueio "sem lote" 2 e o estorno deste BLOQUEIO passava no total e
          // levava as 2 pecas de L1 em quarentena para o disponivel, com o livro ainda dizendo L1 2 bloqueado.
          const guardaSemLote = mov.lote_id
            ? ''
            : `AND COALESCE(quantidade_bloqueada,0) - ${bloqueioPorLote.bloqueadoComLoteSql('materiais_almoxarifado.id')} >= ? ${Q.FOLGA_SQL}`;
          const claim = await dbGet(db, `UPDATE materiais_almoxarifado
            SET quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) - ?')}, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND COALESCE(quantidade_bloqueada,0) >= ? ${Q.FOLGA_SQL} ${guardaSemLote}
            RETURNING id`, [mov.quantidade, mov.material_id, mov.quantidade, ...(mov.lote_id ? [] : [mov.quantidade])]);
          if (!claim) {
            if (!mov.lote_id && Q.cabe(mov.quantidade, Number(material.quantidade_bloqueada || 0))) {
              const porLote = await bloqueioPorLote.bloqueadoPorLote(db, mov.material_id);
              if (porLote && Q.cabe(mov.quantidade, porLote.total)) {
                throw Object.assign(new Error(`Não é possível estornar: o bloqueio sem lote já foi desfeito `
                  + `(bloqueado sem lote: ${numeroPtBr(Q.qtd(porLote.sem_lote))} ${material.unidade})`), { status: 400 });
              }
            }
            throw Object.assign(new Error(
              `Não é possível estornar: o bloqueio já foi desfeito (quantidade bloqueada: ${numeroPtBr(Q.qtd(material.quantidade_bloqueada || 0))})`),
              { status: 400 });
          }
          // Etapa 118 (C238, RN-01/RN-06): desfazer = bloquear de novo (tira do disponivel) — por isso sob a trava (a secao de fora).
          compensarBloqueada = mov.quantidade;
        } else if (mov.tipo === 'DESBLOQUEIO') {
          // Etapa 97 (T1; Fase 2, B-2): estornar o desbloqueio e bloquear de novo — antes somava ao bloqueado sem guarda e
          // levava a caixa (e o reservado). Claim pelo livre de caixa (conta o reservado: o estorno corrige o livro, nao e
          // retencao de qualidade — mais estrito que o bloqueio avulso, declarado), sob a trava do material. Literal M9.
          const claimDesbloqueio = await dbGet(db, `UPDATE materiais_almoxarifado
            SET quantidade_bloqueada = ${Q.qtdSql('COALESCE(quantidade_bloqueada,0) + ?')}, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND ${caixaSql.livreDeCaixaSql()} >= ? ${Q.FOLGA_SQL}
            RETURNING id`, [mov.quantidade, mov.material_id, mov.quantidade]);
          if (!claimDesbloqueio) {
            const regua = await lerReguaDaCaixa(db, mov.material_id);
            throw Object.assign(new Error('Não é possível estornar o desbloqueio: saldo disponível insuficiente para bloquear de novo: '
              + `${numeroPtBr(livreMostrado(regua.livre))} ${material.unidade}${await sufixoDaCaixa(db, mov.material_id, material.unidade)}`),
            { status: 400 });
          }
          compensarBloqueada = -mov.quantidade; // Etapa 118 (C238, RN-02)
          // Etapa 272 (C504, RN-272.01..05): com lote, o lote tem de ter as pecas para bloquear de novo — sem isto, estornada a entrada do
          // lote (ou saida a peca), o bloqueio voltava apontando para o lote vazio. O que esta preso no lote (`presoNoLoteParaEstorno`: caixa
          // no lote, inspecao, bloqueado no lote, reprovado e terceiros com o teto por familia da 264) contra o saldo do lote. O claim do
          // livro ja rodou (este DESBLOQUEIO esta `cancelado = 1`), entao o bloqueado do lote ja conta o que volta. Depois do material
          // (RN-272.04) e com o `compensarBloqueada` armado: a recusa sai pelo catch, que devolve o bloqueado do material e o claim. Dentro
          // da secao (`naTravaDoMaterial`).
          if (mov.lote_id) {
            const r = await presoNoLoteParaEstorno(db, mov.material_id, mov.lote_id);
            if (r && r.preso > r.saldo + Q.QTD_FOLGA) {
              const livre = Q.qtd(Math.max(0, r.saldo - Math.max(0, r.preso - Number(mov.quantidade))));
              const un = material.unidade || 'UN';
              // Fase 2 (achado 1): o Bloquear indicando o lote so vale com controle por lote e sem serie — nos outros, o caminho e sem lote
              const comLote = Number(material.controle_lote) === 1 && Number(material.controle_serie) !== 1;
              throw Object.assign(new Error(`Não é possível estornar o desbloqueio: o lote ${r.codigo || mov.lote_id} tem ${numeroPtBr(livre)} ${un} `
                + `${livre > Q.QTD_FOLGA && livre < 2 - Q.QTD_FOLGA ? 'livre' : 'livres'} para bloquear de novo e o estorno bloquearia `
                + `${numeroPtBr(Q.qtd(mov.quantidade))} ${un} nele — o bloqueio ficaria apontando para peças que não estão no lote. Para bloquear de novo, `
                + `${comLote ? 'use Bloquear Material escolhendo um lote que tenha as peças.' : 'use Bloquear Material sem indicar o lote.'}`),
              { status: 400 });
            }
          }
        }

        await gravarLivroDoEstorno();
      } catch (eSecao) {
        await desfazerEfeitosDoEstorno();
        await desfazerClaim();
        // Etapa 248 (RN-248.03): a reserva solta pela conta volta ANTES de soltar a trava — fora dela, uma aprovacao ou a liberacao do
        // lote levava o livre que a recriacao precisa. `criarReserva`/`recriarReservaDaOs` usam `naTravaDoMaterial` (roda direto aqui).
        // So a lista sai: `requisicoesDoEstorno` fica para o recalculo de fora (ele pega `comLockDosMateriais` — nao reentrante). Se o
        // desfazer acima falhar, a recriacao de fora (fora da trava, como ate a 247) continua de reserva.
        const recriar = liberadasNoEstorno;
        liberadasNoEstorno = [];
        await recriarReservasDoEstorno(db, user, recriar, movimentoId);
        throw eSecao;
      }
    });
  } catch (err) {
    // Fix round 1 (Task 5, achado do review por sonda): compensa os efeitos de SÉRIE e SALDO que
    // os ramos de ENTRADA/SAIDA já tinham aplicado com sucesso, na ordem inversa da aplicação,
    // ANTES de desfazer o claim — mesmo padrão do catch de `registrarMovimentacao` (Task 4). Até
    // este fix, uma falha aqui (ex.: o INSERT do ledger de ESTORNO, mais abaixo) só desfazia o
    // claim: saldo e série ficavam "revertidos" (como se o estorno tivesse valido) mas a
    // movimentação original voltava a `cancelado = 0` — um segundo `/cancelar` bem-sucedido
    // duplicava o efeito e corrompia o invariante COUNT(série)==quantidade_atual permanentemente
    // (não há mais claim para barrar essa segunda chamada, ela é legítima do ponto de vista dela).
    //
    // Ordem (inversa da aplicação: série é sempre o ÚLTIMO efeito de cada ramo — ver os dois
    // `if (material.controle_serie) ...Revertidas = await ...` acima):
    //  1. série (desfazerReverterSaida / desfazerReverterEntrada)
    //  2. linha específica de saldo (`compensarLinha`, quando `ajustarSaldoExistente` aplicou)
    //  3. `quantidade_atual` do material (`compensarQuantidadeMaterial`) — precisa vir ANTES do
    //     passo 4, porque `syncSaldoLocalizacaoPadrao` lê `quantidade_atual` para calcular o
    //     residual da linha padrão.
    //  4. linha padrão (`compensarSyncLocalizacaoPadrao`, quando `reconciliarEstornoSemLinha`
    //     tinha sincronizado)
    // Só um dos dois lados (entrada OU saída) tem estado não-vazio por chamada — a função só
    // processa um `tipo` de cada vez —, então os blocos abaixo convivem sem se atrapalhar.
    await desfazerEfeitosDoEstorno();

    // Desfaz o claim: se a aplicação do efeito inverso falhar (ex.: saldo insuficiente para
    // reverter uma entrada já consumida), o movimento não pode ficar marcado como cancelado sem
    // ter revertido nada — senão fica "preso" (não pode ser estornado de novo) sem o saldo ter
    // voltado. regularizacao_pendente volta ao valor original lido antes do claim.
    await desfazerClaim();
    // Etapa 74 (T3 + Fase 5): o estorno nao aconteceu, mas as reservas da chegada ja foram liberadas — recria
    // o que foi liberado (o fisico ja voltou acima, entao o hold cabe de novo) e o status acompanha.
    await recriarReservasDoEstorno(db, user, liberadasNoEstorno, movimentoId);
    await recalcularStatusAposEstorno(db, requisicoesDoEstorno);
    throw err;
  }

  // Etapa 25 (RN-04): o cancelamento tambem e `entidade: 'movimentacao'` e e o ato que mais se
  // quer rastrear — deixar origem so na linha de cima daria uma trilha que sabe de onde veio
  // toda movimentacao MENOS o estorno dela. O plano da Task 3 citava apenas `:1367`; incluir
  // este ponto e extensao declarada, nao esquecimento (a linha de ESTORNO em si nasce de um
  // INSERT direto aqui dentro, nao de `registrarMovimentacao`, entao ela nao seria alcancada
  // pela auditoria de cima).
  //
  // Etapa 119 (C248, RN-04; B775): NAO-FATAL. O estorno ja valeu aqui (livro, estoque, series, vinculo `movimento_estorno_id`)
  // e nao ha como desfaze-lo sem um segundo estorno. Fatal, a falha desta auditoria respondia 500 com o estorno concluido e
  // pulava o que vem abaixo (o desconto e a reabertura do pedido de compra, o recalculo das requisicoes, o alerta, a supressao
  // do aviso); quem tentava de novo ouvia "Movimentação já cancelada" (medido). O log registra; a linha ESTORNO do livro e o
  // `cancelado_por`/`cancelado_em` continuam dizendo quem estornou e quando.
  try {
    await registrarAuditoria(db, {
      entidade: 'movimentacao', entidade_id: movimentoId, acao: 'CANCELAMENTO',
      usuario_id: user.id, usuario_nome: user.nome || user.email, justificativa: motivo,
      dados_novos: { estorno_id: estornoId, ...camposDeOrigem(user) },
    });
  } catch (audErr) {
    console.warn(`[almoxarifado] auditoria do cancelamento falhou (movimentacao ${movimentoId}): ${audErr.message}`);
  }

  // Etapa 106 (RN-06, B709): o estorno de ajuste de material de cliente que CONCLUIU audita nomeando o dono. Depois do
  // efeito (o recusado nao chega aqui) e nao-fatal: o estorno ja esta no livro e a `CANCELAMENTO` acima ja o registra.
  if (donoEstornoAjuste) {
    try {
      const depois = await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [mov.material_id]);
      await ownerRules.auditarEstornoDeAjuste(db, {
        material, mov, estornoId, quantidadeDepois: depois ? Q.qtd(depois.quantidade_atual) : null,
        donoNome: donoEstornoAjuste.donoNome, user, motivo,
      });
    } catch (audErr) {
      console.warn(`[almoxarifado] auditoria do estorno de ajuste de material de cliente falhou (movimentacao ${movimentoId}): ${audErr.message}`);
    }
  }

  // Etapa 71 (D5/B333) — O PEDIDO DE COMPRA DESCONTA E REABRE. No MOTOR (e nao na rota) porque o
  // estorno entra por mais de uma porta; DEPOIS do claim e da auditoria do cancelamento, entao roda
  // uma vez so por movimentacao (o segundo estorno morre no claim, RN-05). Nao-fatal: um estorno de
  // saldo legitimo nao pode falhar porque a tabela do Compras falhou. `require` lazy porque o
  // receiptService requer este motor no topo.
  let pedidoCompra = null;
  if (mov.tipo === 'ENTRADA_COMPRA' && mov.recebimento_id) {
    try {
      // eslint-disable-next-line global-require
      pedidoCompra = await require('./receiptService').estornarEntradaNoPedido(db, user, mov);
    } catch (e) {
      console.warn(`[almoxarifado] desconto do pedido de compra no estorno falhou (movimentacao ${movimentoId}): ${e.message}`);
    }
  }

  // Etapa 74 (T3): o status das requisicoes que perderam a reserva da chegada, DEPOIS de o pedido reabrir
  // (AGUARDANDO_COMPRA conta a compra que volta a vir; antes dele seria AGUARDANDO_ESTOQUE).
  await recalcularStatusAposEstorno(db, requisicoesDoEstorno);

  try {
    await alertService.verificarAlertaPorMaterialId(db, mov.material_id);
  } catch (alertErr) {
    console.warn('[almoxarifado-alertas] Falha ao verificar alerta pós-estorno:', alertErr.message);
  }

  // Etapa 12 (revisao da Task 2, I2): a notificacao PENDENTE da movimentacao original nao pode
  // mais sair — o saldo que ela anuncia acabou de ser revertido. Vira FALHA com erro literal
  // (nunca DELETE: a fila e o historico, D4). Sem gate de config: se a linha existe, foi
  // enfileirada com a config ligada; suprimir e higiene incondicional. Try/catch pelo mesmo
  // motivo do gancho — aviso nunca derruba estorno.
  try {
    await notificationQueueService.suprimirNotificacaoMovimentacao(db, movimentoId);
  } catch (notifErr) {
    console.warn('[almoxarifado-notificacoes] Falha ao suprimir notificacao pós-estorno:', notifErr.message);
  }

  // A chave `pedido_compra` so existe quando um pedido foi tocado (aditivo — nenhuma resposta muda).
  return pedidoCompra
    ? { success: true, estorno_id: estornoId, pedido_compra: pedidoCompra }
    : { success: true, estorno_id: estornoId };
}

/**
 * Etapa 74 (T3): recalcula o status das requisicoes que perderam a reserva da chegada no estorno. Cada uma no
 * seu try — o estorno (ou a recusa dele) nunca muda por causa do rotulo. `require` lazy (ver acima).
 */
async function recriarReservasDoEstorno(db, user, liberadas, movimentoId) {
  if (!liberadas || !liberadas.length) return;
  try {
    // eslint-disable-next-line global-require
    await require('./reservaChegadaService').recriarAposEstornoRecusado(db, user, liberadas);
  } catch (e) {
    console.warn(`[almoxarifado] recriacao das reservas da chegada apos estorno recusado falhou (movimentacao ${movimentoId}): ${e.message}`);
  }
}

/** A recusa da linha do lote no estorno da entrada — uma literal, dois lugares (pre-checagem da Fase 5 e o ramo). */
function mensagemLoteNaoComportaEstorno(mov, quantidadeLinha) {
  return `Não é possível estornar: o lote ${mov.lote || mov.lote_id} tem ${numeroPtBr(Q.qtd(quantidadeLinha))} `
    + `${mov.unidade || ''} nesta localização, menos que os ${numeroPtBr(mov.quantidade)} que a entrada creditou`;
}

/**
 * Etapa 74 (Fase 5): a recusa do estorno de entrada por falta de DISPONIVEL. Ate a Fase 5 era sempre "material ja
 * consumido" — mentira quando nada saiu e o que falta esta so RESERVADO (quem ja separou, reserva da aprovacao):
 * o usuario procurava uma saida que nao existe. Quando o disponivel + o reservado cobrem o estorno, a recusa diz
 * quem segura (numeros das requisicoes com reserva ATIVA do material; reserva sem requisicao = "reservas
 * manuais"). Fora disso (consumo real, bloqueio, inspecao, terceiros) fica a literal da 71.
 */
async function mensagemEstornoSemDisponivel(db, mov) {
  const RECUSA_CONSUMIDO = 'Não é possível estornar: saldo disponível insuficiente (material já consumido)';
  try {
    const m = await dbGet(db, `SELECT ${disponivelSql()} AS disponivel, COALESCE(quantidade_reservada, 0) AS reservada
      FROM materiais_almoxarifado WHERE id = ?`, [mov.material_id]);
    const disp = Number(m && m.disponivel) || 0;
    const reservada = Number(m && m.reservada) || 0;
    if (!(reservada > EPS) || disp + reservada < Number(mov.quantidade) - EPS) return RECUSA_CONSUMIDO;
    const linhas = await dbAll(db, `SELECT rs.requisicao_id, r.numero FROM reservas_material_almoxarifado rs
      LEFT JOIN requisicoes_almoxarifado r ON r.id = rs.requisicao_id
      WHERE rs.material_id = ? AND rs.status = 'ATIVA' AND rs.quantidade - COALESCE(rs.quantidade_utilizada, 0) > ${EPS}
      ORDER BY rs.id`, [mov.material_id]);
    const nomes = [];
    let manual = false;
    for (const l of linhas) {
      if (!l.requisicao_id) { manual = true; continue; }
      const n = l.numero || `#${l.requisicao_id}`;
      if (!nomes.includes(n)) nomes.push(n);
    }
    if (manual) nomes.push('reservas manuais');
    if (!nomes.length) return RECUSA_CONSUMIDO;
    return `Não é possível estornar: o material está reservado para requisições (${nomes.join(', ')}) — libere as reservas antes de estornar`;
  } catch (e) {
    return RECUSA_CONSUMIDO;
  }
}

// Etapa 76 (Fase 5): o recalculo do estorno roda SOB A TRAVA por material (`recalcularStatusSobTrava`), como o
// das portas da 76 e o da 74/75 - fora dela, uma nota do mesmo material que reserva no meio deixava a leitura
// velha ser gravada (sonda76f). Sem deadlock: o estorno nunca roda dentro de `comLockDoMaterial`.
async function recalcularStatusAposEstorno(db, requisicaoIds) {
  for (const id of requisicaoIds || []) {
    try {
      // eslint-disable-next-line global-require, no-await-in-loop
      await require('./reservaChegadaService').recalcularStatusSobTrava(db, id);
    } catch (e) {
      console.warn(`[almoxarifado] recalculo do status apos estorno falhou (requisicao ${id}): ${e.message}`);
    }
  }
}

/**
 * Cria um hold de saldo (reserva) para uma OS/projeto.
 *
 * `opcoes` NÃO vem do body — a rota POST /reservas repassa `req.body` inteiro como `data`, então
 * qualquer coisa lida de `data` é forjável pelo cliente. Por isso o vínculo com a requisição e a
 * dispensa do gate de permissão moram no 4º argumento, alcançável só por chamada interna:
 *  - `opcoes.sistema`: a reserva nasce do próprio fluxo (aprovação de requisição), não de uma
 *    ação de reservar do usuário. O gate que vale nesse caso é o da rota que disparou o fluxo
 *    (`aprovar_requisicao`) — exigir `reservar` aqui faria um GESTOR, que aprova mas não reserva,
 *    tomar 403 no meio da aprovação.
 *  - `opcoes.requisicao_id`/`item_requisicao_id`: vínculo que a entrega usa para achar e consumir
 *    a reserva daquele item (ver requisitionService.entregarRequisicao).
 *  - `opcoes.recebimento_id` (Etapa 74): a nota cuja chegada criou a reserva (reservaChegadaService) —
 *    o estorno da entrada desfaz só estas.
 */
/**
 * Etapa 97 (T1, B492/B494): sob a trava do material quando chamada fora de uma secao que o segura (a reserva manual
 * pela rota); a da aprovacao e a da chegada ja rodam dentro da secao. O corpo e o de sempre.
 */
async function criarReserva(db, user, data, opcoes = {}) {
  return trava.naTravaDoMaterial(data && data.material_id, () => criarReservaSemTrava(db, user, data, opcoes));
}

async function criarReservaSemTrava(db, user, data, opcoes = {}) {
  const { material_id, quantidade, projeto_id, os_id, os_referencia, cliente_id, equipamento, submontagem, observacoes,
    data_necessidade, expira_em } = data;
  const sistema = opcoes.sistema === true;
  if (!sistema && !can(user, 'reservar')) throw Object.assign(new Error('Sem permissão para reservar'), { status: 403 });

  const material = await getMaterial(db, material_id);
  const qtd = Q.qtd(quantidade); // Etapa 96 (B482): arredondada na porta; 0,0000004 vira 0 e cai na recusa abaixo
  if (!(qtd > 0)) throw Object.assign(new Error('Quantidade da reserva deve ser maior que zero'), { status: 400 });

  // Hold atômico: o próprio UPDATE valida o disponível sob o lock de linha do SQLite (mesmo
  // padrão do resto do motor). Uma leitura + INSERT deixaria duas reservas concorrentes
  // passarem e `quantidade_reservada` ficaria acima do físico — e reserva acima do físico é
  // reserva IMPOSSÍVEL de consumir, porque a baixa contra reserva também exige saldo físico.
  // Etapa 221 (B1469, C479): a reserva MANUAL (a rota; nem `sistema` nem `requisicao_id`) tambem tira o saldo de lote impedido
  // (bloqueado, reprovado, vencido sem liberacao — `loteImpedidoSql`, 0 sem controle de lote), como a aprovacao (205) e a chegada
  // (219) ja tiram antes de chamar. As de `sistema` ficam: a reserva da OS converte SOBRE o impedido de proposito (B1381). Lido por
  // subconsulta com apelido proprio (o UPDATE e de tabela unica), sob a trava do material, como todo escritor do status do lote (B1461).
  const manual = !sistema && !opcoes.requisicao_id;
  const hoje = diaLocal.hojeLocalISO();
  const impedidoNoHold = manual
    ? ` - (SELECT ${loteImpedido.loteImpedidoSql('lim_mr', hoje)} FROM materiais_almoxarifado lim_mr WHERE lim_mr.id = materiais_almoxarifado.id)`
    : '';
  const hold = await dbGet(db, `UPDATE materiais_almoxarifado
    SET quantidade_reservada = ${Q.qtdSql('COALESCE(quantidade_reservada,0) + ?')}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND ${opcoes.requisicao_id ? disponivelSql() : caixaSql.livreDeCaixaSql()}${impedidoNoHold} >= ? ${Q.FOLGA_SQL}
    RETURNING id`, [qtd, material_id, qtd]);
  // Etapa 97 (T1, B492): a reserva MANUAL compara com o livre de caixa (antes tomava a caixa — a reserva de requisicao
  // ja faz isso pela conta da 95, iguala a B469); a de requisicao (`opcoes.requisicao_id`, so do 4o argumento) fica.
  if (!hold) {
    const atual = await getMaterial(db, material_id);
    const regua = opcoes.requisicao_id ? null : await lerReguaDaCaixa(db, material_id);
    const comCaixa = temCaixa(regua);
    const base = comCaixa ? livreMostrado(regua.livre) : await getSaldoDisponivel(atual, db);
    const sufixo = comCaixa ? await sufixoDaCaixa(db, material_id, atual && atual.unidade) : '';
    // Etapa 221 (B1470): a 2a frase diz so o que o lote impedido CORTOU do numero que a recusa ja mostra (min(impedido, base)), e so
    // quando cortou algo — sem lote impedido, ou com a base ja <= 0, a recusa de hoje byte a byte.
    const cortado = manual ? await impedidoCortado(db, material_id, Number(base), hoje) : 0;
    if (cortado > Q.QTD_FOLGA) {
      throw Object.assign(new Error(`Saldo disponível insuficiente: ${numeroPtBr(Q.qtd(Number(base) - cortado))}${sufixo}. `
        + `${loteImpedido.fraseLoteImpedido(cortado, atual && atual.unidade)}`), { status: 400 });
    }
    throw Object.assign(new Error(`Saldo disponível insuficiente: ${numeroPtBr(base)}${sufixo}`), { status: 400 });
  }

  // Vencimento da reserva. `expira_em` explícito manda; senão, é calculado a partir da config
  // `reserva_dias_validade`. Sem a config e sem valor explícito a reserva NÃO expira — o job de
  // expiração só age sobre quem tem `expira_em`. É opt-in de propósito: ligar um default aqui
  // faria as reservas manuais que já existem começarem a ser liberadas sozinhas.
  // Etapa 171 (T2, I2): `opcoes.semExpiracao` (so do 4o argumento) — a reserva da OS (compra para a OS) nao vence: o
  // material e da OS ate a OS fechar (RN-171.09). Ignora o `expira_em` explicito e a `reserva_dias_validade`.
  const semExpiracao = opcoes.semExpiracao === true;
  let expiraEm = semExpiracao ? null : (expira_em || null);
  if (!expiraEm && !semExpiracao) {
    const dias = parseInt(await getConfig(db, 'reserva_dias_validade'), 10);
    if (Number.isFinite(dias) && dias > 0) {
      // Etapa 162 (RN-162.06, C404, B1035): hoje de Brasilia + N dias de calendario (era o dia UTC de agora + N x 24 h — a reserva
      // criada entre 21h e meia-noite ganhava um dia a mais). Soma pelo Date.UTC sobre o AAAA-MM-DD, nunca new Date(texto) local.
      const [a, m, dd] = diaLocal.hojeLocalISO().split('-').map(Number);
      expiraEm = new Date(Date.UTC(a, m - 1, dd + dias)).toISOString().slice(0, 10);
    }
  }

  let reservaId = null;
  try {
    const r = await dbRun(db, `INSERT INTO reservas_material_almoxarifado
      (material_id, quantidade, projeto_id, os_id, os_referencia, cliente_id, equipamento, submontagem,
       solicitante_id, solicitante_nome, observacoes, requisicao_id, item_requisicao_id, origem,
       data_necessidade, expira_em, recebimento_id, setor_destino)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      material_id, qtd, projeto_id || null, os_id || null, os_referencia || null,
      cliente_id || null, equipamento || null, submontagem || null,
      user.id, user.nome || user.email, observacoes || null,
      opcoes.requisicao_id || null, opcoes.item_requisicao_id || null,
      opcoes.requisicao_id ? 'REQUISICAO' : 'MANUAL',
      data_necessidade || opcoes.data_necessidade || null, expiraEm,
      // Etapa 74 (B372): a nota cuja chegada criou a reserva — só pelo 4º argumento, pelo mesmo motivo
      // de requisicao_id (a rota POST /reservas repassa o body inteiro como `data`).
      opcoes.recebimento_id || null,
      // Etapa 332 (RN-332.04): a reserva do departamento (reservaDoSetor) — so pelo 4o argumento, como `recebimento_id`.
      opcoes.setor_destino || null,
    ]);
    reservaId = r.lastID;

    await registrarMovimentacao(db, user, {
      material_id, tipo: 'RESERVA', quantidade: qtd,
      motivo: opcoes.motivo || 'Reserva por OS/projeto', os_id, projeto_id, cliente_id,
      reserva_id: reservaId, referencia: os_referencia, requisicao_id: opcoes.requisicao_id,
    });
  } catch (e) {
    // Não há transação neste serviço (padrão do módulo: UPDATE condicional único), então o hold
    // acima é compensado à mão — senão o material ficaria com saldo reservado sem reserva viva.
    await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_reservada = ${Q.qtdSql('MAX(0, COALESCE(quantidade_reservada,0) - ?)')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [qtd, material_id]);
    if (reservaId) await dbRun(db, 'DELETE FROM reservas_material_almoxarifado WHERE id = ?', [reservaId]);
    throw e;
  }

  return { id: reservaId };
}

/**
 * Devolve ao disponível o que ainda está preso numa reserva ATIVA.
 *
 * `options.statusFinal` existe para a expiração: uma reserva que venceu sozinha vira EXPIRADA,
 * não LIBERADA — os dois fatos são diferentes no relatório, e é o único jeito de o job de
 * expiração reusar este caminho sem duplicar a devolução de saldo.
 *
 * `options.motivo` (+ liberado_por/liberado_em) é o rastro na PRÓPRIA reserva: antes só existia
 * a movimentação LIBERACAO_RESERVA, então olhando a reserva não se sabia quem a soltou.
 */
async function liberarReserva(db, user, reservaId, quantidade = null, options = {}) {
  const {
    statusFinal = 'LIBERADA',
    motivo = null,
    motivoMovimentacao = 'Liberação de reserva',
  } = options;

  const reserva = await dbGet(db, 'SELECT * FROM reservas_material_almoxarifado WHERE id = ?', [reservaId]);
  if (!reserva) throw Object.assign(new Error('Reserva não encontrada'), { status: 404 });
  if (reserva.status !== 'ATIVA') {
    throw Object.assign(new Error(`Reserva ${String(reserva.status).toLowerCase()} não pode ser liberada`), { status: 400 });
  }

  const restante = Q.qtd(reserva.quantidade - (reserva.quantidade_utilizada || 0));
  const qtd = quantidade == null ? restante : Q.qtd(quantidade);
  if (!(qtd > 0)) throw Object.assign(new Error('Quantidade a liberar deve ser maior que zero'), { status: 400 });
  // Etapa 67 (Fase 5): tolerancia EPS nas duas comparacoes. Reserva de 1 consumida em 0,7 tem
  // saldo 0,30000000000000004; liberar os 0,3 que a tela mostra virava liberacao PARCIAL e deixava
  // a reserva ATIVA com 4e-17 (a mesma reserva zumbi do consumo fracionado).
  if (qtd > restante + EPS) {
    throw Object.assign(new Error(`Quantidade acima do saldo da reserva: ${numeroPtBr(restante)}`), { status: 400 });
  }
  const total = qtd >= restante - EPS;

  // Reivindica a reserva num UPDATE condicional (padrão do módulo: não há transação aqui).
  // Sem isso duas liberações concorrentes — ou duas rodadas do job de expiração — passariam
  // as duas e o quantidade_reservada do material seria descontado em dobro.
  // Liberação parcial reduz `quantidade` para o hold restante continuar coerente com o que o
  // material tem reservado; liberação total preserva a quantidade original como histórico.
  const claim = await dbGet(db, `UPDATE reservas_material_almoxarifado
    SET status = ?,
        quantidade = ${Q.qtdSql('quantidade - ?')},
        liberado_por = ?, liberado_em = CURRENT_TIMESTAMP, motivo_liberacao = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND status = 'ATIVA' AND (quantidade - COALESCE(quantidade_utilizada,0)) >= ? - ${EPS}
    RETURNING id`,
    [total ? statusFinal : 'ATIVA', total ? 0 : qtd, user?.id || null, motivo, reservaId, qtd]);
  if (!claim) {
    const atual = await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [reservaId]);
    throw Object.assign(new Error(`Reserva ${String(atual?.status || 'inexistente').toLowerCase()} não pode ser liberada`), { status: 400 });
  }

  await dbRun(db, `UPDATE materiais_almoxarifado SET quantidade_reservada = ${RESERVADA_MENOS_SQL},
    updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [qtd, qtd, qtd, reserva.material_id]);

  await registrarMovimentacao(db, user, {
    material_id: reserva.material_id, tipo: 'LIBERACAO_RESERVA', quantidade: qtd,
    reserva_id: reservaId, os_id: reserva.os_id, projeto_id: reserva.projeto_id,
    motivo: motivoMovimentacao,
  });

  return { success: true, reserva_id: Number(reservaId), quantidade_liberada: qtd, status: total ? statusFinal : 'ATIVA' };
}

// Etapa 223 (B1480, RN-223.01 a .04; C481, 2a parte): `lote_impedido` em toda linha — a regua da aprovacao, da reserva manual e do
// extrato (`loteImpedidoSql`, "hoje" de Brasilia; 0 sem controle de lote). Aditivo: o `quantidade_disponivel` nao muda (B1476). Medido:
// +35 ms numa lista de 3 mil materiais (904 com lote) — sem opt-in. So leitura, sem trava.
async function consultarEstoque(db, filters = {}) {
  let sql = `SELECT m.*, c.nome as categoria_nome, cli.razao_social as proprietario_cliente_nome,
    ${disponivelSql('m')} as quantidade_disponivel,
    ${valorEstoqueSql('m')} as valor_estoque,
    ${loteImpedido.loteImpedidoSql('m')} as lote_impedido
    FROM materiais_almoxarifado m
    LEFT JOIN categorias_material_almoxarifado c ON m.categoria_id = c.id
    LEFT JOIN clientes cli ON m.proprietario_cliente_id = cli.id
    WHERE m.ativo = 1`;
  const params = [];
  // ── Etapa 8, Task 1 (classe A com opt-in) ────────────────────────────────────────────────
  // Default = estoque PROPRIO. Quem quiser material de cliente pede explicitamente:
  //   proprietario_cliente_id=N -> so daquele cliente (tela de Materiais de Clientes, Task 8)
  //   incluir_clientes=1        -> tudo junto (a tela que mistura mostra o selo, Task 9)
  //   material_id=N             -> leitura de UM material (classe B): nao filtra o dono, senao
  //                                consultar o extrato de material de cliente devolveria vazio.
  if (filters.proprietario_cliente_id) {
    sql += ' AND m.proprietario_cliente_id = ?';
    params.push(Number(filters.proprietario_cliente_id));
  } else if (!filters.material_id && String(filters.incluir_clientes) !== '1') {
    sql += ' AND m.proprietario_cliente_id IS NULL';
  }
  if (filters.categoria_id) { sql += ' AND m.categoria_id = ?'; params.push(filters.categoria_id); }
  if (filters.below_minimum) { sql += ' AND m.quantidade_atual <= m.quantidade_minima AND m.quantidade_minima > 0'; }
  if (filters.material_id) { sql += ' AND m.id = ?'; params.push(filters.material_id); }
  sql += ' ORDER BY m.nome';
  return dbAll(db, sql, params);
}

// Etapa 393 (RN-393.01, B1943): `{ todos: true }` le as linhas de TODOS os materiais numa consulta so — o relatorio Saldo por prateleira
// (reportService.relatorioSaldoPorPrateleira) le esta mesma funcao que responde GET /estoque/:id/saldos (o "Sai de" da separacao e da
// entrega), para que o relatorio e a tela nao possam divergir. Sem a opcao, nada muda.
async function consultarSaldosPorLocalizacao(db, materialId, { todos = false } = {}) {
  // almoxarifado_codigo/nome vêm do almoxarifado da PRÓPRIA localização do saldo
  // (s.localizacao_id), não da localização padrão do material — cada linha de saldo
  // pode estar num almoxarifado diferente. Saldo sem localização => null nos dois.
  //
  // `lote` (achado de review, fix round 1 da Task 2): o cliente (ExtratoMaterialModal.js) lê
  // `s.lote` como texto — sobrevivência da era pré-Etapa-6, quando a coluna era TEXT. `s.*`
  // agora só traz `lote_id`, então sem este JOIN o campo simplesmente sumia da resposta (virou
  // undefined, sem erro de SQL) e a coluna "Lote" do extrato ficaria em "—" para sempre assim
  // que a Task 3 passasse a gravar o vínculo — silenciosamente morta. Devolvendo `lote` (o
  // código, via lotes_almoxarifado) ao lado de `lote_id`, o cliente volta a funcionar sozinho.
  //
  // Etapa 224 (C528; B1484, B1485): a situacao do lote em cada linha — crua (`lote_status`, `lote_validade`,
  // `lote_vencimento_liberado_em`) e os dois booleanos da regua da aprovacao (`predicadoLoteImpedidoSql`/`predicadoLoteVencidoSql`, o
  // "hoje" de Brasilia). Falsos sem lote (o LEFT JOIN nulo daria verdadeiro no `COALESCE(status,'') <> 'ATIVO'`). COM o controle de lote
  // desligado a linha ainda diz (Fase 2 I1, B1485): o motor recusa a saida que cita o lote bloqueado/vencido sem olhar `controle_lote`
  // (`registrarMovimentacao`, guarda do status e do vencido), e o "Sai de" da entrega ainda o oferece — o cartao (0, B1371) e a linha nao
  // sao o mesmo numero (C530). Nome `lote_esta_impedido`, nao `lote_impedido` (que e o NUMERO do material). Sem trava.
  // Os nomes crus seguem os de `requisitionService` (`lote_validade`, Fase 2 M5).
  const hoje = diaLocal.hojeLocalISO();
  const comLote = 'lt.id IS NOT NULL';
  const rows = await dbAll(db, `SELECT s.*, l.codigo as localizacao_codigo, l.descricao as localizacao_descricao, l.tipo as localizacao_tipo, l.bloqueada as localizacao_bloqueada,
           a.codigo as almoxarifado_codigo, a.nome as almoxarifado_nome,
           lt.codigo as lote,
           lt.status as lote_status, lt.data_validade as lote_validade, lt.vencimento_liberado_em as lote_vencimento_liberado_em,
           CASE WHEN ${comLote} AND ${loteImpedido.predicadoLoteImpedidoSql('lt', hoje)} THEN 1 ELSE 0 END as lote_esta_impedido,
           CASE WHEN ${comLote} AND ${loteImpedido.predicadoLoteVencidoSql('lt', hoje)} THEN 1 ELSE 0 END as lote_vencido_sem_liberacao
    FROM estoque_saldo_almoxarifado s
    LEFT JOIN localizacoes_almoxarifado l ON s.localizacao_id = l.id
    LEFT JOIN almoxarifados a ON l.almoxarifado_id = a.id
    LEFT JOIN lotes_almoxarifado lt ON s.lote_id = lt.id
    ${todos ? '' : 'WHERE s.material_id = ?'}`, todos ? [] : [materialId]);
  for (const r of rows) {
    r.lote_esta_impedido = r.lote_esta_impedido === 1;
    r.lote_vencido_sem_liberacao = r.lote_vencido_sem_liberacao === 1;
    // Etapa 240 (RN-240.05): o endereco bloqueado (a saida com origem nele e recusada, "Localizacao X esta bloqueada") — booleano; a linha
    // sem endereco e false. So leitura: quem sai confere sob a trava.
    r.localizacao_bloqueada = Number(r.localizacao_bloqueada) === 1;
  }
  return rows;
}

module.exports = {
  MOTIVO_LIBERACAO_NC, // Etapa 377: o desfazer da devolucao de EPI separa esta liberacao do desbloqueio avulso
  motivoRecusaEndereco,
  normalizarTipoMaterial,
  areaEspecialDe,
  avisoAreaEspecial,
  resolverAreaEfetiva,
  carregarArvoreLocalizacoes,
  areaEfetivaDaLocalizacao,
  sugerirLocalizacaoEntrada,
  listarLocalizacoesVazias,
  contarOcupacaoLocalizacao,
  getConfig,
  getMaterial,
  getSaldoDisponivel,
  motivoRecusaAjustePorRetencao,
  partesDaRetencao,
  avisoRetencaoDoAjuste,
  caixaParaGuardaDoAjuste, // Etapa 97 (Fase 5, item 1): a pre-validacao do inventario
  syncMaterialTotals,
  syncSaldoLocalizacaoPadrao,
  getOrCreateSaldo,
  resolveLocalizacaoEntrada,
  resolveLocalizacaoSaida,
  validarLocalizacaoParaMovimento,
  validarEnderecoExplicito,
  normalizarCodigoLido,
  conferirLeitura,
  materiaisComPadrao,
  registrarMovimentacao,
  registrarMovimentacaoSemTrava, // Etapa 97 (Fase 2, I-3): SO para os testes de corrida do claim
  cancelarMovimentacao,
  criarReserva,
  criarReservaSemTrava, // Etapa 171 (T2): a reserva da OS, de dentro da secao da nota/inspecao/NC
  liberarReserva,
  consultarEstoque,
  consultarSaldosPorLocalizacao,
  consultarMapaLocalizacoes,
};
