/**
 * Fabrica 1 (Etapa 374; B1838 a B1843) — corrigir e rejeitar hora extra, corrigir presenca, corrigir atividade em andamento e o historico do
 * item, pela rota, com o portao do modulo REAL.
 * Spec: specs/modulo-fabrica/01-hora-extra-presenca-atividade.
 * Executar: cd server && node tests/api/fabricaHoraExtraPresencaAtividade.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { calcularHoras } = require('../../services/operacional/presenca');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); }
}
let terminou = false;
process.on('exit', (code) => { if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO'); process.exitCode = 1; } });

const COMUM = { id: 10, nome: 'Comum', role: 'user', email: 'c@t.com' };
const LIDER = { id: 11, nome: 'Lider', role: 'user', email: 'l@t.com', admin_modulos: ['operacional'] };
const ADMIN = { id: 12, nome: 'Admin', role: 'admin', email: 'a@t.com' };
const SEM = { id: 13, nome: 'Sem', role: 'user', email: 's@t.com' };
const OUTRO_LIDER = { id: 14, nome: 'Lider Compras', role: 'user', email: 'o@t.com', admin_modulos: ['compras'] };
const DATAS = 'created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP';
// as formas do index.js
const DDL = [
  `CREATE TABLE IF NOT EXISTS colaboradores (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, setor TEXT, cargo TEXT, status TEXT DEFAULT 'ativo', disponivel INTEGER DEFAULT 1, email TEXT, usuario_id INTEGER)`,
  'CREATE TABLE IF NOT EXISTS ordens_servico (id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT, status TEXT)',
  `CREATE TABLE IF NOT EXISTS os_itens (id INTEGER PRIMARY KEY AUTOINCREMENT, os_id INTEGER, descricao TEXT, etapa_fabricacao TEXT, status_item TEXT, ${DATAS})`,
  `CREATE TABLE IF NOT EXISTS status_fabricacao (id INTEGER PRIMARY KEY AUTOINCREMENT, os_id INTEGER NOT NULL, item_id INTEGER, etapa TEXT NOT NULL, status TEXT NOT NULL,
    percentual_conclusao INTEGER DEFAULT 0, data_inicio DATETIME, data_fim DATETIME, colaborador_id INTEGER, observacoes TEXT, quantidade REAL, usuario_id INTEGER, ${DATAS})`,
  `CREATE TABLE IF NOT EXISTS atividades_colaboradores (id INTEGER PRIMARY KEY AUTOINCREMENT, colaborador_id INTEGER NOT NULL, os_id INTEGER, item_id INTEGER, tipo_atividade TEXT NOT NULL,
    descricao TEXT, status TEXT DEFAULT 'em_andamento', data_inicio DATETIME NOT NULL, data_fim DATETIME, horas_previstas REAL, horas_reais REAL, observacoes TEXT, ${DATAS})`,
  `CREATE TABLE IF NOT EXISTS controle_presenca (id INTEGER PRIMARY KEY AUTOINCREMENT, colaborador_id INTEGER NOT NULL, data DATE NOT NULL, hora_entrada TIME, hora_saida TIME,
    hora_entrada_almoco TIME, hora_saida_almoco TIME, horas_trabalhadas REAL, horas_extras REAL DEFAULT 0, status TEXT DEFAULT 'presente', motivo_ausencia TEXT, observacoes TEXT, ${DATAS},
    UNIQUE(colaborador_id, data))`,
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
  "INSERT INTO permissoes (usuario_id, modulo, permissao) VALUES (10, 'operacional', 1), (11, 'operacional', 1), (13, 'compras', 1), (14, 'operacional', 1)",
  "INSERT INTO ordens_servico (id, numero_os, status) VALUES (1, 'OS-1', 'em_andamento'), (2, 'OS-2', 'pendente')",
  "INSERT INTO os_itens (id, os_id, descricao) VALUES (1, 1, 'EIXO'), (2, 2, 'TAMPA')",
];
const SO_ADM = 'Só o administrador do sistema ou do Operacional pode corrigir ou rejeitar um registro.';

(async () => {
  console.log('\n=== Fabrica 1: hora extra, presenca, atividade e historico ===\n');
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
  let n = 0;
  const pessoa = async () => { n += 1; return (await dbRun(db, 'INSERT INTO colaboradores (nome) VALUES (?)', [`PESSOA ${n}`])).lastID; };
  const nomeDe = async (id) => (await dbGet(db, 'SELECT nome FROM colaboradores WHERE id = ?', [id])).nome;
  const linha = (tabela, id) => dbGet(db, `SELECT * FROM ${tabela} WHERE id = ?`, [id]);

  // ── hora extra ──
  const he = async (extra = {}) => {
    const colaborador_id = extra.colaborador_id || await pessoa();
    // Etapa 379 (RN-379.05): lancada pelo Comum — quem lanca nao aprova, e o Lider (o usuario padrao) aprova a dos outros.
    const por = extra.por || COMUM;
    const { id } = await como(por, () => ok(ped('post', '/horas-extras', { colaborador_id, data: '2026-12-18', horas_extras: '2', valor_hora_extra: '30.5', motivo: 'ENTREGA', ...extra, por: undefined })));
    // Seguranca 1 (RN-384.02): o valor por hora de quem nao administra e ignorado no registro. Os casos que nao tratam disso precisam do valor:
    // posto direto no banco, como se quem administra o tivesse corrigido (o [RN-384.02] do registro prova o caminho pela rota).
    if (![LIDER.id, ADMIN.id].includes(por.id) && !('valor_hora_extra' in extra)) {
      await dbRun(db, 'UPDATE horas_extras SET valor_hora_extra = 30.5, valor_total = horas_extras * 30.5 WHERE id = ?', [id]);
    }
    return linha('horas_extras', id);
  };

  try {
    await test('[RN-FB.01] registrar: grava o total; horas negativas, zero, texto, mais de 24, data e colaborador que nao existem recusados', async () => {
      const x = await he({ por: LIDER });
      assert.deepStrictEqual([x.horas_extras, x.valor_total, x.status, x.tipo_hora_extra], [2, 61, 'pendente', 'normal']);
      const p = x.colaborador_id;
      const antes = (await dbAll(db, 'SELECT id FROM horas_extras')).length;
      const post = (c) => ped('post', '/horas-extras', { colaborador_id: p, data: '2026-12-18', horas_extras: 1, ...c });
      for (const c of [{ colaborador_id: '' }, { data: '' }, { horas_extras: '' }]) await recusa(post(c), 400, 'Colaborador, data e horas extras são obrigatórios');
      for (const h of [-2, 0, 'abc', '2,5', true]) await recusa(post({ horas_extras: h }), 400, 'Informe a quantidade de horas, maior que zero.');
      await recusa(post({ horas_extras: 24.5 }), 400, 'Um dia tem no máximo 24 horas extras.');
      for (const d of ['2026-02-30', '18/12/2026', '0026-12-18']) await recusa(post({ data: d }), 400, 'Data da hora extra inválida.');
      for (const c of [9999, `${p}abc`]) await recusa(post({ colaborador_id: c }), 400, 'Colaborador não encontrado. Escolha um da lista.');
      await recusa(post({ valor_hora_extra: -1 }), 400, 'O valor por hora não pode ser negativo.');
      await recusa(post({ tipo_hora_extra: 'dobro' }), 400, 'Escolha o tipo da hora extra da lista.');
      assert.strictEqual((await dbAll(db, 'SELECT id FROM horas_extras')).length, antes);
    });

    await test('[RN-FB.02] corrigir e rejeitar: so o administrador do sistema ou do Operacional; sem o modulo, nenhuma porta', async () => {
      const x = await he();
      for (const u of [COMUM, OUTRO_LIDER]) {
        await como(u, () => recusa(ped('put', `/horas-extras/${x.id}`, { horas_extras: 9 }), 403, SO_ADM));
        await como(u, () => recusa(ped('put', `/horas-extras/${x.id}/rejeitar`, { motivo: 'X' }), 403, SO_ADM));
      }
      await como(SEM, async () => {
        for (const [m, u] of [['get', '/horas-extras'], ['put', `/horas-extras/${x.id}`], ['put', `/horas-extras/${x.id}/aprovar`], ['put', `/horas-extras/${x.id}/rejeitar`], ['get', '/controle-presenca'],
          ['put', '/controle-presenca/1'], ['get', '/atividades-colaboradores'], ['put', '/atividades-colaboradores/1'], ['get', '/producao/item/1/historico'], ['post', '/producao/apontar']]) {
          const r = await ped(m, u, m === 'get' ? undefined : {});
          assert.deepStrictEqual([r.status, r.body.modulo], [403, 'operacional'], `${m} ${u}`);
        }
      });
      assert.deepStrictEqual(await linha('horas_extras', x.id), x, 'nada mudou');
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}`, { horas_extras: 3 })));
      assert.strictEqual((await linha('horas_extras', x.id)).horas_extras, 3);
    });

    await test('[RN-FB.02] corrigir: grava so o que mudou, refaz o total e registra em Logs; sem mudanca, sem registro', async () => {
      const x = await he(); const outra = await pessoa();
      const formulario = { colaborador_id: x.colaborador_id, data: x.data, horas_extras: '2', tipo_hora_extra: 'normal', motivo: 'ENTREGA', valor_hora_extra: '30.5', observacoes: '', updated_at: x.updated_at };
      let logs = await quantosLogs();
      await ok(ped('put', `/horas-extras/${x.id}`, formulario));
      assert.strictEqual(await quantosLogs(), logs);
      await ok(ped('put', `/horas-extras/${x.id}`, { ...formulario, colaborador_id: String(outra), data: '2026-12-17', horas_extras: '1.5', tipo_hora_extra: 'noturna' }));
      const d = await linha('horas_extras', x.id);
      assert.deepStrictEqual([d.colaborador_id, d.data, d.horas_extras, d.tipo_hora_extra, d.valor_hora_extra, d.valor_total, d.status], [outra, '2026-12-17', 1.5, 'noturna', 30.5, 45.75, 'pendente']);
      const log = await ultimoLog();
      const [de, para] = [await nomeDe(x.colaborador_id), await nomeDe(outra)];
      assert.deepStrictEqual([log.usuario_id, log.tipo, log.modulo, log.nome_modulo, log.acao, log.detalhes], [11, 'alteracao', 'operacional', 'Operacional', 'corrigir_hora_extra',
        `Hora extra de ${de} em 18/12/2026 (2h) corrigida: colaborador de ${de} para ${para}; data de 18/12/2026 para 17/12/2026; horas extras de 2h para 1,5h; tipo de "normal" para "noturna".`]);
      logs = await quantosLogs();
      await recusa(ped('put', `/horas-extras/${x.id}`, { horas_extras: -1 }), 400, 'Informe a quantidade de horas, maior que zero.');
      assert.strictEqual(await quantosLogs(), logs);
    });

    await test('[RN-FB.03] rejeitar: motivo obrigatorio, guarda quem rejeitou, e a lista traz os dois', async () => {
      const x = await he();
      for (const motivo of [undefined, null, '', '   ']) await recusa(ped('put', `/horas-extras/${x.id}/rejeitar`, { motivo }), 400, 'Informe o motivo da rejeição.');
      await recusa(ped('put', `/horas-extras/${x.id}/rejeitar`), 400, 'Informe o motivo da rejeição.');
      await recusa(ped('put', `/horas-extras/${x.id}/rejeitar`, { motivo: 'x'.repeat(501) }), 400, 'O motivo da rejeição pode ter no máximo 500 caracteres.');
      assert.strictEqual((await linha('horas_extras', x.id)).status, 'pendente');
      await ok(ped('put', `/horas-extras/${x.id}/rejeitar`, { motivo: ' DIA ERRADO ', updated_at: x.updated_at }));
      const naLista = (await ok(ped('get', '/horas-extras?status=rejeitado'))).find((y) => y.id === x.id);
      assert.deepStrictEqual([naLista.motivo_rejeicao, naLista.rejeitado_por, naLista.rejeitador_nome, naLista.aprovado_por], ['DIA ERRADO', 11, 'Lider', null]);
      assert.strictEqual((await ultimoLog()).detalhes, `Hora extra de ${await nomeDe(x.colaborador_id)} em 18/12/2026 (2h) rejeitada: "DIA ERRADO".`);
    });

    await test('[RN-FB.04] so a pendente muda: aprovada ou rejeitada recusa corrigir, aprovar e rejeitar', async () => {
      const a = await he(); const r = await he();
      await ok(ped('put', `/horas-extras/${a.id}/aprovar`, {}));
      assert.strictEqual((await ultimoLog()).acao, 'aprovar_hora_extra');
      await ok(ped('put', `/horas-extras/${r.id}/rejeitar`, { motivo: 'X' }));
      for (const [x, foi] of [[a, 'aprovada'], [r, 'rejeitada']]) {
        const f = (o) => `Esta hora extra já foi ${foi} e não pode ser ${o}. Atualize a lista.`;
        await recusa(ped('put', `/horas-extras/${x.id}`, { horas_extras: 5 }), 409, f('corrigida'));
        await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, {}), 409, f('aprovada'));
        await recusa(ped('put', `/horas-extras/${x.id}/rejeitar`, { motivo: 'Y' }), 409, f('rejeitada'));
      }
      assert.strictEqual((await linha('horas_extras', a.id)).aprovado_por, 11);
      assert.strictEqual((await linha('horas_extras', r.id)).motivo_rejeicao, 'X');
    });

    await test('[RN-FB.04] duas pessoas: quem abriu antes da correcao e recusado, tambem ao aprovar; aprovar e rejeitar juntos, um so vale', async () => {
      const x = await he();
      const ALT = 'Esta hora extra foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';
      await ok(ped('put', `/horas-extras/${x.id}`, { horas_extras: 8, updated_at: x.updated_at }));
      await recusa(ped('put', `/horas-extras/${x.id}`, { horas_extras: 1, updated_at: x.updated_at }), 409, ALT);
      await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: x.updated_at }), 409, ALT);
      await recusa(ped('put', `/horas-extras/${x.id}/rejeitar`, { motivo: 'Z', updated_at: x.updated_at }), 409, ALT);
      assert.deepStrictEqual([(await linha('horas_extras', x.id)).horas_extras, (await linha('horas_extras', x.id)).status], [8, 'pendente']);
      for (let i = 0; i < 10; i += 1) {
        const y = await he();
        const rs = await Promise.all([ped('put', `/horas-extras/${y.id}/aprovar`, {}), ped('put', `/horas-extras/${y.id}/rejeitar`, { motivo: 'J' }), ped('put', `/horas-extras/${y.id}`, { horas_extras: 4 })]);
        const d = await linha('horas_extras', y.id);
        // Etapa 384 (RN-384.03): se a correcao (do mesmo Lider) chegou antes da leitura do aprovar, o aprovar recusa por quem corrigiu
        const CORRIGIU = 'Quem corrigiu a hora extra não pode aprová-la. Peça a outro administrador.';
        assert.deepStrictEqual(rs.filter((q) => ![200, 409].includes(q.status) && !(q.status === 403 && q.body.error === CORRIGIU)).map((q) => q.body), []);
        assert.ok(rs.slice(0, 2).filter((q) => q.status === 200).length <= 1, 'aprovou e rejeitou');
        if (rs[0].status === 200) assert.deepStrictEqual([d.status, d.motivo_rejeicao], ['aprovado', null]);
        if (rs[1].status === 200) assert.deepStrictEqual([d.status, d.aprovado_por], ['rejeitado', null]);
      }
    });

    await test('id que nao existe ou "12abc": 404 em todas', async () => {
      const x = await he(); const NAO = 'Registro de horas extras não encontrado. Atualize a lista.';
      for (const id of ['999999', `${x.id}abc`, '0']) {
        await recusa(ped('put', `/horas-extras/${id}`, { horas_extras: 1 }), 404, NAO);
        await recusa(ped('put', `/horas-extras/${id}/aprovar`, {}), 404, NAO);
        await recusa(ped('put', `/horas-extras/${id}/rejeitar`, { motivo: 'X' }), 404, NAO);
        await recusa(ped('put', `/controle-presenca/${id}`, { observacoes: 'X' }), 404, 'Registro de presença não encontrado. Atualize a lista.');
        await recusa(ped('put', `/atividades-colaboradores/${id}`, { status: 'concluida' }), 404, 'Atividade não encontrada');
      }
      assert.strictEqual((await linha('horas_extras', x.id)).status, 'pendente');
    });

    // ── Etapa 379 (RN-379.04/05): quem aprova e ninguem aprova a propria ──
    const SO_ADM_APROVA = 'Só o administrador do sistema ou do Operacional pode aprovar hora extra.';
    const LANCOU = 'Você lançou esta hora extra e não pode aprová-la. Peça a outro gestor.';
    const E_SUA = 'Esta hora extra é sua e não pode ser aprovada por você. Peça a outro gestor.';

    await test('[RN-379.04] aprovar: so o administrador do sistema ou do Operacional; quem so tem o modulo e o administrador de outro modulo, 403 sem gravar', async () => {
      const x = await he();
      for (const u of [COMUM, OUTRO_LIDER]) await como(u, () => recusa(ped('put', `/horas-extras/${x.id}/aprovar`, {}), 403, SO_ADM_APROVA));
      assert.deepStrictEqual(await linha('horas_extras', x.id), x, 'nada mudou');
      await ok(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: x.updated_at }));
      assert.deepStrictEqual([(await linha('horas_extras', x.id)).status, (await linha('horas_extras', x.id)).aprovado_por], ['aprovado', 11]);
      const y = await he();
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${y.id}/aprovar`, {})));
      assert.strictEqual((await linha('horas_extras', y.id)).aprovado_por, 12);
    });

    await test('[RN-379.05] quem lancou nao aprova (nem o administrador); outro gestor aprova; rejeitar a que lancou continua permitido', async () => {
      const x = await he({ por: LIDER });
      assert.strictEqual(x.registrado_por, 11, 'grava quem lancou');
      await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, {}), 403, LANCOU);
      assert.strictEqual((await linha('horas_extras', x.id)).status, 'pendente');
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}/aprovar`, {})));
      const y = await he({ por: ADMIN });
      await como(ADMIN, () => recusa(ped('put', `/horas-extras/${y.id}/aprovar`, {}), 403, LANCOU));
      await ok(ped('put', `/horas-extras/${y.id}/aprovar`, {}));
      const z = await he({ por: LIDER });
      await ok(ped('put', `/horas-extras/${z.id}/rejeitar`, { motivo: 'LANCEI ERRADO' }));
      assert.strictEqual((await linha('horas_extras', z.id)).status, 'rejeitado');
      // o corpo do pedido nao troca quem lancou
      const { id } = await como(COMUM, () => ok(ped('post', '/horas-extras', { colaborador_id: x.colaborador_id, data: '2026-12-19', horas_extras: 1, registrado_por: 11 })));
      assert.strictEqual((await linha('horas_extras', id)).registrado_por, 10);
    });

    await test('[RN-379.05] o colaborador da hora extra (o e-mail do cadastro e o do usuario, sem caixa nem espaco) nao a aprova; outro gestor aprova', async () => {
      const eu = await pessoa();
      await dbRun(db, 'UPDATE colaboradores SET email = ? WHERE id = ?', ['  L@T.COM ', eu]);
      const x = await he({ colaborador_id: eu });
      await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, {}), 403, E_SUA);
      assert.strictEqual((await linha('horas_extras', x.id)).status, 'pendente');
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}/aprovar`, {})));
      // e-mail vazio no cadastro nao casa com ninguem
      const semEmail = await pessoa();
      await dbRun(db, "UPDATE colaboradores SET email = '' WHERE id = ?", [semEmail]);
      const y = await he({ colaborador_id: semEmail });
      await como({ ...LIDER, email: '' }, () => ok(ped('put', `/horas-extras/${y.id}/aprovar`, {})));
    });

    await test('[RN-379.05] a lista diz, para quem pergunta, qual e propria — sem mostrar o e-mail do colaborador', async () => {
      const eu = await pessoa();
      await dbRun(db, 'UPDATE colaboradores SET email = ? WHERE id = ?', ['l@t.com', eu]);
      const [minhaPorLancar, minhaPorSer, deOutro] = [await he({ por: LIDER }), await he({ colaborador_id: eu }), await he()];
      const lista = await ok(ped('get', '/horas-extras?status=pendente'));
      const de = (id) => lista.find((y) => y.id === id);
      assert.deepStrictEqual([de(minhaPorLancar.id).propria, de(minhaPorSer.id).propria, de(deOutro.id).propria], [1, 1, 0]);
      assert.ok(lista.every((y) => !('colaborador_email' in y) && !('email' in y)), 'a lista nao leva o e-mail');
      const doComum = await como(COMUM, () => ok(ped('get', '/horas-extras?status=pendente')));
      assert.deepStrictEqual([doComum.find((y) => y.id === minhaPorLancar.id).propria, doComum.find((y) => y.id === deOutro.id).propria], [0, 1]);
    });

    await test('[B1916] o colaborador ligado ao usuario: a ligacao vence o e-mail (minha com outro e-mail; de outro com o meu e-mail, nao)', async () => {
      const [meu, deOutro] = [await pessoa(), await pessoa()];
      await dbRun(db, 'UPDATE colaboradores SET email = ?, usuario_id = 11 WHERE id = ?', ['nada@t.com', meu]);
      await dbRun(db, 'UPDATE colaboradores SET email = ?, usuario_id = 12 WHERE id = ?', ['l@t.com', deOutro]);
      const [x, y] = [await he({ colaborador_id: meu }), await he({ colaborador_id: deOutro })];
      const lista = await ok(ped('get', '/horas-extras?status=pendente'));
      assert.deepStrictEqual([lista.find((h) => h.id === x.id).propria, lista.find((h) => h.id === y.id).propria], [1, 0]);
      assert.ok(lista.every((h) => !('colaborador_usuario_id' in h)), 'a lista nao leva a ligacao');
      await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, {}), 403, E_SUA);
      await ok(ped('put', `/horas-extras/${y.id}/aprovar`, {}));
      const z = await he({ colaborador_id: deOutro });
      await como(ADMIN, () => recusa(ped('put', `/horas-extras/${z.id}/aprovar`, {}), 403, E_SUA));
    });

    // Etapa 384 (RN-384.02): o valor da hora extra e dado de salario — na lista, so para quem administra o Operacional
    await test('[RN-384.02] a lista leva o valor por hora e o total so para quem administra; quem so tem o modulo nao recebe os dois', async () => {
      const x = await he();
      const doLider = (await ok(ped('get', '/horas-extras'))).find((y) => y.id === x.id);
      assert.deepStrictEqual([doLider.valor_hora_extra, doLider.valor_total], [30.5, 61]);
      const doAdmin = (await como(ADMIN, () => ok(ped('get', '/horas-extras')))).find((y) => y.id === x.id);
      assert.deepStrictEqual([doAdmin.valor_hora_extra, doAdmin.valor_total], [30.5, 61]);
      const doComum = await como(COMUM, () => ok(ped('get', '/horas-extras')));
      assert.ok(doComum.length > 0 && doComum.some((y) => y.id === x.id), 'a lista do comum veio vazia (o teste nao provaria nada)');
      assert.ok(doComum.every((y) => !('valor_hora_extra' in y) && !('valor_total' in y)), JSON.stringify(doComum[0]));
      assert.deepStrictEqual(Object.keys(doComum.find((y) => y.id === x.id)).sort(), Object.keys(doLider).filter((k) => !['valor_hora_extra', 'valor_total'].includes(k)).sort());
    });

    // Seguranca 1 (resto da RN-384.02): o valor por hora e dado de salario — no registro, o de quem nao administra e ignorado (como o CPF e o
    // salario do colaborador), sem recusa: o registro vale, sem valor e com total zero, e quem administra completa na correcao
    await test('[RN-384.02] registrar: o valor por hora de quem nao administra e ignorado (sem valor, total zero); o de quem administra vale', async () => {
      const p = await pessoa();
      const corpo = { colaborador_id: p, data: '2026-12-18', horas_extras: '2', valor_hora_extra: '999', motivo: 'ENTREGA' };
      for (const u of [COMUM, OUTRO_LIDER]) {
        const { id } = await como(u, () => ok(ped('post', '/horas-extras', corpo)));
        const g = await linha('horas_extras', id);
        assert.deepStrictEqual([g.horas_extras, g.valor_hora_extra, g.valor_total, g.registrado_por, g.status], [2, null, 0, u.id, 'pendente'], u.nome);
      }
      for (const u of [LIDER, ADMIN]) {
        const { id } = await como(u, () => ok(ped('post', '/horas-extras', corpo)));
        const g = await linha('horas_extras', id);
        assert.deepStrictEqual([g.valor_hora_extra, g.valor_total], [999, 1998], u.nome);
      }
      // o valor ignorado nao passa pela leitura: negativo de quem nao administra tambem nao recusa (nao ha valor a conferir)
      const { id } = await como(COMUM, () => ok(ped('post', '/horas-extras', { ...corpo, valor_hora_extra: -1 })));
      assert.strictEqual((await linha('horas_extras', id)).valor_hora_extra, null);
    });

    // Etapa 384 (RN-384.03): quem corrigiu a hora extra nao a aprova (corrigir e aprovar sozinho seria aprovar o proprio numero)
    await test('[RN-384.03] quem corrigiu nao aprova (nem o administrador do sistema); outro administrador aprova; correcao sem mudanca nao conta', async () => {
      const CORRIGIU = 'Quem corrigiu a hora extra não pode aprová-la. Peça a outro administrador.';
      const x = await he();
      await ok(ped('put', `/horas-extras/${x.id}`, { horas_extras: '3', updated_at: x.updated_at }));
      const corrigida = await linha('horas_extras', x.id);
      assert.strictEqual(corrigida.corrigido_por, LIDER.id);
      await recusa(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: corrigida.updated_at }), 403, CORRIGIU);
      assert.deepStrictEqual(await linha('horas_extras', x.id), corrigida, 'nada gravado');
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${x.id}/aprovar`, { updated_at: corrigida.updated_at })));
      assert.strictEqual((await linha('horas_extras', x.id)).aprovado_por, ADMIN.id);
      // o administrador do sistema que corrigiu tambem nao aprova
      const y = await he();
      await como(ADMIN, () => ok(ped('put', `/horas-extras/${y.id}`, { motivo: 'OUTRO' })));
      await como(ADMIN, () => recusa(ped('put', `/horas-extras/${y.id}/aprovar`, {}), 403, CORRIGIU));
      await ok(ped('put', `/horas-extras/${y.id}/aprovar`, {}));
      // salvar sem mudar nada nao e correcao
      const z = await he();
      await ok(ped('put', `/horas-extras/${z.id}`, { horas_extras: '2' }));
      assert.strictEqual((await linha('horas_extras', z.id)).corrigido_por, null);
      await ok(ped('put', `/horas-extras/${z.id}/aprovar`, {}));
    });

    // ── presenca ──
    await test('[RN-FB.07] as horas do dia: desconta o almoco, passa da meia-noite, e recusa o horario trocado', async () => {
      const c = (e, s, foi, voltou) => { const r = calcularHoras({ hora_entrada: e, hora_saida: s, hora_saida_almoco: foi, hora_entrada_almoco: voltou }); return [r.horas_trabalhadas, r.horas_extras]; };
      assert.deepStrictEqual(c('08:00', '17:00', '12:00', '13:00'), [8, 0]);
      assert.deepStrictEqual(c('08:00', '19:00', '12:00', '13:00'), [10, 2]);
      assert.deepStrictEqual(c('08:00', '12:30'), [4.5, 0]);
      assert.deepStrictEqual(c('22:00', '06:00'), [8, 0]);
      assert.deepStrictEqual(c('22:00', '07:00', '23:30', '00:30'), [8, 0]);
      assert.deepStrictEqual(c('19:00', '07:00', '01:00', '02:00'), [11, 3]);
      assert.deepStrictEqual(c('08:00', null, '12:00', '13:00'), [0, 0]);
      const TROCADO = 'A saída está antes da entrada. Confira os horários; um turno que passa da meia-noite pode ter até 13 horas.';
      for (const [a, f] of [[['17:00', '08:00'], TROCADO], [['08:00', '08:00'], TROCADO], [['07:00', '21:00'], 'O turno passa de 13 horas. Confira os horários.'], [[null, '17:00'], 'Informe a hora de entrada.'],
        [['08:00', '17:00', '12:00', null], 'Informe a saída e o retorno do almoço, ou deixe os dois em branco.'], [['08:00', '17:00', '13:00', '12:00'], 'O retorno do almoço precisa ser depois da saída para o almoço.'],
        [['08:00', '17:00', '12:00', '18:00'], 'O almoço precisa ficar entre a entrada e a saída.'], [['08:00', '17:00', '08:00', '09:00'], 'O almoço precisa ficar entre a entrada e a saída.']]) {
        assert.throws(() => c(...a), (e) => { assert.strictEqual(e.mensagemUsuario, f, JSON.stringify(a)); return true; });
      }
    });

    const dia = async (extra = {}) => {
      const colaborador_id = extra.colaborador_id || await pessoa();
      const r = await ok(ped('post', '/controle-presenca', { colaborador_id, data: '2026-12-18', hora_entrada: '08:00', hora_saida: '17:00', hora_saida_almoco: '12:00', hora_entrada_almoco: '13:00', status: 'presente', motivo_ausencia: '', observacoes: '', ...extra }));
      return linha('controle_presenca', r.id);
    };
    const JA = 'Este colaborador já tem um registro de presença neste dia.';

    await test('[RN-FB.06] registrar de novo o mesmo dia completa o que falta e nao troca o que esta gravado', async () => {
      const p = await pessoa(); const base = { colaborador_id: p, hora_saida: '', hora_saida_almoco: '', hora_entrada_almoco: '' };
      const manha = await dia({ ...base, observacoes: 'CHUVA', status: 'atraso' });
      assert.deepStrictEqual([manha.hora_saida, manha.horas_trabalhadas], [null, 0]);
      await como(COMUM, () => ok(ped('post', '/controle-presenca', { colaborador_id: p, data: '2026-12-18', hora_entrada: '', hora_saida: '17:00', hora_saida_almoco: '12:00', hora_entrada_almoco: '13:00', status: 'presente' })));
      const tarde = await linha('controle_presenca', manha.id);
      assert.deepStrictEqual([tarde.hora_entrada, tarde.hora_saida, tarde.horas_trabalhadas, tarde.observacoes, tarde.status], ['08:00', '17:00', 8, 'CHUVA', 'atraso']);
      const frase = `${JA} Só o que está em branco pode ser completado; para mudar o resto, peça ao administrador do sistema ou do Operacional.`;
      for (const troca of [{ hora_saida: '18:00' }, { hora_entrada: '07:00' }, { status: 'ausente' }]) {
        await recusa(ped('post', '/controle-presenca', { colaborador_id: p, data: '2026-12-18', ...troca }), 409, frase);
      }
      assert.deepStrictEqual(await linha('controle_presenca', manha.id), tarde);
      assert.strictEqual((await dbAll(db, 'SELECT id FROM controle_presenca WHERE colaborador_id = ?', [p])).length, 1);
    });

    await test('[RN-FB.05] corrigir a presenca: so quem administra; refaz as horas e registra em Logs; sem mudanca, sem registro', async () => {
      const x = await dia();
      for (const u of [COMUM, OUTRO_LIDER]) await como(u, () => recusa(ped('put', `/controle-presenca/${x.id}`, { hora_saida: '20:00' }), 403, SO_ADM));
      const logs = await quantosLogs();
      const form = { colaborador_id: String(x.colaborador_id), data: x.data, hora_entrada: '08:00', hora_saida: '17:00', hora_entrada_almoco: '13:00', hora_saida_almoco: '12:00', status: 'presente', motivo_ausencia: '', observacoes: '', updated_at: x.updated_at };
      await ok(ped('put', `/controle-presenca/${x.id}`, form));
      assert.strictEqual(await quantosLogs(), logs);
      const r = await ok(ped('put', `/controle-presenca/${x.id}`, { ...form, hora_saida: '19:30' }));
      assert.deepStrictEqual([r.horas_trabalhadas, r.horas_extras], [10.5, 2.5]);
      const log = await ultimoLog();
      assert.deepStrictEqual([log.usuario_id, log.modulo, log.acao, log.detalhes], [11, 'operacional', 'corrigir_presenca',
        `Presença de ${await nomeDe(x.colaborador_id)} em 18/12/2026 corrigida: saída de 17:00 para 19:30; horas trabalhadas de 8h para 10,5h; horas extras de 0h para 2,5h.`]);
      await recusa(ped('put', `/controle-presenca/${x.id}`, { ...form, hora_saida: '18:00' }), 409, 'Este registro de presença foi alterado enquanto estava aberto aqui. Atualize a lista e tente de novo.');
      for (const h of ['25:00', '8:00', 'abc', 800]) await recusa(ped('put', `/controle-presenca/${x.id}`, { hora_saida: h }), 400, 'Horário inválido: saída.');
      await recusa(ped('put', `/controle-presenca/${x.id}`, { status: 'sumiu' }), 400, 'Escolha a situação da lista.');
      assert.strictEqual((await linha('controle_presenca', x.id)).hora_saida, '19:30');
    });

    await test('[RN-FB.05] duas correcoes ao mesmo tempo: uma so grava', async () => {
      const x = await dia();
      const rs = await Promise.all(['18:00', '19:00'].map((hora_saida) => ped('put', `/controle-presenca/${x.id}`, { hora_saida })));
      assert.deepStrictEqual(rs.map((r) => r.status).sort(), [200, 409]);
    });

    await test('[RN-FB.05] mudar para o dia ou o colaborador que ja tem registro e recusado; ausente fica sem horario; a conta antiga e refeita ao salvar', async () => {
      const x = await dia(); const y = await dia({ colaborador_id: x.colaborador_id, data: '2026-12-17' }); const z = await dia();
      await recusa(ped('put', `/controle-presenca/${y.id}`, { data: '2026-12-18' }), 409, JA);
      await recusa(ped('put', `/controle-presenca/${z.id}`, { colaborador_id: x.colaborador_id }), 409, JA);
      await ok(ped('put', `/controle-presenca/${z.id}`, { status: 'ausente', motivo_ausencia: 'ATESTADO' }));
      const a = await linha('controle_presenca', z.id);
      assert.deepStrictEqual([a.status, a.motivo_ausencia, a.hora_entrada, a.hora_saida, a.horas_trabalhadas], ['ausente', 'ATESTADO', null, null, 0]);
      await dbRun(db, 'UPDATE controle_presenca SET horas_trabalhadas = 10, horas_extras = 2 WHERE id = ?', [x.id]); // como a conta antiga gravava
      await ok(ped('put', `/controle-presenca/${x.id}`, { hora_saida: '17:00' }));
      assert.deepStrictEqual([(await linha('controle_presenca', x.id)).horas_trabalhadas, (await linha('controle_presenca', x.id)).horas_extras], [8, 0]);
    });

    // ── atividade ──
    const disp = async (id) => (await dbGet(db, 'SELECT disponivel FROM colaboradores WHERE id = ?', [id])).disponivel;
    const ativ = async (extra = {}) => {
      const { id } = await ok(ped('post', '/atividades-colaboradores', { colaborador_id: await pessoa(), os_id: 1, item_id: 1, tipo_atividade: 'solda', data_inicio: '2026-12-10T08:00', ...extra }));
      return linha('atividades_colaboradores', id);
    };
    const ALT = 'Esta atividade foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';

    await test('[RN-FB.09] corrigir a atividade em andamento: colaborador, OS e inicio; a disponibilidade acompanha; registra em Logs', async () => {
      const x = await ativ(); const novo = await pessoa();
      assert.deepStrictEqual([await disp(x.colaborador_id), await disp(novo)], [0, 1]);
      await como(COMUM, () => ok(ped('put', `/atividades-colaboradores/${x.id}`, { colaborador_id: String(novo), os_id: '2', item_id: 1, data_inicio: '2026-12-10T07:30', updated_at: x.updated_at })));
      const d = await linha('atividades_colaboradores', x.id);
      assert.deepStrictEqual([d.colaborador_id, d.os_id, d.item_id, d.data_inicio, d.status, d.tipo_atividade], [novo, 2, null, '2026-12-10T07:30', 'em_andamento', 'solda']);
      assert.deepStrictEqual([await disp(x.colaborador_id), await disp(novo)], [1, 0]);
      const [de, para] = [await nomeDe(x.colaborador_id), await nomeDe(novo)];
      const log = await ultimoLog();
      assert.deepStrictEqual([log.usuario_id, log.acao, log.detalhes], [10, 'corrigir_atividade',
        `Atividade nº ${x.id} de ${de} corrigida: colaborador de ${de} para ${para}; OS de OS-1 para OS-2; início de 10/12/2026 08:00 para 10/12/2026 07:30.`]);
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { os_id: '' }));
      assert.strictEqual((await linha('atividades_colaboradores', x.id)).os_id, null);
    });

    await test('[RN-FB.09] quem ainda tem outra atividade continua ocupado; recusas sem gravar', async () => {
      const x = await ativ(); await ativ({ colaborador_id: x.colaborador_id }); const novo = await pessoa();
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { colaborador_id: novo }));
      assert.strictEqual(await disp(x.colaborador_id), 0);
      const antes = await linha('atividades_colaboradores', x.id);
      const put = (c) => ped('put', `/atividades-colaboradores/${x.id}`, c);
      await recusa(put({ colaborador_id: 99999 }), 400, 'Colaborador não encontrado. Escolha um da lista.');
      for (const os_id of [99999, '2abc']) await recusa(put({ os_id }), 400, 'OS não encontrada. Escolha uma da lista.');
      await recusa(put({ data_inicio: '' }), 400, 'Informe a data e a hora de início.');
      for (const data_inicio of ['2026-12-10', '2026-02-30T08:00', '2026-12-10T25:00', 'ontem']) await recusa(put({ data_inicio }), 400, 'Data e hora de início inválidas.');
      await recusa(put({ data_inicio: '2099-01-01T08:00' }), 400, 'O início da atividade não pode ser no futuro.');
      await recusa(ped('post', '/atividades-colaboradores', { colaborador_id: novo, tipo_atividade: 'solda', data_inicio: '2099-01-01T08:00' }), 400, 'O início da atividade não pode ser no futuro.');
      await recusa(put({ horas_previstas: -1 }), 400, 'As horas previstas não podem ser negativas.');
      await recusa(put({ descricao: 'X', updated_at: 'velha' }), 409, ALT);
      assert.deepStrictEqual(await linha('atividades_colaboradores', x.id), antes);
    });

    // Etapa 385 (RN-385.01, M1, B1922): a situacao so entre as da tela; a concluida ou cancelada nao volta (nem muda de uma para a outra)
    await test('[RN-385.01] a situacao da atividade: so as da tela; a concluida e a cancelada nao reabrem; descricao e observacoes continuam', async () => {
      const LISTA = 'Escolha a situação da atividade da lista (Em andamento, Concluída ou Cancelada).';
      const x = await ativ();
      for (const status of ['pausada', 'CONCLUIDA', 'aprovado', 7]) await recusa(ped('put', `/atividades-colaboradores/${x.id}`, { status }), 400, LISTA);
      await recusa(ped('post', '/atividades-colaboradores', { colaborador_id: x.colaborador_id, tipo_atividade: 'solda', data_inicio: '2026-12-10T08:00', status: 'pausada' }), 400, LISTA);
      assert.strictEqual((await linha('atividades_colaboradores', x.id)).status, 'em_andamento');
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { status: '' })); // vazio = em andamento (RN-163.01)
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { status: 'concluida', data_fim: '2026-12-10T12:00' }));
      const concluida = await linha('atividades_colaboradores', x.id);
      const REABRIR = 'Esta atividade já está concluída e não pode mudar de situação. Para continuar o trabalho, registre uma nova atividade.';
      for (const status of ['em_andamento', '', 'cancelada']) await recusa(ped('put', `/atividades-colaboradores/${x.id}`, { status }), 409, REABRIR);
      assert.deepStrictEqual(await linha('atividades_colaboradores', x.id), concluida, 'nada gravado');
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { status: 'concluida', descricao: 'AJUSTE FINAL', observacoes: 'OK' }));
      assert.deepStrictEqual([(await linha('atividades_colaboradores', x.id)).status, (await linha('atividades_colaboradores', x.id)).descricao], ['concluida', 'AJUSTE FINAL']);
      const y = await ativ();
      await ok(ped('put', `/atividades-colaboradores/${y.id}`, { status: 'cancelada' }));
      await recusa(ped('put', `/atividades-colaboradores/${y.id}`, { status: 'em_andamento' }), 409,
        'Esta atividade já está cancelada e não pode mudar de situação. Para continuar o trabalho, registre uma nova atividade.');
    });

    await test('[RN-FB.10] a finalizada nao muda de colaborador, OS nem inicio; finalizar de uma lista velha e recusado; fim antes do inicio tambem', async () => {
      const x = await ativ(); const novo = await pessoa();
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { colaborador_id: novo }));
      await recusa(ped('put', `/atividades-colaboradores/${x.id}`, { ...x, status: 'concluida', data_fim: '2026-12-10T12:00:00.000Z' }), 409, ALT);
      assert.strictEqual((await linha('atividades_colaboradores', x.id)).colaborador_id, novo, 'a lista velha desfez a correcao');
      const TARDE = 'O início desta atividade está depois do fim. Corrija o início antes de finalizar.';
      await recusa(ped('put', `/atividades-colaboradores/${x.id}`, { status: 'concluida', data_fim: '2026-12-10T10:59:00.000Z' }), 400, TARDE); // 07:59 de Brasilia
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { status: 'concluida', data_fim: '2026-12-10T11:01:00.000Z' })); // 08:01
      const FRASE = 'Só a atividade em andamento pode ter o colaborador, a OS, o início ou as horas previstas corrigidos.';
      for (const c of [{ colaborador_id: x.colaborador_id }, { os_id: 2 }, { data_inicio: '2026-12-09T08:00' }]) await recusa(ped('put', `/atividades-colaboradores/${x.id}`, c), 409, FRASE);
      const d = await linha('atividades_colaboradores', x.id);
      await ok(ped('put', `/atividades-colaboradores/${x.id}`, { ...d, descricao: 'SOLDA DA BASE' })); // a descricao continua editavel
      assert.strictEqual((await linha('atividades_colaboradores', x.id)).descricao, 'SOLDA DA BASE');
    });

    // ── historico ──
    await test('[RN-FB.12] apontar guarda quem estava logado; o historico do item vem do mais novo para o mais antigo, so dele', async () => {
      const p = await pessoa();
      await como(COMUM, () => ok(ped('post', '/producao/apontar', { item_id: 1, os_id: 1, etapa: 'Corte', percentual_conclusao: 40, colaborador_id: p, quantidade: 3, observacoes: 'OK' })));
      await ok(ped('post', '/producao/apontar', { item_id: 1, os_id: 1, etapa: 'Usinagem', percentual_conclusao: 'x' }));
      await ok(ped('post', '/producao/apontar', { item_id: 2, os_id: 2, etapa: 'Corte' }));
      const h = await ok(ped('get', '/producao/item/1/historico'));
      assert.deepStrictEqual(h.map((x) => [x.etapa, x.percentual_conclusao, x.quantidade, x.colaborador_nome, x.usuario_nome]), [['Usinagem', 0, null, null, 'Lider'], ['Corte', 40, 3, await nomeDe(p), 'Comum']]);
      assert.deepStrictEqual(await ok(ped('get', '/producao/item/1abc/historico')), []);
      await recusa(ped('post', '/producao/apontar', { item_id: 1, os_id: 1, etapa: 'Corte', quantidade: -3 }), 400, 'A quantidade apontada não pode ser negativa.');
      await recusa(ped('post', '/producao/apontar', { item_id: 1, os_id: 2, etapa: 'Corte' }), 404, 'Este item não está mais na OS. Atualize o quadro.');
      assert.strictEqual((await dbAll(db, 'SELECT id FROM status_fabricacao')).length, 3);
    });
  } finally { await close(); }
  terminou = true;
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
