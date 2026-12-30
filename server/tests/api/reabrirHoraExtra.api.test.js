/**
 * Etapa 388 (B1839, opcao b) — reabrir a hora extra aprovada ou rejeitada, com motivo, pela rota, com o portao do modulo REAL.
 *
 *   RN-388.01  so o administrador do sistema ou do Operacional reabre; os demais 403 com a frase, nada gravado
 *   RN-388.02  motivo obrigatorio, de 5 a 500 caracteres (sem os espacos das pontas)
 *   RN-388.03  so a aprovada ou a rejeitada reabre; a pendente 409; o id que nao existe 404
 *   RN-388.04  reaberta volta a pendente, sem a decisao antiga; grava quem reabriu, quando e o motivo; Logs com a situacao de antes
 *   RN-388.05  depois de reaberta valem as regras de sempre: corrigir, aprovar, rejeitar; quem corrigiu nao aprova; a propria nao aprova
 *   RN-388.06  a tela velha (versao lida antes) 409; duas reaberturas ao mesmo tempo, uma so vale
 *   Integracao: aprovar -> reabrir -> corrigir -> o corretor nao aprova -> outro aprova -> a lista mostra o caminho
 *
 * Spec: specs/modulo-fabrica/03-reabrir-hora-extra. Plano: docs/superpowers/plans/2026-12-30-crm-etapa388-reabrir-hora-extra-e-km-do-gestor.md
 * Executar: cd server && node tests/api/reabrirHoraExtra.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); }
}
let terminou = false;
process.on('exit', (code) => { if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO'); process.exitCode = 1; } });

const COMUM = { id: 10, nome: 'Comum', role: 'user', email: 'c@t.com' };
const LIDER = { id: 11, nome: 'Lider', role: 'user', email: 'l@t.com', admin_modulos: ['operacional'] };
const ADMIN = { id: 12, nome: 'Admin', role: 'admin', email: 'a@t.com' };
const OUTRO_LIDER = { id: 14, nome: 'Lider Compras', role: 'user', email: 'o@t.com', admin_modulos: ['compras'] };
const DATAS = 'created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP';
// as formas do index.js
const DDL = [
  `CREATE TABLE IF NOT EXISTS colaboradores (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, setor TEXT, cargo TEXT, status TEXT DEFAULT 'ativo', disponivel INTEGER DEFAULT 1, email TEXT, usuario_id INTEGER)`,
  `CREATE TABLE IF NOT EXISTS horas_extras (id INTEGER PRIMARY KEY AUTOINCREMENT, colaborador_id INTEGER NOT NULL, data DATE NOT NULL, horas_extras REAL NOT NULL, tipo_hora_extra TEXT DEFAULT 'normal',
    motivo TEXT, aprovado_por INTEGER, status TEXT DEFAULT 'pendente', valor_hora_extra REAL, valor_total REAL, observacoes TEXT, ${DATAS}, motivo_rejeicao TEXT, rejeitado_por INTEGER, registrado_por INTEGER, corrigido_por INTEGER,
    reaberto_por INTEGER, reaberto_em DATETIME, motivo_reabertura TEXT)`,
  `CREATE TABLE IF NOT EXISTS logs_auditoria (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, usuario_nome TEXT, usuario_email TEXT, tipo TEXT NOT NULL,
    modulo TEXT, nome_modulo TEXT, acao TEXT, detalhes TEXT, ip_address TEXT, user_agent TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, nome TEXT, email TEXT)',
  "INSERT INTO usuarios VALUES (10, 'Comum', 'c@t.com'), (11, 'Lider', 'l@t.com'), (12, 'Admin', 'a@t.com')",
  'CREATE TABLE IF NOT EXISTS permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, grupo_id INTEGER, modulo TEXT, permissao INTEGER)',
  'CREATE TABLE IF NOT EXISTS grupos_permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, ativo INTEGER)',
  'CREATE TABLE IF NOT EXISTS usuarios_grupos (usuario_id INTEGER, grupo_id INTEGER)',
  "INSERT INTO permissoes (usuario_id, modulo, permissao) VALUES (10, 'operacional', 1), (11, 'operacional', 1), (14, 'operacional', 1)",
];

const SO_QUEM_REABRE = 'Só o administrador do sistema ou do Operacional pode reabrir hora extra.';
const SEM_MOTIVO = 'Informe o motivo da reabertura (pelo menos 5 caracteres).';
const MOTIVO_LONGO = 'O motivo da reabertura pode ter no máximo 500 caracteres.';
const PENDENTE = 'Esta hora extra está pendente e não precisa ser reaberta. Atualize a lista.';
const NAO = 'Registro de horas extras não encontrado. Atualize a lista.';
const ALT = 'Esta hora extra foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';
const CORRIGIU = 'Quem corrigiu a hora extra não pode aprová-la. Peça a outro administrador.';
const LANCOU = 'Você lançou esta hora extra e não pode aprová-la. Peça a outro gestor.';

(async () => {
  console.log('\n=== Etapa 388: reabrir hora extra ===\n');
  let banco = null;
  const portoes = criarPortoesDeModulo({ getDb: () => banco, registrar: () => {} });
  const { app, db, setUser, close } = await createTestApp({ user: { ...LIDER }, checkModulePermission: portoes.checkModulePermission });
  banco = db;
  for (const sql of DDL) await dbRun(db, sql); // eslint-disable-line no-await-in-loop

  const ped = (m, url, corpo) => { const r = request(app)[m](`/api/operacional${url}`); return corpo === undefined ? r : r.send(corpo); };
  const recusa = async (p, status, frase) => { const r = await p; assert.deepStrictEqual([r.status, r.body.error], [status, frase]); };
  const ok = async (p) => { const r = await p; assert.strictEqual(r.status, 200, JSON.stringify(r.body)); return r.body; };
  const como = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...LIDER }); } };
  const ultimoLog = async () => dbGet(db, 'SELECT * FROM logs_auditoria ORDER BY id DESC LIMIT 1');
  const quantosLogs = async () => (await dbGet(db, 'SELECT COUNT(*) n FROM logs_auditoria')).n;
  const linha = (id) => dbGet(db, 'SELECT * FROM horas_extras WHERE id = ?', [id]);
  let n = 0;
  const pessoa = async () => { n += 1; return (await dbRun(db, 'INSERT INTO colaboradores (nome) VALUES (?)', [`PESSOA ${n}`])).lastID; };
  /** Hora extra lancada pelo Comum (o Lider e o Admin podem aprova-la) e ja decidida por quem `decide`. */
  const decidida = async (situacao, decide = LIDER) => {
    const colaborador_id = await pessoa();
    const { id } = await como(COMUM, () => ok(ped('post', '/horas-extras', { colaborador_id, data: '2026-12-18', horas_extras: '2', motivo: 'ENTREGA' })));
    if (situacao === 'aprovado') await como(decide, () => ok(ped('put', `/horas-extras/${id}/aprovar`, {})));
    if (situacao === 'rejeitado') await como(decide, () => ok(ped('put', `/horas-extras/${id}/rejeitar`, { motivo: 'DIA ERRADO' })));
    return linha(id);
  };
  const reabrir = (x, corpo) => ped('put', `/horas-extras/${x.id}/reabrir`, corpo === undefined ? { motivo: 'APROVADA POR ENGANO', updated_at: x.updated_at } : corpo);

  try {
    await test('[RN-388.01] reabrir: so o administrador do sistema ou do Operacional; quem so tem o modulo e o administrador de outro modulo, 403 sem gravar', async () => {
      const x = await decidida('aprovado');
      const logs = await quantosLogs();
      for (const u of [COMUM, OUTRO_LIDER]) await como(u, () => recusa(reabrir(x), 403, SO_QUEM_REABRE));
      assert.deepStrictEqual(await linha(x.id), x, 'nada mudou');
      assert.strictEqual(await quantosLogs(), logs, 'nada em Logs');
      // metade positiva: o administrador do Operacional e o do sistema reabrem
      await ok(reabrir(x));
      assert.strictEqual((await linha(x.id)).status, 'pendente');
      const y = await decidida('rejeitado');
      await como(ADMIN, () => ok(reabrir(y)));
      assert.deepStrictEqual([(await linha(y.id)).status, (await linha(y.id)).reaberto_por], ['pendente', ADMIN.id]);
    });

    await test('[RN-388.02] motivo obrigatorio, de 5 a 500 caracteres; vazio, espacos, curto e longo recusados sem gravar', async () => {
      const x = await decidida('aprovado');
      for (const motivo of [undefined, null, '', '    ', 'abcd', '  ab  ']) await recusa(reabrir(x, { motivo }), 400, SEM_MOTIVO);
      await recusa(reabrir(x, {}), 400, SEM_MOTIVO);
      await recusa(reabrir(x, { motivo: 12345 }), 400, 'O motivo da reabertura tem um formato inválido.');
      await recusa(reabrir(x, { motivo: 'x'.repeat(501) }), 400, MOTIVO_LONGO);
      assert.deepStrictEqual(await linha(x.id), x, 'nada mudou');
      // metade positiva: 5 caracteres (sem os espacos das pontas) bastam, e 500 cabem
      await ok(reabrir(x, { motivo: '  ERROU  ' }));
      assert.strictEqual((await linha(x.id)).motivo_reabertura, 'ERROU');
      const y = await decidida('rejeitado');
      await ok(reabrir(y, { motivo: 'y'.repeat(500) }));
    });

    await test('[RN-388.03] so a aprovada ou a rejeitada reabre: a pendente 409; o id que nao existe 404', async () => {
      const p = await decidida('pendente');
      await recusa(reabrir(p), 409, PENDENTE);
      assert.deepStrictEqual(await linha(p.id), p, 'nada mudou');
      for (const id of ['999999', `${p.id}abc`, '0']) await recusa(ped('put', `/horas-extras/${id}/reabrir`, { motivo: 'MOTIVO BOM' }), 404, NAO);
      // a lancada antes da coluna status (nula) e pendente
      await dbRun(db, 'UPDATE horas_extras SET status = NULL WHERE id = ?', [p.id]);
      await recusa(reabrir(p, { motivo: 'MOTIVO BOM' }), 409, PENDENTE);
    });

    await test('[RN-388.04] reaberta: volta a pendente sem a decisao antiga; grava quem, quando e o motivo; Logs com a situacao de antes', async () => {
      const a = await decidida('aprovado', ADMIN);
      assert.strictEqual(a.aprovado_por, ADMIN.id);
      await ok(reabrir(a, { motivo: ' APROVADA POR ENGANO ', updated_at: a.updated_at }));
      const da = await linha(a.id);
      assert.deepStrictEqual([da.status, da.aprovado_por, da.rejeitado_por, da.motivo_rejeicao, da.reaberto_por, da.motivo_reabertura],
        ['pendente', null, null, null, LIDER.id, 'APROVADA POR ENGANO']);
      assert.ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(da.reaberto_em), `reaberto_em: ${da.reaberto_em}`);
      assert.notStrictEqual(da.updated_at, a.updated_at, 'a versao muda');
      const nome = (await dbGet(db, 'SELECT nome FROM colaboradores WHERE id = ?', [a.colaborador_id])).nome;
      let log = await ultimoLog();
      assert.deepStrictEqual([log.usuario_id, log.tipo, log.modulo, log.acao, log.detalhes], [LIDER.id, 'alteracao', 'operacional', 'reabrir_hora_extra',
        `Hora extra de ${nome} em 18/12/2026 (2h) reaberta (estava aprovada): "APROVADA POR ENGANO".`]);
      const r = await decidida('rejeitado');
      await ok(reabrir(r, { motivo: 'REJEITADA POR ENGANO' }));
      const dr = await linha(r.id);
      assert.deepStrictEqual([dr.status, dr.rejeitado_por, dr.motivo_rejeicao, dr.reaberto_por], ['pendente', null, null, LIDER.id]);
      log = await ultimoLog();
      assert.ok(log.detalhes.endsWith('reaberta (estava rejeitada): "REJEITADA POR ENGANO".'), log.detalhes);
      // a lista traz quem reabriu e o motivo
      const naLista = (await ok(ped('get', '/horas-extras?status=pendente'))).find((y) => y.id === a.id);
      assert.deepStrictEqual([naLista.status, naLista.motivo_reabertura, naLista.reabridor_nome, naLista.aprovador_nome], ['pendente', 'APROVADA POR ENGANO', 'Lider', null]);
    });

    await test('[RN-388.05] depois de reaberta, as regras de sempre: quem corrigiu nao aprova; quem lancou nao aprova; outro aprova ou rejeita', async () => {
      const x = await decidida('aprovado', ADMIN);
      await ok(reabrir(x));
      let v = await linha(x.id);
      await ok(ped('put', `/horas-extras/${x.id}`, { horas_extras: '3', updated_at: v.updated_at }));
      v = await linha(x.id);
      assert.deepStrictEqual([v.horas_extras, v.corrigido_por, v.status], [3, LIDER.id, 'pendente']);
      await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: v.updated_at }), 403, CORRIGIU);
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: v.updated_at })));
      assert.deepStrictEqual([(await linha(x.id)).status, (await linha(x.id)).aprovado_por], ['aprovado', ADMIN.id]);
      // quem lancou reabre (e do administrador), mas nao aprova
      const colaborador_id = await pessoa();
      const { id } = await ok(ped('post', '/horas-extras', { colaborador_id, data: '2026-12-18', horas_extras: '1' }));
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${id}/rejeitar`, { motivo: 'NAO' })));
      await ok(ped('put', `/horas-extras/${id}/reabrir`, { motivo: 'REJEITADA ERRADO' }));
      await recusa(ped('put', `/horas-extras/${id}/aprovar`, {}), 403, LANCOU);
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${id}/rejeitar`, { motivo: 'DE NOVO' })));
      assert.deepStrictEqual([(await linha(id)).status, (await linha(id)).motivo_rejeicao], ['rejeitado', 'DE NOVO']);
      // a correcao de antes da decisao continua valendo depois de reaberta: reabrir nao apaga quem corrigiu
      const w = await decidida('pendente');
      await ok(ped('put', `/horas-extras/${w.id}`, { horas_extras: '4' }));
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${w.id}/aprovar`, {})));
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${w.id}/reabrir`, { motivo: 'CONFERIR DE NOVO' })));
      assert.strictEqual((await linha(w.id)).corrigido_por, LIDER.id);
      await recusa(ped('put', `/horas-extras/${w.id}/aprovar`, {}), 403, CORRIGIU);
      // reabrir de novo a mesma vale (o motivo novo fica)
      await ok(ped('put', `/horas-extras/${id}/reabrir`, { motivo: 'SEGUNDA VEZ' }));
      assert.strictEqual((await linha(id)).motivo_reabertura, 'SEGUNDA VEZ');
    });

    await test('[RN-388.06] a tela velha 409; duas reaberturas ao mesmo tempo, uma so vale e um registro so em Logs', async () => {
      const x = await decidida('aprovado');
      await ok(reabrir(x));
      const v = await linha(x.id);
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}/aprovar`, {})));
      // a tela que abriu antes da segunda aprovacao manda a versao velha
      await recusa(reabrir(v, { motivo: 'TELA VELHA', updated_at: v.updated_at }), 409, ALT);
      assert.strictEqual((await linha(x.id)).status, 'aprovado');
      for (let i = 0; i < 10; i += 1) {
        const y = await decidida(i % 2 ? 'rejeitado' : 'aprovado');
        const logs = await quantosLogs();
        const rs = await Promise.all([
          ped('put', `/horas-extras/${y.id}/reabrir`, { motivo: 'PRIMEIRA' }),
          ped('put', `/horas-extras/${y.id}/reabrir`, { motivo: 'SEGUNDA' }),
        ]);
        assert.deepStrictEqual(rs.map((q) => q.status).sort(), [200, 409], JSON.stringify(rs.map((q) => q.body)));
        const perdeu = rs.find((q) => q.status === 409);
        assert.ok([ALT, PENDENTE].includes(perdeu.body.error), perdeu.body.error);
        assert.strictEqual(await quantosLogs(), logs + 1, 'um registro so em Logs');
        const d = await linha(y.id);
        assert.strictEqual(d.status, 'pendente');
        assert.strictEqual(d.motivo_reabertura, rs[0].status === 200 ? 'PRIMEIRA' : 'SEGUNDA');
      }
    });

    await test('Integracao: aprovar -> reabrir -> corrigir -> o corretor nao aprova -> outro aprova; a lista e os Logs contam o caminho', async () => {
      const x = await decidida('pendente');
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}/aprovar`, {})));
      let lista = await ok(ped('get', '/horas-extras?status=aprovado'));
      assert.ok(lista.some((y) => y.id === x.id));
      const aberta = lista.find((y) => y.id === x.id);
      await ok(ped('put', `/horas-extras/${x.id}/reabrir`, { motivo: 'HORAS ERRADAS', updated_at: aberta.updated_at }));
      lista = await ok(ped('get', '/horas-extras?status=pendente'));
      const pendente = lista.find((y) => y.id === x.id);
      assert.deepStrictEqual([pendente.motivo_reabertura, pendente.reabridor_nome], ['HORAS ERRADAS', 'Lider']);
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}`, { horas_extras: '1.5', updated_at: pendente.updated_at })));
      const corrigida = await linha(x.id);
      await como(ADMIN, () => recusa(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: corrigida.updated_at }), 403, CORRIGIU));
      await ok(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: corrigida.updated_at }));
      const acoes = (await dbAll(db, "SELECT acao FROM logs_auditoria WHERE detalhes LIKE ? ORDER BY id", [`%${(await dbGet(db, 'SELECT nome FROM colaboradores WHERE id = ?', [x.colaborador_id])).nome} %`])).map((l) => l.acao);
      assert.deepStrictEqual(acoes, ['aprovar_hora_extra', 'reabrir_hora_extra', 'corrigir_hora_extra', 'aprovar_hora_extra']);
    });
  } finally { await close(); }
  terminou = true;
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
