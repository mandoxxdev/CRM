/**
 * Etapa 290 (C563, RN-290.01..05) — gravar as especificacoes tecnicas de um item da OS.
 *
 * A tela de detalhes da OS (`OSDetalhesForm`) deixava editar as especificacoes e o SALVAR ALTERACOES so mostrava sucesso. O lugar de
 * gravar ja existia: `os_itens.observacoes` e um JSON `{ codigo_produto, especificacoes_tecnicas, descritivo_original }` (gravado pela
 * criacao da OS no Comercial), que a tela le (com prioridade sobre as do produto) e o PDF da OS usa no lugar das do produto.
 *
 * Grava so a chave `especificacoes_tecnicas` (B1689: o conjunto inteiro que a tela mostra); as outras chaves do JSON ficam como estavam.
 * Sem transacao: a gravacao confere no proprio comando que `observacoes` nao mudou desde a leitura (`observacoes IS ?`) — se mudou, 409.
 * Plano: docs/superpowers/plans/2026-12-01-crm-etapa290-os-detalhes-e-lembrete-no-calendario.md
 */

const MSG_INVALIDO = 'Especificações inválidas: envie um objeto com textos ou números.';
const MSG_NAO_ACHADO = 'Item não encontrado nesta OS';
const MSG_OBS_FORMATO = 'As observações deste item não estão no formato esperado; as especificações não foram salvas.';
const MSG_CONCORRENTE = 'O item foi alterado ao mesmo tempo por outra pessoa. Recarregue a tela e salve de novo.';
const MSG_OK = 'Especificações salvas';

function objetoSimples(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
}

// RN-290.03: um objeto de chave (texto nao vazio) -> texto, numero finito, sim/nao ou nulo.
function validarEspecificacoes(corpo) {
  const especs = corpo && corpo.especificacoes_tecnicas;
  if (!objetoSimples(especs)) return { erro: MSG_INVALIDO };
  for (const [chave, valor] of Object.entries(especs)) {
    if (!String(chave).trim()) return { erro: MSG_INVALIDO };
    const tipo = typeof valor;
    const ok = valor === null || tipo === 'string' || tipo === 'boolean' || (tipo === 'number' && Number.isFinite(valor));
    if (!ok) return { erro: MSG_INVALIDO };
  }
  // observacoes_lidas (opcional): o texto de observacoes que a tela carregou — texto ou nulo
  const temLidas = Object.prototype.hasOwnProperty.call(corpo, 'observacoes_lidas');
  const lidas = temLidas ? corpo.observacoes_lidas : undefined;
  if (temLidas && lidas !== null && typeof lidas !== 'string') return { erro: MSG_INVALIDO };
  return { especificacoes: especs, temLidas, lidas };
}

// RN-290.01/04: o JSON de observacoes com a chave nova; o resto como estava. Texto que nao e objeto JSON -> conflito.
function mesclarNasObservacoes(observacoesAtual, especificacoes) {
  let base = {};
  if (observacoesAtual !== null && observacoesAtual !== undefined && String(observacoesAtual).trim() !== '') {
    let lido;
    try { lido = JSON.parse(observacoesAtual); } catch (e) { return { conflito: true }; }
    if (!objetoSimples(lido)) return { conflito: true };
    base = lido;
  }
  return { texto: JSON.stringify({ ...base, especificacoes_tecnicas: especificacoes }) };
}

function jaGravado(observacoesAtual, especificacoes) {
  try {
    const lido = JSON.parse(observacoesAtual);
    return objetoSimples(lido) && JSON.stringify(lido.especificacoes_tecnicas) === JSON.stringify(especificacoes);
  } catch (e) {
    return false;
  }
}

const dbGet =(db, sql, p) => new Promise((res, rej) => db.get(sql, p, (e, r) => (e ? rej(e) : res(r))));
const dbRun = (db, sql, p) => new Promise((res, rej) => db.run(sql, p, function feito(e) { if (e) rej(e); else res(this); }));

/**
 * Devolve `{ status, body }`. `ganchoAposLer` existe so para o teste da gravacao concorrente (RN-290.05).
 */
async function gravarEspecificacoesDoItem({ db, osId, itemId, corpo, ganchoAposLer }) {
  const v = validarEspecificacoes(corpo);
  if (v.erro) return { status: 400, body: { error: v.erro } };
  const item = await dbGet(db, 'SELECT id, observacoes FROM os_itens WHERE id = ? AND os_id = ?', [itemId, osId]);
  if (!item) return { status: 404, body: { error: MSG_NAO_ACHADO } };
  // RN-290.05 (Fase 2 I1): a tela manda o texto de observacoes que ela carregou; se o item mudou desde entao (outra pessoa salvou), 409 —
  // sem isso a segunda gravacao, que leva o conjunto inteiro, apagaria em silencio a primeira.
  if (v.temLidas && (item.observacoes === undefined ? null : item.observacoes) !== v.lidas) {
    // Fase 5 (achado 3): o mesmo pedido repetido (a camada de comunicacao da tela repete uma vez depois de erro de rede, e a 1a pode ter
    // gravado) nao e "outra pessoa" — o gravado ja e o que foi mandado: 200 sem gravar de novo, com o texto atual como base.
    if (jaGravado(item.observacoes, v.especificacoes)) {
      return { status: 200, body: { message: MSG_OK, especificacoes_tecnicas: v.especificacoes, observacoes: item.observacoes } };
    }
    return { status: 409, body: { error: MSG_CONCORRENTE } };
  }
  const m = mesclarNasObservacoes(item.observacoes, v.especificacoes);
  if (m.conflito) return { status: 409, body: { error: MSG_OBS_FORMATO } };
  if (ganchoAposLer) await ganchoAposLer();
  const r = await dbRun(db,
    'UPDATE os_itens SET observacoes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND os_id = ? AND observacoes IS ?',
    [m.texto, item.id, osId, item.observacoes]);
  if (r.changes === 0) {
    const ainda = await dbGet(db, 'SELECT id FROM os_itens WHERE id = ? AND os_id = ?', [item.id, osId]);
    if (!ainda) return { status: 404, body: { error: MSG_NAO_ACHADO } };
    return { status: 409, body: { error: MSG_CONCORRENTE } };
  }
  return { status: 200, body: { message: MSG_OK, especificacoes_tecnicas: v.especificacoes, observacoes: m.texto } };
}

module.exports = {
  gravarEspecificacoesDoItem, validarEspecificacoes, mesclarNasObservacoes,
  MSG_INVALIDO, MSG_NAO_ACHADO, MSG_OBS_FORMATO, MSG_CONCORRENTE, MSG_OK,
};
