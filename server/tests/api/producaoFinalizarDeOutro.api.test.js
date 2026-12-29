/**
 * Etapa 384 (RN-384.06, B1921) — finalizar o apontamento ou a parada de OUTRA pessoa, na Produção, e só do supervisor ou do administrador da
 * Produção (perfil SUPERVISOR ou ADMIN_PRODUCAO: o administrador do sistema e o do módulo Operacional já são ADMIN_PRODUCAO). Quem abriu
 * finaliza o seu; o operador não finaliza o do colega (403 literal, nada gravado); o registro antigo, sem quem abriu, segue como antes.
 * A conferência vai no WHERE do próprio UPDATE, que também passa a exigir o registro ainda aberto (dois finalizar juntos: um vale).
 *
 * Pelas rotas reais (`routes/producao.js`, com o `requirePermission` da Produção de verdade), num express mínimo sobre SQLite em memória.
 * Executar: cd server && node tests/api/producaoFinalizarDeOutro.api.test.js
 */
const assert = require('assert');
const express = require('express');
const request = require('supertest');
const sqlite3 = require('sqlite3');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); }
}

const ANA = { id: 21, nome: 'Ana', role: 'usuario' }; // OPERADOR (o padrao)
const BETO = { id: 22, nome: 'Beto', role: 'usuario' }; // OPERADOR
const SUPER = { id: 23, nome: 'Sup', role: 'usuario', perfil_producao: 'SUPERVISOR' };
const LIDER = { id: 24, nome: 'Lider', role: 'usuario', admin_modulos: ['operacional'] }; // ADMIN_PRODUCAO
const APONT = 'Só quem iniciou o apontamento, o supervisor ou o administrador da Produção pode finalizá-lo.';
const PARADA = 'Só quem iniciou a parada, o supervisor ou o administrador da Produção pode finalizá-la.';

(async () => {
  console.log('\n=== Etapa 384: finalizar o apontamento e a parada de outra pessoa ===\n');
  const db = new sqlite3.Database(':memory:');
  // as tabelas CORE que as consultas da Producao leem (index.js), na forma minima
  await dbRun(db, 'CREATE TABLE colaboradores (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT)');
  await dbRun(db, 'CREATE TABLE ordens_servico (id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT, status TEXT, cliente_id INTEGER, projeto_id INTEGER)');
  await dbRun(db, 'CREATE TABLE clientes (id INTEGER PRIMARY KEY AUTOINCREMENT, razao_social TEXT)');
  let usuario = ANA;
  const app = express();
  app.use(express.json());
  require('../../routes/producao')(app, db, (req, _res, next) => { req.user = { ...usuario }; next(); }, () => (_req, _res, next) => next());
  const como = async (u, fn) => { const antes = usuario; usuario = u; try { return await fn(); } finally { usuario = antes; } };
  // o schema nasce no primeiro pedido
  for (let i = 0; i < 50; i += 1) {
    const r = await request(app).get('/api/producao/apontamentos');
    if (r.status === 200) break;
    await new Promise((ok) => setTimeout(ok, 100));
    if (i === 49) throw new Error(`o schema da Producao nao subiu: ${JSON.stringify(r.body)}`);
  }
  const maq = (await dbRun(db, "INSERT INTO producao_maquinas (codigo, nome, status, ativo) VALUES ('MQ384', 'Torno', 'disponivel', 1)")).lastID;
  const op = (await dbRun(db, `INSERT INTO producao_ops (numero_op, produto_descricao, quantidade_planejada, quantidade_produzida, quantidade_refugo, status, ativo)
    VALUES ('OP-384', 'Eixo', 1000, 0, 0, 'em_producao', 1)`)).lastID;
  const abrirApontamento = async (u) => {
    const r = await como(u, () => request(app).post('/api/producao/apontamentos/iniciar').send({ op_id: op, maquina_id: maq }));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  };
  const abrirParada = async (u) => {
    await dbRun(db, 'UPDATE producao_paradas SET data_fim = CURRENT_TIMESTAMP WHERE data_fim IS NULL');
    const r = await como(u, () => request(app).post('/api/producao/paradas/iniciar').send({ maquina_id: maq, motivo_texto: 'TROCA' }));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  };
  const fimAp = (id, corpo = { quantidade_produzida: 5 }) => request(app).post(`/api/producao/apontamentos/${id}/finalizar`).send(corpo);
  const fimPa = (id) => request(app).post(`/api/producao/paradas/${id}/finalizar`).send({});
  const produzida = async () => (await dbGet(db, 'SELECT quantidade_produzida AS q FROM producao_ops WHERE id = ?', [op])).q;

  try {
    await test('[RN-384.06] apontamento: o operador nao finaliza o do colega (403 literal, nada gravado); quem abriu finaliza o seu', async () => {
      const id = await abrirApontamento(ANA);
      const antes = await produzida();
      const r = await como(BETO, () => fimAp(id));
      assert.deepStrictEqual([r.status, r.body.error], [403, APONT]);
      assert.strictEqual((await dbGet(db, 'SELECT data_fim FROM producao_apontamentos WHERE id = ?', [id])).data_fim, null, 'finalizou');
      assert.strictEqual(await produzida(), antes, 'somou na OP');
      assert.strictEqual((await como(ANA, () => fimAp(id))).status, 200);
      assert.strictEqual(await produzida(), antes + 5);
    });

    await test('[RN-384.06] apontamento: o supervisor e o administrador da Producao finalizam o de outra pessoa', async () => {
      for (const u of [SUPER, LIDER]) {
        const id = await abrirApontamento(ANA);
        const r = await como(u, () => fimAp(id));
        assert.strictEqual(r.status, 200, `${u.nome}: ${JSON.stringify(r.body)}`);
      }
    });

    await test('[RN-384.06] apontamento antigo (sem quem abriu) segue como antes; o ja finalizado continua recusado', async () => {
      const id = await abrirApontamento(ANA);
      await dbRun(db, 'UPDATE producao_apontamentos SET usuario_id = NULL WHERE id = ?', [id]);
      assert.strictEqual((await como(BETO, () => fimAp(id))).status, 200);
      const r = await como(BETO, () => fimAp(id));
      assert.deepStrictEqual([r.status, r.body.error], [400, 'Apontamento já finalizado']);
    });

    await test('[RN-384.06] dois finalizar do mesmo apontamento ao mesmo tempo: um vale, a OP soma uma vez', async () => {
      const id = await abrirApontamento(ANA);
      const antes = await produzida();
      const rs = await como(ANA, () => Promise.all([fimAp(id), fimAp(id), fimAp(id)]));
      assert.deepStrictEqual(rs.map((r) => r.status).sort(), [200, 400, 400]);
      assert.strictEqual(await produzida(), antes + 5);
    });

    await test('[RN-384.06] parada: o operador nao finaliza a do colega (403 literal, nada gravado); quem abriu, o supervisor e o administrador finalizam', async () => {
      const id = await abrirParada(ANA);
      const r = await como(BETO, () => fimPa(id));
      assert.deepStrictEqual([r.status, r.body.error], [403, PARADA]);
      assert.strictEqual((await dbGet(db, 'SELECT data_fim FROM producao_paradas WHERE id = ?', [id])).data_fim, null, 'finalizou');
      assert.strictEqual((await dbGet(db, 'SELECT status FROM producao_maquinas WHERE id = ?', [maq])).status, 'parada');
      assert.strictEqual((await como(ANA, () => fimPa(id))).status, 200);
      for (const u of [SUPER, LIDER]) {
        const outra = await abrirParada(ANA);
        assert.strictEqual((await como(u, () => fimPa(outra))).status, 200, u.nome);
      }
      const antiga = await abrirParada(ANA);
      await dbRun(db, 'UPDATE producao_paradas SET usuario_id = NULL WHERE id = ?', [antiga]);
      assert.strictEqual((await como(BETO, () => fimPa(antiga))).status, 200);
    });
  } finally {
    await new Promise((ok) => db.close(ok));
  }
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
