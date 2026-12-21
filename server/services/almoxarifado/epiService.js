/**
 * Entrega de EPI ao colaborador com assinatura na tela (Etapa 178, NR-6).
 *
 * Plano: docs/superpowers/plans/2026-10-22-almoxarifado-etapa178-entrega-de-epi-com-assinatura.md — as regras RN-178.01..11
 * e as emendas da Revisao da Fase 2 (C1, C2, I1..I5, menores), que prevalecem sobre a tabela de regras.
 *
 * A ORDEM (C1) e o que garante "nenhuma saida sem evidencia e nenhuma evidencia apontando para entrega que nao existe":
 *   1. valida tudo (colaborador ativo do cadastro, material EPI com CA vigente, sem serie/lote, quantidade inteira, PNG);
 *   2. gera o numero `EPI-…` e o `criado_em` no Node (o hash precisa dos dois ANTES do INSERT, e as tabelas nao aceitam UPDATE);
 *   3. a SAIDA pelo motor (`registrarMovimentacao` ja pega a trava do material — este servico NAO se embrulha em
 *      `naTravaDoMaterial`: a trava nao e reentrante, e a compensacao roda depois de a saida voltar);
 *   4. entrega + evidencia num unico `db.execEmTransacao` (BEGIN IMMEDIATE/COMMIT, ROLLBACK na mesma vaga), com o
 *      `movimentacao_id` ja conhecido — desde a Fase 5, dentro da fila da cadeia (`naFilaDaCadeia`: cabeca -> elo -> HMAC
 *      com o segredo fora do banco -> grava);
 *   5. falhou o passo 4 -> o estorno de COMPENSACAO da saida (`compensacao: true` — o estorno pelo livro dessa saida e
 *      recusado, C2; so a compensacao passa).
 * Desvio declarado do contrato de `inserirComNumeroUnico` (C1): o numero e gerado com `gerarNumeroDocumento` antes da saida,
 * sem retry — a colisao e ~0 (2,8e12 sufixos por ms) e, se acontecer, o UNIQUE derruba a transacao e a compensacao cobre.
 */
const path = require('path');
const { dbGet, dbAll, dbRun } = require('./db');
const Q = require('./quantidade');
const stockService = require('./stockService');
const { gerarNumeroDocumento } = require('./numeroDoc');
const { materialPhotoUrl } = require('./materialPhoto');
const { registrarAuditoriaDoAto } = require('./audit');
const evidencia = require('./evidenciaAssinaturaService');
const { DEVOLUCAO_VIVA_SQL, estornoConcluidoSql } = require('./devolucaoViva');
const { livreDeCaixaSql } = require('./caixaSql');
const diaLocal = require('../diaLocal');
// Etapa 361 (B1785): a data de troca do EPI — a regra mora num lugar so.
const epiTroca = require('./epiTroca');
// Etapa 362 (B1791): as duas pernas da devolucao de EPI sob uma trava do material (o molde da devolucao comum para a Quarentena, Etapa 97).
const trava = require('./travaPorMaterial');
// Etapa 180 (T1): a identificacao do colaborador mora num modulo comum — o termo de ferramenta usa a mesma regua.
const { colaboradorAtivo, conferirMatricula, conferirPng, chaveIdempotencia } = require('./identificacaoColaborador');

const CONTEXTO = 'ENTREGA_EPI';
const MOTIVOS = ['PRIMEIRA_ENTREGA', 'TROCA', 'PERDA', 'DANO'];

// Ganchos de teste (pelo OBJETO do modulo, como os monkeypatch de reservaChegadaService): `antesDaGravacao` roda depois da
// saida e antes da transacao — o teste da compensacao o usa para fazer a transacao falhar de verdade.
// Fase 5: `depoisDaGravacao` roda depois do COMMIT (o teste do M3 a usa para provar que o PNG nao e apagado dali em diante).
// Etapa 362: `antesDaGravacaoDaDevolucao` roda dentro da trava, depois das duas pernas e antes do INSERT da devolucao (os testes de corrida
// e da compensacao o usam: o gancho so sinaliza e segura; o gesto concorrente e disparado do contexto do teste).
// Etapa 377: `entreOsEstornosDoDesfazer` e `antesDaGravacaoDoDesfazer`, idem, no desfazer da devolucao.
const ganchos = { antesDaGravacao: null, depoisDaGravacao: null, antesDaGravacaoDaDevolucao: null, entreOsEstornosDoDesfazer: null, antesDaGravacaoDoDesfazer: null };

const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });

/** RN-178.01: as tres marcas de EPI que existem hoje. `m` = alias do material, `tm` = alias do tipo (LEFT JOIN). */
function ehEpiSql(m = 'm', tm = 'tm') {
  return `(COALESCE(${tm}.is_epi, 0) = 1 OR LOWER(TRIM(COALESCE(${m}.tipo_material, ''))) = 'epi'
    OR LOWER(TRIM(COALESCE(${m}.categoria, ''))) = 'epis')`;
}

function dataBr(iso) {
  const [a, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/**
 * Os campos do registro que entram no `registro_sha256` — o MESMO montador na gravacao e na verificacao (a ida e volta pelo
 * SQLite nao muda o hash: texto ou null, numero por `Number`, quantidade por `Q.qtd`). `entrega` e `ev` sao as linhas (ou o
 * que vai virar as linhas). O `id` das duas e o `contexto_id` ficam FORA (nao existem antes do INSERT); o `numero` (UNIQUE)
 * amarra a evidencia a entrega.
 */
function camposDoRegistro(entrega, ev) {
  const { texto, numero } = evidencia;
  return {
    contexto: texto(ev.contexto),
    numero: texto(entrega.numero),
    colaborador_id: numero(entrega.colaborador_id),
    colaborador_nome: texto(entrega.colaborador_nome),
    matricula: texto(entrega.matricula),
    setor: texto(entrega.setor),
    material_id: numero(entrega.material_id),
    material_codigo: texto(entrega.material_codigo),
    material_nome: texto(entrega.material_nome),
    ca_numero: texto(entrega.ca_numero),
    ca_validade: texto(entrega.ca_validade),
    quantidade: Q.qtd(Number(entrega.quantidade)),
    tamanho: texto(entrega.tamanho),
    motivo: texto(entrega.motivo),
    observacao: texto(entrega.observacao),
    movimentacao_id: numero(entrega.movimentacao_id),
    entregue_por: numero(entrega.entregue_por),
    entregue_por_nome: texto(entrega.entregue_por_nome),
    criado_em: texto(entrega.criado_em),
    chave_idempotencia: texto(entrega.chave_idempotencia), // Fase 5 (M2)
    // Etapa 361 (RN-361.03, B1784): os dias de uso gravados na entrega entram no lacre SO quando preenchidos — a entrega sem dias (todas as
    // anteriores a 361) tem o registro de antes, sem a chave, e continua verificando integra.
    ...(entrega.dias_uso === null || entrega.dias_uso === undefined ? {} : { dias_uso: numero(entrega.dias_uso) }),
    evidencia: {
      colaborador_id: numero(ev.colaborador_id),
      colaborador_nome: texto(ev.colaborador_nome),
      matricula: texto(ev.matricula),
      cpf: texto(ev.cpf),
      arquivo: texto(ev.arquivo),
      arquivo_sha256: texto(ev.arquivo_sha256),
      criado_por: numero(ev.criado_por),
      criado_por_nome: texto(ev.criado_por_nome),
      criado_em: texto(ev.criado_em),
      // Fase 5 (critico 1): o elo da cadeia dentro do HMAC — mudar a posicao ou o elo de uma evidencia muda o registro dela.
      sequencia: numero(ev.sequencia),
      hash_anterior: texto(ev.hash_anterior),
      // Fase 5 (importante 4): a identificacao do colaborador e de onde veio a assinatura.
      confirmado_por_matricula: numero(ev.confirmado_por_matricula),
      ip: texto(ev.ip),
      user_agent: texto(ev.user_agent),
    },
  };
}

/** `db.execEmTransacao` (sqliteConcurrency, producao). O harness usa a conexao crua: mesma semantica, num `exec` so. */
function execEmTransacao(db, corpo) {
  if (typeof db.execEmTransacao === 'function') return db.execEmTransacao(corpo);
  return new Promise((resolve, reject) => {
    db.exec(`BEGIN IMMEDIATE;\n${corpo}\nCOMMIT;`, (err) => {
      if (!err) return resolve();
      db.exec('ROLLBACK;', () => reject(err));
    });
  });
}

function validarOpcionais({ tamanho, motivo, observacao }) {
  const t = evidencia.textoLimpo(tamanho);
  if (t !== null && t.length > 20) throw erro('Tamanho deve ter no máximo 20 caracteres');
  const mo = evidencia.textoLimpo(motivo);
  if (mo !== null && !MOTIVOS.includes(mo)) throw erro('Motivo inválido');
  const o = evidencia.textoLimpo(observacao);
  if (o !== null && o.length > 500) throw erro('Observação deve ter no máximo 500 caracteres');
  return { tamanho: t, motivo: mo, observacao: o };
}

function quantidadeInteira(q) {
  const n = typeof q === 'string' ? (q.trim() === '' ? NaN : Number(q)) : (typeof q === 'number' ? q : NaN);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) throw erro('Quantidade de EPI deve ser inteira');
  return n;
}

async function materialEpi(db, materialId) {
  if (materialId === undefined || materialId === null || String(materialId).trim() === '') {
    throw erro('O EPI é obrigatório');
  }
  const id = Number(materialId);
  const m = Number.isInteger(id) && id > 0 ? await dbGet(db, `SELECT m.id, m.codigo, m.nome, m.ca_numero, m.ca_validade, m.epi_dias_uso,
      m.controle_serie, m.controle_lote, ${ehEpiSql()} AS is_epi
    FROM materiais_almoxarifado m LEFT JOIN tipos_material_almoxarifado tm ON tm.id = m.tipo_material_id
    WHERE m.id = ?`, [id]) : null;
  if (!m) throw erro(`Material #${materialId ?? ''} não encontrado`);
  if (!m.is_epi) throw erro(`Material ${m.codigo} não é EPI`);
  // I3 (letra B, reversivel): a assinatura de uma entrega com serie/lote teria de dizer QUAL serie/lote — fica para depois.
  if (Number(m.controle_serie) === 1 || Number(m.controle_lote) === 1) {
    throw erro(`EPI ${m.codigo} com controle de série/lote não é suportado nesta etapa`);
  }
  const ca = evidencia.textoLimpo(m.ca_numero);
  if (!ca) throw erro(`EPI ${m.codigo} sem número de CA cadastrado`);
  const validade = evidencia.textoLimpo(m.ca_validade);
  // RN-178.04: vencido = anterior ao dia de Brasilia (no proprio dia ainda vale).
  if (validade && validade.slice(0, 10) < diaLocal.hojeLocalISO()) {
    throw erro(`O CA ${ca} do EPI ${m.codigo} venceu em ${dataBr(validade)}`);
  }
  return { ...m, ca_numero: ca, ca_validade: validade };
}

/**
 * A entrega ja gravada com esta chave, no formato do 201 + `reutilizada: true`, ou null. A mesma chave com outro colaborador, EPI
 * ou quantidade -> 409 (o front gera uma chave por tentativa; outra entrega com a mesma chave e engano do cliente).
 */
async function entregaDaChave(db, chave, { colaborador_id: colaboradorId, material_id: materialId, quantidade }) {
  const e = await dbGet(db, `SELECT e.id, e.numero, e.movimentacao_id, e.colaborador_id, e.material_id, e.quantidade,
      v.id AS evidencia_id, v.arquivo, v.arquivo_sha256, v.registro_sha256, v.criado_em
    FROM entregas_epi_almoxarifado e
    JOIN evidencias_assinatura_almoxarifado v ON v.contexto = ? AND v.contexto_id = e.id
    WHERE e.chave_idempotencia = ?`, [CONTEXTO, chave]);
  if (!e) return null;
  if (Number(e.colaborador_id) !== Number(colaboradorId) || Number(e.material_id) !== Number(materialId)
    || Q.qtd(Number(e.quantidade)) !== Q.qtd(Number(quantidade))) {
    throw erro('Chave de idempotência já usada em outra entrega', 409);
  }
  return {
    id: e.id,
    numero: e.numero,
    movimentacao_id: e.movimentacao_id,
    evidencia: {
      id: e.evidencia_id,
      arquivo_url: materialPhotoUrl(e.arquivo),
      arquivo_sha256: e.arquivo_sha256,
      registro_sha256: e.registro_sha256,
      criado_em: e.criado_em,
    },
    reutilizada: true,
  };
}

/**
 * Registra a entrega. `dados`: colaborador_id, material_id, quantidade, tamanho?, motivo?, observacao?. `arquivo`: o nome que o
 * multer gravou em `dir`. Lanca com `.status` e a mensagem literal do plano; a rota limpa o upload em toda saida != 201.
 */
async function registrarEntrega(db, user, dados, { arquivo, dir, segredo, ip = null, userAgent = null }) {
  // Fase 5: sem o segredo do HMAC nada sai do estoque (a recusa viria depois da saida, na compensacao).
  if (!segredo) throw erro('Segredo da evidência de assinatura não configurado', 500);
  if (!arquivo) throw erro('A assinatura do colaborador é obrigatória');
  const caminho = path.join(dir, path.basename(String(arquivo)));
  conferirPng(caminho);

  const quantidade = quantidadeInteira(dados.quantidade);
  // Fase 5 (M2): o reenvio da mesma tentativa (a resposta se perdeu no Wi-Fi) devolve a entrega ja gravada — ANTES de qualquer
  // outra conferencia (no ultimo item, o reenvio daria "saldo insuficiente" em vez da entrega que aconteceu).
  const chave = chaveIdempotencia(dados.chave_idempotencia);
  if (chave) {
    const ja = await entregaDaChave(db, chave, { colaborador_id: dados.colaborador_id, material_id: dados.material_id, quantidade });
    if (ja) return ja;
  }
  const opcionais = validarOpcionais(dados);
  const colab = await colaboradorAtivo(db, dados.colaborador_id);
  conferirMatricula(colab, dados.confirmacao_matricula);
  const material = await materialEpi(db, dados.material_id);

  const arquivoSha256 = evidencia.sha256Arquivo(caminho);
  if (!arquivoSha256) throw erro('A assinatura do colaborador é obrigatória');

  const numeroEntrega = gerarNumeroDocumento('EPI');
  const criadoEm = new Date().toISOString();
  const nome = evidencia.textoLimpo(colab.nome) || `#${colab.id}`;
  const matricula = evidencia.textoLimpo(colab.matricula);
  const autorNome = evidencia.textoLimpo(user && (user.nome || user.email));

  // 3. A saida pelo motor (ele pega a trava do material e recusa saldo insuficiente com a literal de sempre).
  const saida = await stockService.registrarMovimentacao(db, user, {
    material_id: material.id,
    tipo: 'SAIDA',
    quantidade,
    documento_vinculado: numeroEntrega,
    // Etapa 181 (Fase 5, I1): so o numero — o historico de movimentacoes e de qualquer usuario do modulo, e quem recebeu qual EPI
    // e da entrega (restrita a `entregar_epi`). Ate aqui era `Entrega de EPI a <nome> (<matricula>)`; essas linhas antigas sao
    // mascaradas na leitura (mascaraEntregaEpi.js). A justificativa nao entra no HMAC (camposDoRegistro leva o movimentacao_id).
    justificativa: `Entrega de EPI ${numeroEntrega}`,
  });
  const movimentacaoId = saida.id;

  const entrega = {
    numero: numeroEntrega,
    colaborador_id: colab.id,
    colaborador_nome: nome,
    matricula,
    setor: evidencia.textoLimpo(colab.setor),
    material_id: material.id,
    material_codigo: evidencia.textoLimpo(material.codigo),
    material_nome: evidencia.textoLimpo(material.nome),
    ca_numero: material.ca_numero,
    ca_validade: material.ca_validade,
    quantidade: Q.qtd(quantidade),
    tamanho: opcionais.tamanho,
    motivo: opcionais.motivo,
    observacao: opcionais.observacao,
    movimentacao_id: movimentacaoId,
    entregue_por: user && user.id != null ? Number(user.id) : null,
    entregue_por_nome: autorNome,
    criado_em: criadoEm,
    chave_idempotencia: chave,
    // Etapa 361 (RN-361.02, B1784): os dias de uso DO MOMENTO (o cadastro pode mudar depois; a ficha nao). Sem dias -> null.
    dias_uso: epiTroca.diasDoCadastro(material.epi_dias_uso),
  };
  const ev = {
    contexto: CONTEXTO,
    colaborador_id: colab.id,
    colaborador_nome: nome,
    matricula,
    cpf: evidencia.textoLimpo(colab.cpf),
    arquivo: path.basename(String(arquivo)),
    arquivo_sha256: arquivoSha256,
    criado_por: entrega.entregue_por,
    criado_por_nome: autorNome,
    criado_em: criadoEm,
    confirmado_por_matricula: 1,
    ip: evidencia.textoLimpo(ip),
    user_agent: (() => { const u = evidencia.textoLimpo(userAgent); return u === null ? null : u.slice(0, 300); })(),
  };
  let registroSha = null;

  /** Desfaz a saida (estorno de compensacao). Devolve null se desfez, ou o erro. `semDevolucaoViva`: com uma devolucao viva
   * citando a saida, o material ja voltou — estornar contaria em dobro, e a compensacao e recusada (Fase 5, P3). */
  const compensar = async () => {
    try {
      await stockService.cancelarMovimentacao(db, user, movimentacaoId,
        `Compensação: a entrega de EPI ${numeroEntrega} não foi gravada`, { compensacao: true, semDevolucaoViva: true });
      return null;
    } catch (eComp) {
      console.error(`[almoxarifado-epi] COMPENSACAO FALHOU: a saida ${movimentacaoId} (${numeroEntrega}) ficou sem entrega `
        + `— confira e estorne-a manualmente. Erro da compensacao: ${eComp.message}`);
      return eComp;
    }
  };
  /** O 500 de quando a saida NAO pode ser desfeita: diz que ela ficou, qual e, e preserva o PNG (a unica prova da assinatura). */
  const saidaFicou = (causa, eComp) => Object.assign(erro('Não foi possível gravar a entrega de EPI e a saída do estoque NÃO pôde '
    + `ser desfeita: a movimentação #${movimentacaoId} (${numeroEntrega}) ficou registrada sem evidência de entrega. A assinatura `
    + `foi preservada no servidor. Avise o administrador antes de entregar de novo. (${causa}; ${eComp.message})`, 500),
  { preservarArquivo: true });

  // 4. Entrega + evidencia numa transacao. A entrega so entra se a saida continua de pe (`cancelado = 0`): um estorno pelo
  // livro que ganhou a corrida antes da transacao (a recusa C2 so existe depois que a entrega existe) deixa a transacao sem
  // linha, e a evidencia so entra se a entrega entrou. Fase 5 (critico 1): na fila da cadeia — le a cabeca, poe o elo
  // (`sequencia`, `hash_anterior`) na evidencia, calcula o HMAC e grava, sem outra gravacao no meio.
  const L = evidencia.literalSql;
  const colsEntrega = Object.keys(entrega);

  try {
    if (typeof ganchos.antesDaGravacao === 'function') await ganchos.antesDaGravacao({ movimentacaoId, numero: numeroEntrega });
    await evidencia.naFilaDaCadeia(async () => {
      const cabeca = await evidencia.cabecaDaCadeia(db);
      ev.sequencia = cabeca ? cabeca.sequencia + 1 : 1;
      ev.hash_anterior = cabeca ? cabeca.registro_sha256 : null;
      registroSha = evidencia.registroHmac(camposDoRegistro(entrega, ev), segredo);
      const colsEv = Object.keys(ev);
      await execEmTransacao(db, `INSERT INTO entregas_epi_almoxarifado (${colsEntrega.join(', ')})
  SELECT ${colsEntrega.map((c) => L(entrega[c])).join(', ')}
  WHERE EXISTS (SELECT 1 FROM movimentacoes_almoxarifado WHERE id = ${L(movimentacaoId)} AND COALESCE(cancelado, 0) = 0)
    AND NOT EXISTS (SELECT 1 FROM devolucoes_material_almoxarifado d
      WHERE d.movimentacao_saida_id = ${L(movimentacaoId)} AND ${DEVOLUCAO_VIVA_SQL});
INSERT INTO evidencias_assinatura_almoxarifado (contexto_id, registro_sha256, ${colsEv.join(', ')})
  SELECT e.id, ${L(registroSha)}, ${colsEv.map((c) => L(ev[c])).join(', ')}
  FROM entregas_epi_almoxarifado e WHERE e.numero = ${L(numeroEntrega)};`);
    });
  } catch (e) {
    // 5. A compensacao: a saida volta. Fase 5 (importante 3, P4): so diz "desfeita" se desfez; senao, o 500 diz que a saida
    // FICOU, com o numero da movimentacao, e o PNG fica no disco (`preservarArquivo`).
    const eComp = await compensar();
    if (eComp) throw saidaFicou(e.message, eComp);
    // M2: o envio duplicado que perdeu a corrida no UNIQUE da chave (a saida dele ja foi desfeita) devolve a do vencedor.
    if (chave) {
      const ja = await entregaDaChave(db, chave, { colaborador_id: colab.id, material_id: material.id, quantidade });
      if (ja) return ja;
    }
    throw erro(`Não foi possível gravar a entrega de EPI — nada foi gravado: a saída do estoque foi desfeita. Pode tentar de novo. (${e.message})`, 500);
  }

  // Daqui em diante a transacao COMMITOU: se a entrega entrou, a evidencia aponta para o PNG — nenhum erro apaga o arquivo (M3).
  let gravada;
  try {
    gravada = await dbGet(db, `SELECT e.id, v.id AS evidencia_id FROM entregas_epi_almoxarifado e
      JOIN evidencias_assinatura_almoxarifado v ON v.contexto = ? AND v.contexto_id = e.id
      WHERE e.numero = ?`, [CONTEXTO, numeroEntrega]);
    if (gravada && typeof ganchos.depoisDaGravacao === 'function') {
      await ganchos.depoisDaGravacao({ movimentacaoId, numero: numeroEntrega });
    }
  } catch (e) {
    throw Object.assign(erro(`A entrega ${numeroEntrega} foi gravada, mas a resposta falhou (${e.message}) — `
      + 'confira a ficha do colaborador antes de entregar de novo.', 500), { preservarArquivo: true });
  }
  if (!gravada) {
    // A transacao nao gravou linha: a saida foi estornada (claim) ou ganhou uma devolucao viva (P3) no meio. M1: o 409 "nada
    // foi gravado" so quando o estorno CONCLUIU (`movimento_estorno_id` — o claim `cancelado = 1` e provisorio e volta a 0 se o
    // estorno falhar). Qualquer outro caso tenta a compensacao (que respeita a devolucao viva) e, nao conseguindo, diz que ficou.
    const mov = await dbGet(db, 'SELECT cancelado, movimento_estorno_id FROM movimentacoes_almoxarifado WHERE id = ?', [movimentacaoId]);
    if (mov && Number(mov.cancelado) === 1 && mov.movimento_estorno_id != null) {
      throw erro(`A saída da entrega ${numeroEntrega} foi estornada enquanto a entrega era gravada — nada foi gravado. `
        + 'Faça a entrega de novo.', 409);
    }
    const causa = 'a saída mudou enquanto a entrega era gravada (devolução ou estorno no meio)';
    const eComp = await compensar();
    if (eComp) throw saidaFicou(causa, eComp);
    throw erro(`A entrega ${numeroEntrega} não foi gravada — ${causa}; nada foi gravado: a saída do estoque foi desfeita. `
      + 'Faça a entrega de novo.', 409);
  }

  await registrarAuditoriaDoAto(db, {
    entidade: 'entrega_epi',
    entidade_id: gravada.id,
    acao: 'ENTREGA_EPI',
    usuario_id: user && user.id,
    usuario_nome: autorNome,
    dados_novos: {
      numero: numeroEntrega, colaborador_id: colab.id, material_id: material.id, quantidade, movimentacao_id: movimentacaoId,
      registro_sha256: registroSha,
    },
  });

  return {
    id: gravada.id,
    numero: numeroEntrega,
    movimentacao_id: movimentacaoId,
    evidencia: {
      id: gravada.evidencia_id,
      arquivo_url: materialPhotoUrl(ev.arquivo),
      arquivo_sha256: arquivoSha256,
      registro_sha256: registroSha,
      criado_em: criadoEm,
    },
  };
}

/**
 * Etapa 362 (RN-362.02 a .09; B1790 a B1795) — a devolucao de EPI: a entrega volta para a QUARENTENA, inteira ou em parte (Etapa 377,
 * RN-377.09 a .11, B1872). `dados.quantidade` ausente = tudo o que falta voltar; `dados.devolvido_antes` = quanto a tela dizia que ja tinha
 * voltado — se mudou, 409 (dois cliques juntos numa devolucao em parte registrariam duas).
 *
 * A ORDEM, toda dentro de UMA `naTravaDoMaterial` (o molde da devolucao comum para a Quarentena, Etapa 97 — entre as pernas, uma separacao
 * levaria o que a entrada acabou de creditar):
 *   1. relido dentro da secao quanto ja voltou: a entrega ja devolvida, ou menos por voltar do que o pedido -> 409 (nada se move; a segunda
 *      devolucao concorrente espera a trava e cai aqui);
 *   2. ENTRADA_DEVOLUCAO + BLOQUEIO da quantidade devolvida, `referencia` = o numero `DEVEPI-…` (reservado no motor, `daDevolucaoEpi`) —
 *      e por ela que o estorno recusa as pernas (B1794), sem depender da linha de baixo;
 *   3. a linha append-only por `INSERT … WHERE ja devolvido + esta <= entregue` — sem linha, ou com erro, a compensacao estorna as
 *      pernas que entraram (BLOQUEIO primeiro), AINDA dentro da secao: quem desfaz subtraindo o que acabou de creditar desfaz sob a trava.
 * O motor e o estorno chamados daqui pegam `naTravaDoMaterial` e passam direto (o mesmo contexto); nenhum recalculo de requisicao
 * (`comLockDosMateriais`) roda sem requisicao.
 */
/** O dia de Brasilia de um instante gravado, em dd/mm/aaaa. */
const diaBr = (instante) => dataBr(diaLocal.hojeLocalISO(new Date(instante)));

/** Etapa 377 (RN-377.10): a quantidade pedida — ausente = null (tudo o que falta); outra coisa que nao inteiro positivo -> 400. */
function quantidadeDaDevolucao(dados) {
  const q = dados ? dados.quantidade : undefined;
  if (q === undefined) return null;
  const n = typeof q === 'number' ? q : (typeof q === 'string' && q.trim() !== '' ? Number(q) : NaN);
  if (!Number.isInteger(n) || n <= 0) throw erro('A quantidade devolvida deve ser um número inteiro maior que zero');
  return n;
}

/** O material da devolucao (e do desfazer dela). A entrega nunca tem serie/lote (I3 da 178); ligado DEPOIS, pediria serie/lote na entrada (B1161). */
async function materialDaDevolucao(db, materialId) {
  const material = await dbGet(db, 'SELECT id, codigo, controle_serie, controle_lote FROM materiais_almoxarifado WHERE id = ?', [materialId]);
  if (!material) throw erro(`Material #${materialId} não encontrado`);
  if (Number(material.controle_serie) === 1 || Number(material.controle_lote) === 1) {
    throw erro(`EPI ${material.codigo} com controle de série/lote não é suportado nesta etapa`);
  }
  return material;
}

/** As duas pernas da devolucao no livro. O desfazer que falha no meio as refaz por aqui: a mesma referencia, os mesmos textos. */
const pernaDeEntrada = (db, user, comum) => stockService.registrarMovimentacao(db, user, {
  ...comum, tipo: 'ENTRADA_DEVOLUCAO', motivo: 'Devolução de EPI',
  // Etapa 181: so o numero da entrega — o historico e de qualquer usuario do modulo, quem recebeu e da ficha (`entregar_epi`).
  justificativa: `Devolução de EPI ${comum.documento_vinculado}`,
}, { daDevolucaoEpi: true });
const pernaDeBloqueio = (db, user, comum) => stockService.registrarMovimentacao(db, user, {
  ...comum, tipo: 'BLOQUEIO', motivo: 'Devolução de EPI para quarentena',
  justificativa: 'EPI devolvido em quarentena para inspeção',
}, { daDevolucaoEpi: true });

async function registrarDevolucao(db, user, entregaId, dados = {}) {
  const id = Number(entregaId);
  const naoEncontrada = () => erro(`Entrega de EPI #${entregaId} não encontrada`, 404);
  if (!Number.isInteger(id) || id <= 0) throw naoEncontrada();
  const observacao = evidencia.textoLimpo(dados && dados.observacao);
  if (observacao !== null && observacao.length > 500) throw erro('Observação deve ter no máximo 500 caracteres');
  const pedida = quantidadeDaDevolucao(dados);
  const entrega = await dbGet(db, 'SELECT * FROM entregas_epi_almoxarifado WHERE id = ?', [id]);
  if (!entrega) throw naoEncontrada();
  await materialDaDevolucao(db, entrega.material_id);

  const numero = gerarNumeroDocumento('DEVEPI');
  const autorNome = evidencia.textoLimpo(user && (user.nome || user.email));
  const entregue = Q.qtd(Number(entrega.quantidade));
  if (pedida !== null && pedida > entregue) throw erro(`A entrega ${entrega.numero} foi de ${entregue}: não dá para devolver ${pedida}`);
  let quantidade = null;
  let gravada = null;

  await trava.naTravaDoMaterial(entrega.material_id, async () => {
    const ja = await dbGet(db, `SELECT ${epiTroca.devolvidoSql()} AS quanto, ${epiTroca.DEVOLVIDO_EM_SQL} AS quando
      FROM entregas_epi_almoxarifado e WHERE e.id = ?`, [id]);
    const devolvido = Q.qtd(Number(ja.quanto));
    const falta = Q.qtd(entregue - devolvido);
    if (falta <= 0) throw erro(`A entrega ${entrega.numero} já foi devolvida em ${diaBr(ja.quando)}`, 409);
    const antes = dados && dados.devolvido_antes;
    if (antes !== undefined && antes !== null && Q.qtd(Number(antes)) !== devolvido) {
      throw erro(`A entrega ${entrega.numero} mudou: já voltaram ${devolvido}. Confira a ficha antes de devolver de novo`, 409);
    }
    if (pedida !== null && pedida > falta) {
      throw erro(`A entrega ${entrega.numero} foi de ${entregue} e já voltaram ${devolvido}: dá para devolver no máximo ${falta}`, 409);
    }
    quantidade = pedida === null ? falta : pedida;

    const comum = { material_id: entrega.material_id, quantidade, referencia: numero, documento_vinculado: entrega.numero };
    const entrada = await pernaDeEntrada(db, user, comum);
    let bloqueio = null;
    const devolvidoEm = new Date().toISOString();
    try {
      bloqueio = await pernaDeBloqueio(db, user, comum);
      if (typeof ganchos.antesDaGravacaoDaDevolucao === 'function') {
        await ganchos.antesDaGravacaoDaDevolucao({ entregaId: id, numero, movimentacaoEntradaId: entrada.id, movimentacaoBloqueioId: bloqueio.id });
      }
      const linha = {
        numero, entrega_id: id, entrega_numero: entrega.numero, colaborador_id: entrega.colaborador_id, material_id: entrega.material_id,
        quantidade, movimentacao_entrada_id: entrada.id, movimentacao_bloqueio_id: bloqueio.id, observacao,
        devolvido_por: user && user.id != null ? Number(user.id) : null, devolvido_por_nome: autorNome, devolvido_em: devolvidoEm,
      };
      const cols = Object.keys(linha);
      const r = await dbRun(db, `INSERT INTO devolucoes_epi_almoxarifado (${cols.join(', ')})
        SELECT ${cols.map(() => '?').join(', ')}
        WHERE ${epiTroca.devolvidoSql('?')} + ? <= ? + 0.000001`, [...cols.map((c) => linha[c]), id, quantidade, entregue]);
      if (!r.changes) throw erro(`A entrega ${entrega.numero} foi devolvida enquanto esta devolução era gravada`, 409);
      gravada = { id: r.lastID, ...linha };
    } catch (e) {
      // A compensacao (RN-362.08): as pernas que entraram voltam, BLOQUEIO primeiro (o estorno do bloqueio solta; o da entrada debita).
      const desfazer = [bloqueio, entrada].filter(Boolean);
      try {
        for (const mov of desfazer) {
          await stockService.cancelarMovimentacao(db, user, mov.id,
            `Compensação: a devolução de EPI ${numero} não foi gravada`, { compensacao: true });
        }
      } catch (eComp) {
        console.error(`[almoxarifado-epi] COMPENSACAO DA DEVOLUCAO FALHOU: ${numero} (entrega ${entrega.numero}) — confira as movimentacoes `
          + `com a referencia ${numero}. Erro: ${eComp.message}`);
        throw erro(`Não foi possível gravar a devolução de EPI e o estoque NÃO pôde ser desfeito: as movimentações ${numero} ficaram `
          + `registradas sem a devolução. Avise o administrador antes de devolver de novo. (${e.message}; ${eComp.message})`, 500);
      }
      if (e.status === 409) throw e;
      throw erro('Não foi possível gravar a devolução de EPI — nada foi gravado: o EPI voltou a constar como entregue. '
        + `Pode tentar de novo. (${e.message})`, 500);
    }
  });

  await registrarAuditoriaDoAto(db, {
    entidade: 'entrega_epi',
    entidade_id: id,
    acao: 'DEVOLUCAO_EPI',
    usuario_id: user && user.id,
    usuario_nome: autorNome,
    dados_novos: {
      numero, entrega_numero: entrega.numero, quantidade,
      movimentacao_entrada_id: gravada.movimentacao_entrada_id, movimentacao_bloqueio_id: gravada.movimentacao_bloqueio_id,
    },
  });
  return {
    id: gravada.id,
    numero,
    entrega_id: id,
    entrega_numero: entrega.numero,
    quantidade,
    devolvido_em: gravada.devolvido_em,
    movimentacao_entrada_id: gravada.movimentacao_entrada_id,
    movimentacao_bloqueio_id: gravada.movimentacao_bloqueio_id,
  };
}

/**
 * Etapa 377 (RN-377.13 a .16; B1874 a B1876) — desfazer uma devolucao registrada por engano: o EPI sai da Quarentena e do estoque e volta a
 * constar com o colaborador. A devolucao fica gravada; o desfazer e outra linha (motivo, quem e quando), numa tabela so de inclusao.
 *
 * Toda dentro de UMA `naTravaDoMaterial` (entre um estorno e o outro a peca esta livre — sem a trava, uma saida a levaria):
 *   1. relida na secao: ja desfeita -> 409; houve desbloqueio do EPI depois da devolucao -> 409. O material e fungivel e o bloqueado e um total
 *      do material: com outro bloqueio de pe, a conta fecharia e o desfazer tiraria do estoque a peca errada. O caminho e estornar o
 *      desbloqueio em Movimentacoes. A liberacao por nao conformidade nao conta (ela so solta o que a inspecao reprovou);
 *   2. estorna o BLOQUEIO e depois a ENTRADA (nessa ordem: bloqueada, a entrada nao teria livre para sair), as vivas da referencia DEVEPI-;
 *   3. grava a linha. Falhou em 2 ou 3 -> refaz as pernas ja estornadas (ENTRADA, BLOQUEIO), ainda na secao. Por isso as pernas se acham pela
 *      referencia, nao pelos ids da linha da devolucao: as refeitas tem outros ids.
 */
async function desfazerDevolucao(db, user, devolucaoId, dados = {}) {
  const id = Number(devolucaoId);
  const motivo = typeof (dados && dados.motivo) === 'string' ? evidencia.textoLimpo(dados.motivo) : null;
  if (!motivo) throw erro('Informe o motivo para desfazer a devolução');
  if (motivo.length > 500) throw erro('O motivo deve ter no máximo 500 caracteres');
  const dev = Number.isInteger(id) && id > 0
    ? await dbGet(db, 'SELECT * FROM devolucoes_epi_almoxarifado WHERE id = ?', [id]) : null;
  if (!dev) throw erro(`Devolução de EPI #${devolucaoId} não encontrada`, 404);
  const material = await materialDaDevolucao(db, dev.material_id);
  const autorNome = evidencia.textoLimpo(user && (user.nome || user.email));
  const quantidade = Q.qtd(Number(dev.quantidade));
  let gravado = null;

  await trava.naTravaDoMaterial(dev.material_id, async () => {
    const ja = await dbGet(db, 'SELECT desfeito_em FROM desfazimentos_devolucao_epi_almoxarifado WHERE devolucao_id = ?', [id]);
    if (ja) throw erro(`A devolução ${dev.numero} já foi desfeita em ${diaBr(ja.desfeito_em)}`, 409);

    const pernas = await dbAll(db, `SELECT id, tipo FROM movimentacoes_almoxarifado WHERE referencia = ? AND material_id = ?
      AND tipo IN ('ENTRADA_DEVOLUCAO', 'BLOQUEIO') AND COALESCE(cancelado, 0) = 0`, [dev.numero, dev.material_id]);
    const entrada = pernas.find((p) => p.tipo === 'ENTRADA_DEVOLUCAO');
    const bloqueio = pernas.find((p) => p.tipo === 'BLOQUEIO');
    const naoDa = (porque) => erro(`Não dá para desfazer a devolução ${dev.numero}: ${porque}`, 409);
    if (!entrada || !bloqueio) throw naoDa('os lançamentos dela no estoque não foram encontrados. Avise o administrador do sistema');
    const solto = await dbGet(db, `SELECT 1 AS v FROM movimentacoes_almoxarifado mv WHERE mv.material_id = ? AND mv.tipo = 'DESBLOQUEIO'
      AND mv.id > ? AND COALESCE(mv.motivo, '') <> ? AND NOT ${estornoConcluidoSql('mv')} LIMIT 1`,
    [dev.material_id, dev.movimentacao_bloqueio_id, stockService.MOTIVO_LIBERACAO_NC]);
    if (solto) {
      throw naoDa(`o EPI ${material.codigo} teve desbloqueio depois dela e a peça pode já ter sido usada. `
        + 'Se o desbloqueio foi engano, estorne-o em Movimentações e tente de novo');
    }
    // Com a caixa de separacao ou um ajuste por cima, o livre pode estar negativo: a entrada nao sairia e o bloqueio nao caberia de volta.
    const livre = await dbGet(db, `SELECT ${livreDeCaixaSql()} AS n FROM materiais_almoxarifado WHERE id = ?`, [dev.material_id]);
    if (Q.qtd(Number(livre && livre.n) || 0) < 0) {
      throw naoDa(`o estoque do EPI ${material.codigo} não cobre mais as ${quantidade} peças devolvidas. Confira o saldo em Movimentações`);
    }

    const opcoes = { desfazDevolucaoEpi: true };
    const porque = `Devolução de EPI ${dev.numero} desfeita: ${motivo}`;
    let bloqueioFora = false; let entradaFora = false;
    try {
      await stockService.cancelarMovimentacao(db, user, bloqueio.id, porque, opcoes);
      bloqueioFora = true;
      if (typeof ganchos.entreOsEstornosDoDesfazer === 'function') await ganchos.entreOsEstornosDoDesfazer({ devolucaoId: id });
      await stockService.cancelarMovimentacao(db, user, entrada.id, porque, opcoes);
      entradaFora = true;
      if (typeof ganchos.antesDaGravacaoDoDesfazer === 'function') await ganchos.antesDaGravacaoDoDesfazer({ devolucaoId: id });
      const linha = {
        devolucao_id: id, devolucao_numero: dev.numero, entrega_id: dev.entrega_id, quantidade, motivo,
        desfeito_por: user && user.id != null ? Number(user.id) : null, desfeito_por_nome: autorNome, desfeito_em: new Date().toISOString(),
      };
      const cols = Object.keys(linha);
      const r = await dbRun(db, `INSERT INTO desfazimentos_devolucao_epi_almoxarifado (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
        cols.map((c) => linha[c]));
      gravado = { id: r.lastID, ...linha };
    } catch (e) {
      if (!bloqueioFora) throw e; // nada saiu do lugar: a recusa do motor vale como veio (material inativo)
      const comum = { material_id: dev.material_id, quantidade, referencia: dev.numero, documento_vinculado: dev.entrega_numero };
      try {
        if (entradaFora) await pernaDeEntrada(db, user, comum);
        await pernaDeBloqueio(db, user, comum);
      } catch (eComp) {
        console.error(`[almoxarifado-epi] COMPENSACAO DO DESFAZER FALHOU: ${dev.numero} — confira as movimentacoes com essa referencia. Erro: ${eComp.message}`);
        throw erro(`Não foi possível desfazer a devolução ${dev.numero} e o estoque NÃO pôde voltar ao que era. Avise o administrador antes de `
          + `tentar de novo. (${e.message}; ${eComp.message})`, 500);
      }
      throw erro('Não foi possível desfazer a devolução de EPI: nada mudou, a devolução continua valendo e o EPI continua na Quarentena. '
        + `Pode tentar de novo. (${e.message})`, 500);
    }
  });

  await registrarAuditoriaDoAto(db, {
    entidade: 'entrega_epi',
    entidade_id: dev.entrega_id,
    acao: 'DESFAZER_DEVOLUCAO_EPI',
    usuario_id: user && user.id,
    usuario_nome: autorNome,
    justificativa: motivo,
    dados_novos: { numero: dev.numero, entrega_numero: dev.entrega_numero, quantidade },
  });
  return gravado;
}

const COLUNAS_LISTA = `e.id, e.numero, e.criado_em, e.colaborador_id, e.colaborador_nome, e.matricula, e.material_id,
  e.material_codigo, e.material_nome, e.ca_numero, e.ca_validade, e.quantidade, e.tamanho, e.motivo, e.entregue_por_nome`;

/**
 * Os filtros das entregas (alias `e`): `colaborador_id`, `material_id` e `de`/`ate` em dias de Brasilia (AAAA-MM-DD; dia em
 * outro formato e ignorado). Fonte unica de `listarEntregas` e do relatorio `epi-colaborador` (Etapa 181, I1) — o relatorio e a
 * tela de EPI nao podem discordar sobre o que e "entregue em 21/10".
 */
function filtroDasEntregas(filtros = {}) {
  const where = [];
  const params = [];
  if (filtros.colaborador_id) { where.push('e.colaborador_id = ?'); params.push(Number(filtros.colaborador_id)); }
  if (filtros.material_id) { where.push('e.material_id = ?'); params.push(Number(filtros.material_id)); }
  const dia = /^\d{4}-\d{2}-\d{2}$/;
  if (filtros.de && dia.test(String(filtros.de))) {
    where.push('DATE(e.criado_em, ?) >= ?'); params.push(diaLocal.modificadorDoFuso(), String(filtros.de));
  }
  if (filtros.ate && dia.test(String(filtros.ate))) {
    where.push('DATE(e.criado_em, ?) <= ?'); params.push(diaLocal.modificadorDoFuso(), String(filtros.ate));
  }
  // Etapa 363 (RN-363.02, B1799): a situacao pela MESMA condicao do alerta de troca (epiTroca, Etapa 362) — com o colaborador = nenhuma
  // devolucao da entrega; devolvida = o contrario. Outro valor e ignorado (a mesma regua do dia invalido).
  if (filtros.situacao === 'COM_O_COLABORADOR') where.push(epiTroca.AINDA_COM_O_COLABORADOR_SQL);
  else if (filtros.situacao === 'DEVOLVIDA') where.push(`NOT (${epiTroca.AINDA_COM_O_COLABORADOR_SQL})`);
  return { where, params };
}

const COLUNAS_DEVOLVIDO = `${epiTroca.devolvidoSql()} AS quantidade_devolvida, ${epiTroca.DEVOLVIDO_EM_SQL} AS devolvido_em`;

/** GET /epi/entregas — filtros opcionais (`filtroDasEntregas`). Mais recentes primeiro. */
async function listarEntregas(db, filtros = {}) {
  const { where, params } = filtroDasEntregas(filtros);
  // Etapa 363 (RN-363.01, B1798): o instante da devolucao so aqui — COLUNAS_LISTA e da ficha tambem, que ja faz o LEFT JOIN dela.
  // Etapa 377 (RN-377.12): quanto voltou e a data da ultima volta por subconsulta — com varias devolucoes, o JOIN repetiria a entrega.
  return dbAll(db, `SELECT ${COLUNAS_LISTA}, ${COLUNAS_DEVOLVIDO} FROM entregas_epi_almoxarifado e
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY e.criado_em DESC, e.id DESC`, params);
}

/**
 * RN-178.09 — a ficha de EPI do colaborador. O cadastro manda; excluido o colaborador (I2, sem FK), o snapshot da entrega mais
 * recente (nome, matricula, setor) e o CPF da evidencia. CPF so mascarado. Sem cadastro e sem entrega -> 404.
 */
async function fichaDoColaborador(db, colaboradorId) {
  const id = Number(colaboradorId);
  const naoEncontrado = () => erro(`Colaborador #${colaboradorId} não encontrado`, 404);
  if (!Number.isInteger(id) || id <= 0) throw naoEncontrado();
  const entregas = await dbAll(db, `SELECT ${COLUNAS_LISTA}, v.arquivo, v.registro_sha256, v.cpf AS cpf_snapshot, e.setor AS setor_snapshot,
    v.confirmado_por_matricula, v.user_agent, e.dias_uso, ${COLUNAS_DEVOLVIDO}
    FROM entregas_epi_almoxarifado e
    LEFT JOIN evidencias_assinatura_almoxarifado v ON v.contexto = ? AND v.contexto_id = e.id
    WHERE e.colaborador_id = ? ORDER BY e.criado_em DESC, e.id DESC`, [CONTEXTO, id]);
  // Etapa 377 (RN-377.09, RN-377.14): cada devolucao da entrega, a desfeita com o motivo — a ficha mostra as duas coisas.
  const devolucoes = await dbAll(db, `SELECT dv.id, dv.entrega_id, dv.numero, dv.quantidade, dv.devolvido_em, dv.devolvido_por_nome,
      x.desfeito_em AS desfeita_em, x.desfeito_por_nome AS desfeita_por_nome, x.motivo AS desfeita_motivo
    FROM devolucoes_epi_almoxarifado dv LEFT JOIN desfazimentos_devolucao_epi_almoxarifado x ON x.devolucao_id = dv.id
    WHERE dv.entrega_id IN (SELECT id FROM entregas_epi_almoxarifado WHERE colaborador_id = ?) ORDER BY dv.id`, [id]);
  const cadastro = await dbGet(db, 'SELECT id, nome, matricula, setor, cpf FROM colaboradores WHERE id = ?', [id]);
  if (!cadastro && entregas.length === 0) throw naoEncontrado();
  const snap = entregas[0];
  const colaborador = cadastro
    ? { id, nome: cadastro.nome, matricula: cadastro.matricula ?? null, setor: cadastro.setor ?? null,
      cpf_mascarado: evidencia.mascararCpf(cadastro.cpf), excluido: false }
    : { id, nome: snap.colaborador_nome, matricula: snap.matricula ?? null, setor: snap.setor_snapshot ?? null,
      cpf_mascarado: evidencia.mascararCpf(snap.cpf_snapshot), excluido: true };
  return {
    colaborador,
    entregas: entregas.map(({ arquivo, cpf_snapshot: _c, setor_snapshot: _s, ...linha }) => ({
      ...linha,
      arquivo_url: arquivo ? materialPhotoUrl(arquivo) : null,
      // Etapa 183 (RN-183.01): a confirmacao e o aparelho da EVIDENCIA do ato (no HMAC). O ip fica fora (RN-183.02, B1202).
      confirmado_por_matricula: linha.confirmado_por_matricula == null ? null : Number(linha.confirmado_por_matricula),
      user_agent: linha.user_agent ?? null,
      // Etapa 361 (RN-361.04): os dias gravados na entrega e a data de troca (dia de Brasilia da entrega + dias); sem dias, os dois null.
      dias_uso: linha.dias_uso == null ? null : Number(linha.dias_uso),
      data_troca: epiTroca.dataDeTroca(linha.criado_em, linha.dias_uso),
      // Etapa 362 (RN-362.04, B1796): o instante da ultima devolucao que vale; nenhuma -> null. Etapa 377: so `quantidade_devolvida` igual a
      // `quantidade` quer dizer que voltou tudo.
      devolvido_em: linha.devolvido_em ?? null,
      devolucoes: devolucoes.filter((d) => d.entrega_id === linha.id).map(({ entrega_id: _e, ...d }) => d),
    })),
  };
}

/**
 * RN-178.08 — relê o arquivo e a linha, recalcula o hash do arquivo e o HMAC do registro; desde a Fase 5 confere tambem o elo
 * com a evidencia anterior e a posterior ('registro anterior apagado', 'elo com o anterior quebrado', 'registro posterior
 * apagado', 'elo com o posterior quebrado'; 'fora da cadeia' so em base de dev anterior a Fase 5). A cauda apagada so a
 * cadeia inteira ve (`verificarCadeia`).
 */
async function verificarEntrega(db, entregaId, { dir, segredo }) {
  const entrega = await dbGet(db, 'SELECT * FROM entregas_epi_almoxarifado WHERE id = ?', [entregaId]);
  if (!entrega) throw erro(`Entrega de EPI #${entregaId} não encontrada`, 404);
  const ev = await dbGet(db, 'SELECT * FROM evidencias_assinatura_almoxarifado WHERE contexto = ? AND contexto_id = ?',
    [CONTEXTO, entrega.id]);
  if (!ev) return { integro: false, motivo: 'registro alterado' };
  const r = evidencia.verificar({
    dir,
    arquivo: ev.arquivo,
    arquivoSha256: ev.arquivo_sha256,
    campos: camposDoRegistro(entrega, ev),
    registroSha256Gravado: ev.registro_sha256,
    segredo,
  });
  if (!r.integro) return r;
  const elo = await evidencia.conferirElos(db, ev);
  return elo ? { integro: false, motivo: elo } : { integro: true };
}

/**
 * Fase 5 da 178 — os controles que so o contexto do EPI ve, alem da cadeia: a entrega cuja evidencia sumiu ('entrega sem
 * evidência', com o numero) e a entrega apagada no fim da tabela (sqlite_sequence). Desde a Etapa 180 (RN-180.01, I2) eles e o
 * montador vivem no REGISTRO DE CONTEXTOS da evidencia — a cadeia e verificada por `evidencia.verificarCadeia` com todos os
 * contextos registrados (antes, este servico devolvia null para qualquer outro contexto, que virava "registro alterado").
 */
evidencia.registrarContexto(CONTEXTO, {
  montador: async (db) => {
    const entregaPorId = new Map((await dbAll(db, 'SELECT * FROM entregas_epi_almoxarifado')).map((e) => [e.id, e]));
    return async (ev) => {
      const entrega = entregaPorId.get(Number(ev.contexto_id));
      return entrega ? camposDoRegistro(entrega, ev) : null;
    };
  },
  extras: async (db, problemasAteAqui) => {
    const out = [];
    const semEvidencia = await dbAll(db, `SELECT e.numero FROM entregas_epi_almoxarifado e
      WHERE NOT EXISTS (SELECT 1 FROM evidencias_assinatura_almoxarifado v WHERE v.contexto = ? AND v.contexto_id = e.id)
      ORDER BY e.id`, [CONTEXTO]);
    for (const { numero } of semEvidencia) {
      out.push({ sequencia: null, evidencia_id: null, numero, motivo: 'entrega sem evidência' });
    }
    const maior = await dbGet(db, 'SELECT MAX(id) AS m FROM entregas_epi_almoxarifado');
    const autoinc = await dbGet(db, "SELECT seq FROM sqlite_sequence WHERE name = 'entregas_epi_almoxarifado'");
    if (autoinc && Number(autoinc.seq) > Number((maior && maior.m) || 0)
      && !problemasAteAqui.some((p) => p.motivo === 'registro apagado no fim da cadeia')) {
      out.push({ sequencia: null, evidencia_id: null, numero: null, motivo: 'registro apagado no fim da cadeia' });
    }
    return out;
  },
});

/** `GET /evidencias/cadeia/verificar` (e o apelido `/epi/cadeia/verificar`): a cadeia inteira, todos os contextos registrados. */
async function verificarCadeia(db, { dir, segredo }) {
  return evidencia.verificarCadeia(db, { dir, segredo });
}

/** RN-178.10 — so os ativos, sem CPF e sem salario. */
async function listarColaboradoresAtivos(db) {
  return dbAll(db, `SELECT id, nome, matricula, setor FROM colaboradores
    WHERE LOWER(TRIM(COALESCE(status, ''))) = 'ativo' ORDER BY nome COLLATE NOCASE, id`);
}

module.exports = {
  CONTEXTO, MOTIVOS, ganchos, ehEpiSql, camposDoRegistro,
  registrarEntrega, registrarDevolucao, desfazerDevolucao, listarEntregas, filtroDasEntregas, fichaDoColaborador, verificarEntrega, verificarCadeia, listarColaboradoresAtivos,
};
