/**
 * Fabrica 1 (Etapa 374) — integracao pelo `index.js` de verdade (pasta vazia): as colunas novas nascem no boot, as rotas que sairam do
 * index respondem na mesma ordem, e o caminho inteiro de cada item: registrar -> corrigir -> rejeitar; presenca do dia; atividade corrigida e
 * finalizada; OS da lista -> ordem de producao -> tirar a OS; apontar -> quadro -> historico.
 * Executar: cd server && node tests/api/fabricaPeloServidorReal.api.test.js
 */
const assert = require('assert');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S; let comum; let lider;
const ped = async (u, m, url, body) => { const r = await S.pedir(m, `/api${url}`, { token: u.token, body }); return [r.status, r.body]; };
const ok = async (...a) => { const [s, b] = await ped(...a); assert.ok(s === 200 || s === 201, `${s} ${JSON.stringify(b)}`); return b; };
const pessoa = async (nome, extra = {}) => {
  const email = `${nome}@t.com`;
  const id = (await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome, email, senha: 'Senha!12', role: 'usuario', ...extra } })).body.id;
  await S.run('INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (?, NULL, \'operacional\', \'visualizar\', 1)', [id]);
  return { id, token: (await S.entrar(email, 'Senha!12')).body.token };
};
let seq = 0;
const colaborador = async () => { seq += 1; return (await ok(lider, 'POST', '/operacional/colaboradores', { nome: `COLABORADOR ${seq}`, matricula: `M${seq}` })).id; };
const daLista = async (url, id) => (await ok(lider, 'GET', url)).find((x) => x.id === id);

test('hora extra: registrada por um, corrigida e rejeitada pelo administrador do Operacional, e as duas mudancas nos Logs', async () => {
  const c = await colaborador();
  const { id } = await ok(comum, 'POST', '/operacional/horas-extras', { colaborador_id: String(c), data: '2026-12-18', horas_extras: '2', valor_hora_extra: '10' });
  // Seguranca 1 (RN-384.02): o valor por hora de quem nao administra e ignorado no registro; quem administra completa na correcao
  assert.deepStrictEqual(await S.get('SELECT valor_hora_extra, valor_total FROM horas_extras WHERE id = ?', [id]), { valor_hora_extra: null, valor_total: 0 });
  assert.strictEqual((await ped(comum, 'PUT', `/operacional/horas-extras/${id}`, { horas_extras: 3 }))[0], 403);
  await ok(lider, 'PUT', `/operacional/horas-extras/${id}`, { horas_extras: '3', valor_hora_extra: '10', updated_at: (await daLista('/operacional/horas-extras', id)).updated_at });
  const corrigida = await daLista('/operacional/horas-extras', id);
  assert.deepStrictEqual([corrigida.horas_extras, corrigida.valor_total], [3, 30]);
  await ok(lider, 'PUT', `/operacional/horas-extras/${id}/rejeitar`, { motivo: 'SEM PEDIDO', updated_at: corrigida.updated_at });
  const r = await daLista('/operacional/horas-extras?status=rejeitado', id);
  assert.deepStrictEqual([r.motivo_rejeicao, r.rejeitador_nome], ['SEM PEDIDO', (await S.get('SELECT nome FROM usuarios WHERE id = ?', [lider.id])).nome]);
  assert.strictEqual((await S.get("SELECT COUNT(*) n FROM logs_auditoria WHERE modulo = 'operacional' AND acao IN ('corrigir_hora_extra', 'rejeitar_hora_extra') AND usuario_id = ?", [lider.id])).n, 2);
});

test('[RN-379.04/05] hora extra pelo servidor de verdade: quem so tem o modulo nao aprova; quem lancou nao aprova a sua; o administrador do Operacional aprova a dos outros', async () => {
  const c = await colaborador();
  const { id } = await ok(comum, 'POST', '/operacional/horas-extras', { colaborador_id: String(c), data: '2026-12-19', horas_extras: '1' });
  assert.deepStrictEqual(await S.get('SELECT registrado_por FROM horas_extras WHERE id = ?', [id]), { registrado_por: comum.id }, 'a coluna nasce no boot e grava quem lancou');
  assert.deepStrictEqual(await ped(comum, 'PUT', `/operacional/horas-extras/${id}/aprovar`, {}), [403, { error: 'Só o administrador do sistema ou do Operacional pode aprovar hora extra.' }]);
  assert.strictEqual((await daLista('/operacional/horas-extras', id)).propria, 0);
  await ok(lider, 'PUT', `/operacional/horas-extras/${id}/aprovar`, {});
  const doLider = (await ok(lider, 'POST', '/operacional/horas-extras', { colaborador_id: String(c), data: '2026-12-20', horas_extras: '1' })).id;
  assert.strictEqual((await daLista('/operacional/horas-extras', doLider)).propria, 1);
  assert.deepStrictEqual(await ped(lider, 'PUT', `/operacional/horas-extras/${doLider}/aprovar`, {}),
    [403, { error: 'Você lançou esta hora extra e não pode aprová-la. Peça a outro gestor.' }]);
  assert.strictEqual((await S.get('SELECT status FROM horas_extras WHERE id = ?', [doLider])).status, 'pendente');
});

test('[RN-388.01/04] reabrir pelo servidor de verdade: as colunas nascem no boot; quem so tem o modulo 403; o administrador reabre a aprovada', async () => {
  const c = await colaborador();
  const { id } = await ok(comum, 'POST', '/operacional/horas-extras', { colaborador_id: String(c), data: '2026-12-21', horas_extras: '1' });
  await ok(lider, 'PUT', `/operacional/horas-extras/${id}/aprovar`, {});
  assert.deepStrictEqual(await ped(comum, 'PUT', `/operacional/horas-extras/${id}/reabrir`, { motivo: 'APROVADA POR ENGANO' }),
    [403, { error: 'Só o administrador do sistema ou do Operacional pode reabrir hora extra.' }]);
  assert.deepStrictEqual(await ped(lider, 'PUT', `/operacional/horas-extras/${id}/reabrir`, { motivo: 'APROVADA POR ENGANO' }),
    [200, { message: 'Hora extra reaberta. Ela voltou a pendente.' }]);
  const r = await daLista('/operacional/horas-extras?status=pendente', id);
  assert.deepStrictEqual([r.status, r.aprovado_por, r.motivo_reabertura, r.reaberto_por], ['pendente', null, 'APROVADA POR ENGANO', lider.id]);
  assert.strictEqual((await S.get("SELECT COUNT(*) n FROM logs_auditoria WHERE acao = 'reabrir_hora_extra' AND usuario_id = ?", [lider.id])).n, 1);
});

test('presenca: entrada de manha, saida a tarde por quem nao administra, correcao pelo administrador', async () => {
  const c = await colaborador(); const base = { colaborador_id: c, data: '2026-12-18' };
  const { id } = await ok(comum, 'POST', '/operacional/controle-presenca', { ...base, hora_entrada: '08:00' });
  const tarde = await ok(comum, 'POST', '/operacional/controle-presenca', { ...base, hora_saida_almoco: '12:00', hora_entrada_almoco: '13:00', hora_saida: '17:00' });
  assert.deepStrictEqual([tarde.id, tarde.horas_trabalhadas, tarde.horas_extras], [id, 8, 0]);
  assert.strictEqual((await ped(comum, 'PUT', `/operacional/controle-presenca/${id}`, { hora_saida: '18:00' }))[0], 403);
  await ok(lider, 'PUT', `/operacional/controle-presenca/${id}`, { hora_saida: '18:00' });
  assert.strictEqual((await daLista('/operacional/controle-presenca', id)).horas_extras, 1);
});

test('atividade: o colaborador corrigido aparece trabalhando, o de antes fica livre, e finalizar solta o novo', async () => {
  const [a, b] = [await colaborador(), await colaborador()];
  const os = (await ok(comum, 'POST', '/operacional/ordens-servico', { numero_os: 'OS-FB-1', tipo_os: 'fabricacao', data_abertura: '2026-12-18' })).id;
  const { id } = await ok(comum, 'POST', '/operacional/atividades-colaboradores', { colaborador_id: a, tipo_atividade: 'solda', data_inicio: '2026-12-18T08:00' });
  await ok(comum, 'PUT', `/operacional/atividades-colaboradores/${id}`, { colaborador_id: b, os_id: os });
  const x = await daLista('/operacional/atividades-colaboradores', id);
  assert.deepStrictEqual([x.colaborador_id, x.numero_os], [b, 'OS-FB-1']);
  const trabalho = async (c) => [(await daLista('/operacional/colaboradores', c)).status_trabalho, (await S.get('SELECT disponivel d FROM colaboradores WHERE id = ?', [c])).d];
  assert.deepStrictEqual([await trabalho(a), await trabalho(b)], [['ausente', 1], ['trabalhando', 0]]);
  await ok(comum, 'PUT', `/operacional/atividades-colaboradores/${id}`, { status: 'concluida', data_fim: new Date().toISOString(), updated_at: x.updated_at });
  assert.deepStrictEqual(await trabalho(b), ['ausente', 1]);
});

test('[RN-FB.13] ordem de producao: a OS da lista, o numero dela na ordem, tirar a OS, e a que nao existe recusada', async () => {
  const os = (await ok(lider, 'POST', '/operacional/ordens-servico', { numero_os: 'OS-FB-2', tipo_os: 'fabricacao', data_abertura: '2026-12-18' })).id;
  assert.ok((await ok(comum, 'GET', '/requisicoes-material/aux/ordens-servico')).some((x) => x.id === os && x.numero_os === 'OS-FB-2'), 'quem tem a Producao le a lista');
  const corpo = { produto_descricao: 'AGITADOR', os_id: String(os) };
  for (const os_id of ['99999', `${os}abc`]) assert.deepStrictEqual(await ped(lider, 'POST', '/producao/ops', { ...corpo, os_id }), [400, { error: 'OS não encontrada. Escolha uma da lista.' }]);
  const op = await ok(lider, 'POST', '/producao/ops', corpo);
  assert.deepStrictEqual([op.os_id, op.numero_os], [os, 'OS-FB-2']);
  assert.strictEqual((await ped(lider, 'PUT', `/producao/ops/${op.id}`, { os_id: 99999 }))[0], 400);
  assert.strictEqual((await ok(lider, 'PUT', `/producao/ops/${op.id}`, { produto_descricao: 'AGITADOR 2' })).os_id, os, 'ausente mantem');
  assert.strictEqual((await ok(lider, 'PUT', `/producao/ops/${op.id}`, { os_id: null })).os_id, null, 'sem OS tira');
});

test('[RN-FB.12] apontar no quadro -> o historico do item com quem, quando e quanto', async () => {
  const os = (await ok(lider, 'POST', '/operacional/ordens-servico', { numero_os: 'OS-FB-3', tipo_os: 'fabricacao', data_abertura: '2026-12-18' })).id;
  const item = (await ok(lider, 'POST', '/operacional/os-itens', { os_id: os, descricao: 'EIXO', quantidade: 10 })).id;
  const c = await colaborador();
  await ok(comum, 'POST', '/operacional/producao/apontar', { item_id: item, os_id: os, etapa: 'Corte', percentual_conclusao: 50, quantidade: 5, colaborador_id: c });
  const h = await ok(comum, 'GET', `/operacional/producao/item/${item}/historico`);
  assert.strictEqual(h.length, 1);
  assert.deepStrictEqual([h[0].etapa, h[0].quantidade, h[0].usuario_nome], ['Corte', 5, (await S.get('SELECT nome FROM usuarios WHERE id = ?', [comum.id])).nome]);
  assert.strictEqual((await ok(comum, 'GET', '/operacional/producao/kanban')).itens.find((x) => x.id === item).etapa_fabricacao, 'Corte');
});

(async () => {
  S = await subirIndex();
  try {
    comum = await pessoa('comum');
    lider = await pessoa('lider');
    await S.run('UPDATE usuarios SET admin_modulos = \'["operacional"]\' WHERE id = ?', [lider.id]);
    for (const [n, f] of testes) {
      try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
    }
  } finally { await S.parar(); }
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
