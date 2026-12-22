/**
 * Etapa 361 (RN-361.01 a 06; B1783 a B1788) — a validade de uso do EPI e o alerta de troca.
 *
 * - O cadastro do material (porta do Compras) ganha `epi_dias_uso` (inteiro 1..3650 ou vazio).
 * - A entrega GRAVA os dias do cadastro (coluna `dias_uso`, no INSERT da tabela append-only); a ficha devolve `dias_uso` e
 *   `data_troca` (dia de Brasilia da entrega + dias). Os dias entram no HMAC so quando preenchidos.
 * - A central de alertas ganha `EPI_TROCA_VENCENDO` (so para `entregar_epi`, sem e-mail na varredura).
 *
 * Datas: tudo relativo ao dia de Brasilia de HOJE (`diaLocal.hojeLocalISO`), com as entregas gravadas ao meio-dia de Brasilia (15:00Z);
 * a virada de dia da conta (entrega as 22h30 de Brasilia) e provada num instante FIXO.
 *
 * Executar: cd server && node tests/api/epiValidadeDeUso.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { wrapDatabase } = require('../../services/sqliteConcurrency');
const stockService = require('../../services/almoxarifado/stockService');
const diaLocal = require('../../services/diaLocal');

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e && e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`);
  }
}

const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const ADMIN_COMPRAS = { id: 3611, nome: 'Chefe de Compras E361', role: 'usuario', admin_modulos: ['compras'], email: 'c361@test.com' };
const ALMOXARIFE = { id: 3612, nome: 'Almox E361', role: 'user', email: 'a361@test.com', perfil_almoxarifado: 'ALMOXARIFE' };
const COMPRAS = { id: 3613, nome: 'Compras E361', role: 'user', email: 'p361@test.com', perfil_almoxarifado: 'COMPRAS' };
const GESTOR = { id: 3614, nome: 'Gestor E361', role: 'user', email: 'g361@test.com', perfil_almoxarifado: 'GESTOR' };

const LITERAL = 'Dados inválidos — Dias de uso do EPI: Dias de uso do EPI deve ser um número inteiro entre 1 e 3650';
const CHAVE = 'EPI_TROCA_VENCENDO';

(async () => {
  const t = await createTestApp({ user: ADMIN });
  const { app, db, setUser } = t;
  wrapDatabase(db);
  const epiTroca = require('../../services/almoxarifado/epiTroca');
  const epiService = require('../../services/almoxarifado/epiService');
  const alertRegistry = require('../../services/almoxarifado/alertRegistry');
  const queueService = require('../../services/almoxarifado/notificationQueueService');

  const HOJE = diaLocal.hojeLocalISO();
  const meioDia = (deslocamento) => `${diaLocal.somarDiasISO(HOJE, deslocamento)}T15:00:00.000Z`;
  const FAM = (await dbRun(db, "INSERT INTO familias_material_almoxarifado (codigo, nome, ativo) VALUES ('E361','Familia E361',1)")).lastID;

  let seq = 0;
  const criarEpi = async (dias = null) => {
    seq += 1;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, categoria, quantidade_atual, ativo, ca_numero, ca_validade,
      epi_dias_uso) VALUES (?, ?, 'EPIs', 0, 1, ?, '2099-01-01', ?)`, [`EPI-361-${seq}`, `Luva 361 ${seq}`, `CA-361-${seq}`, dias])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'ENTRADA', quantidade: 20, justificativa: 'carga' });
    return id;
  };
  const criarColab = async (nome, status = 'ativo') => {
    seq += 1;
    return (await dbRun(db, "INSERT INTO colaboradores (nome, matricula, cpf, status, setor) VALUES (?, ?, ?, ?, 'Solda')",
      [nome, `M-361-${seq}`, String(36100000000 + seq), status])).lastID;
  };
  const entregar = async (colabId, materialId) => {
    setUser(ADMIN);
    const c = await dbGet(db, 'SELECT matricula FROM colaboradores WHERE id = ?', [colabId]);
    const r = await request(app).post('/api/almoxarifado/epi/entregas')
      .field('colaborador_id', String(colabId)).field('material_id', String(materialId)).field('quantidade', '1')
      .field('confirmacao_matricula', c.matricula)
      .attach('assinatura', PNG_1PX, { filename: 'a.png', contentType: 'image/png' });
    assert.strictEqual(r.status, 201, `entrega: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  // Entrega direta (os triggers barram so UPDATE/DELETE): a data da entrega e os dias controlados pelo teste.
  let movFalso = 3610000;
  const entregaDireta = async (colabId, materialId, criadoEm, dias) => {
    movFalso += 1;
    const m = await dbGet(db, 'SELECT codigo, nome FROM materiais_almoxarifado WHERE id = ?', [materialId]);
    const c = await dbGet(db, 'SELECT nome, matricula FROM colaboradores WHERE id = ?', [colabId]);
    return (await dbRun(db, `INSERT INTO entregas_epi_almoxarifado (numero, colaborador_id, colaborador_nome, matricula, setor, material_id,
      material_codigo, material_nome, ca_numero, ca_validade, quantidade, movimentacao_id, entregue_por, entregue_por_nome, criado_em, dias_uso)
      VALUES (?, ?, ?, ?, 'Solda', ?, ?, ?, 'CA-X', '2099-01-01', 1, ?, 1, 'Admin Teste', ?, ?)`,
    [`EPI-D361-${movFalso}`, colabId, c.nome, c.matricula, materialId, m.codigo, m.nome, movFalso, criadoEm, dias])).lastID;
  };
  const ficha = async (colabId) => {
    setUser(ADMIN);
    const r = await request(app).get(`/api/almoxarifado/epi/ficha/${colabId}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const cartao = async (user) => {
    setUser(user);
    const r = await request(app).get('/api/almoxarifado/alertas/central');
    assert.strictEqual(r.status, 200, `central: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    return r.body.alertas.find((a) => a.chave === CHAVE) || null;
  };

  // ── RN-361.01: o campo no cadastro do Compras ─────────────────────────────────────────────────────────────────────────────
  await test('[RN-361.01] Compras grava epi_dias_uso no POST (180) e no PUT (90); vazio preserva; null limpa; omitido preserva', async () => {
    setUser(ADMIN_COMPRAS);
    let r = await request(app).post('/api/compras/materiais/cadastro').send({ codigo: 'E361-CAD-1', nome: 'Capacete E361', unidade: 'UN',
      categoria: 'EPIs', familia_id: FAM, epi_dias_uso: 180 });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const id = r.body.id;
    assert.strictEqual(r.body.epi_dias_uso, 180);
    const gravado = async () => (await dbGet(db, 'SELECT epi_dias_uso FROM materiais_almoxarifado WHERE id = ?', [id])).epi_dias_uso;
    r = await request(app).put(`/api/compras/materiais/cadastro/${id}`).send({ epi_dias_uso: '90' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(await gravado(), 90);
    r = await request(app).put(`/api/compras/materiais/cadastro/${id}`).send({ epi_dias_uso: '' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(await gravado(), 90, 'vazio e ausente: preserva');
    r = await request(app).put(`/api/compras/materiais/cadastro/${id}`).send({ nome: 'Capacete E361 b' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(await gravado(), 90, 'omitido preserva');
    r = await request(app).put(`/api/compras/materiais/cadastro/${id}`).send({ epi_dias_uso: null });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(await gravado(), null, 'null limpa');
  });

  await test('[RN-361.01] fora de 1..3650, fracionado ou texto -> 400 com a literal, nada gravado (POST e PUT)', async () => {
    setUser(ADMIN_COMPRAS);
    const antes = (await dbGet(db, 'SELECT COUNT(*) AS c FROM materiais_almoxarifado')).c;
    for (const v of [0, -5, 3651, 7.5, 'abc']) {
      const r = await request(app).post('/api/compras/materiais/cadastro').send({ codigo: `E361-X-${String(v)}`, nome: 'X', unidade: 'UN',
        categoria: 'EPIs', familia_id: FAM, epi_dias_uso: v });
      assert.strictEqual(r.status, 400, `POST ${v}: ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, LITERAL, `POST ${v}`);
    }
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) AS c FROM materiais_almoxarifado')).c, antes);
    const ok = await request(app).post('/api/compras/materiais/cadastro').send({ codigo: 'E361-LIM', nome: 'Limite', unidade: 'UN',
      categoria: 'EPIs', familia_id: FAM, epi_dias_uso: 3650 });
    assert.strictEqual(ok.status, 201, `3650 e o limite aceito: ${JSON.stringify(ok.body)}`);
    const r = await request(app).put(`/api/compras/materiais/cadastro/${ok.body.id}`).send({ epi_dias_uso: 0 });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, LITERAL);
    assert.strictEqual((await dbGet(db, 'SELECT epi_dias_uso FROM materiais_almoxarifado WHERE id = ?', [ok.body.id])).epi_dias_uso, 3650);
  });

  await test('[RN-361.01] campos_lidos: quem leu 180 e outro mudou para 90 -> 409 nomeando o campo, nada gravado', async () => {
    setUser(ADMIN_COMPRAS);
    const c = await request(app).post('/api/compras/materiais/cadastro').send({ codigo: 'E361-LIDO', nome: 'Lido', unidade: 'UN',
      categoria: 'EPIs', familia_id: FAM, epi_dias_uso: 180 });
    assert.strictEqual(c.status, 201);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET epi_dias_uso = 90 WHERE id = ?', [c.body.id]);
    const r = await request(app).put(`/api/compras/materiais/cadastro/${c.body.id}`)
      .send({ epi_dias_uso: 200, campos_lidos: { epi_dias_uso: 180 } });
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.ok(/Dias de uso do EPI/.test(r.body.error), r.body.error);
    assert.strictEqual((await dbGet(db, 'SELECT epi_dias_uso FROM materiais_almoxarifado WHERE id = ?', [c.body.id])).epi_dias_uso, 90);
  });

  await test('[RN-361.01] o Almoxarifado nao cadastra: POST /almoxarifado/materiais com epi_dias_uso -> 403; PUT -> 403', async () => {
    setUser(ADMIN);
    const r = await request(app).post('/api/almoxarifado/materiais').send({ codigo: 'E361-ALM', nome: 'X', unidade: 'UN', familia_id: FAM,
      epi_dias_uso: 30 });
    assert.strictEqual(r.status, 403, JSON.stringify(r.body));
    assert.ok(r.body.error.includes('epi_dias_uso'), r.body.error);
    const m = await criarEpi(10);
    const p = await request(app).put(`/api/almoxarifado/materiais/${m}`).send({ epi_dias_uso: 30 });
    assert.strictEqual(p.status, 403);
    assert.strictEqual((await dbGet(db, 'SELECT epi_dias_uso FROM materiais_almoxarifado WHERE id = ?', [m])).epi_dias_uso, 10);
  });

  // ── RN-361.02 a 04: a entrega grava, a ficha calcula ──────────────────────────────────────────────────────────────────────
  const colabFicha = await criarColab('ANA 361');
  const epi30 = await criarEpi(30);
  const epiSem = await criarEpi(null);

  await test('[RN-361.02/04] a entrega grava os dias do cadastro (30) e a ficha devolve dias_uso e data_troca = hoje + 30', async () => {
    const e = await entregar(colabFicha, epi30);
    assert.strictEqual((await dbGet(db, 'SELECT dias_uso FROM entregas_epi_almoxarifado WHERE id = ?', [e.id])).dias_uso, 30);
    const linha = (await ficha(colabFicha)).entregas.find((x) => x.id === e.id);
    assert.strictEqual(linha.dias_uso, 30);
    assert.strictEqual(linha.data_troca, diaLocal.somarDiasISO(HOJE, 30));
  });

  await test('[RN-361.02] mudar o cadastro depois (30 -> 60) nao muda a entrega nem a ficha', async () => {
    const e = await entregar(colabFicha, epi30);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET epi_dias_uso = 60 WHERE id = ?', [epi30]);
    const linha = (await ficha(colabFicha)).entregas.find((x) => x.id === e.id);
    assert.strictEqual(linha.dias_uso, 30);
    assert.strictEqual(linha.data_troca, diaLocal.somarDiasISO(HOJE, 30));
    await dbRun(db, 'UPDATE materiais_almoxarifado SET epi_dias_uso = 30 WHERE id = ?', [epi30]);
  });

  await test('[RN-361.02/04] EPI sem dias no cadastro: a entrega grava null e a ficha devolve as duas chaves null', async () => {
    const e = await entregar(colabFicha, epiSem);
    assert.strictEqual((await dbGet(db, 'SELECT dias_uso FROM entregas_epi_almoxarifado WHERE id = ?', [e.id])).dias_uso, null);
    const linha = (await ficha(colabFicha)).entregas.find((x) => x.id === e.id);
    assert.ok('dias_uso' in linha && 'data_troca' in linha, JSON.stringify(linha));
    assert.strictEqual(linha.dias_uso, null);
    assert.strictEqual(linha.data_troca, null);
  });

  await test('[RN-361.04] a data de troca conta do dia de Brasilia: entrega as 22h30 de 14/12 (01:30Z de 15/12) + 1 dia = 15/12', async () => {
    assert.strictEqual(epiTroca.dataDeTroca('2026-12-15T01:30:00.000Z', 1), '2026-12-15');
    assert.strictEqual(epiTroca.dataDeTroca('2026-12-15T03:30:00.000Z', 1), '2026-12-16');
    assert.strictEqual(epiTroca.dataDeTroca('2026-12-15T03:30:00.000Z', null), null);
    assert.strictEqual(epiTroca.dataDeTroca('2026-12-15T03:30:00.000Z', 0), null);
    assert.strictEqual(epiTroca.dataDeTroca('lixo', 5), null);
  });

  // ── RN-361.03: o HMAC ──────────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-361.03] entrega com dias: verificar integro; sem dias: o registro nao tem a chave dias_uso (o de antes)', async () => {
    const com = await entregar(colabFicha, epi30);
    const sem = await entregar(colabFicha, epiSem);
    setUser(ADMIN);
    for (const id of [com.id, sem.id]) {
      const v = await request(app).get(`/api/almoxarifado/epi/entregas/${id}/verificar`);
      assert.deepStrictEqual(v.body, { integro: true }, `entrega ${id}: ${JSON.stringify(v.body)}`);
    }
    const ent = async (id) => dbGet(db, 'SELECT * FROM entregas_epi_almoxarifado WHERE id = ?', [id]);
    const ev = async (id) => dbGet(db, "SELECT * FROM evidencias_assinatura_almoxarifado WHERE contexto = 'ENTREGA_EPI' AND contexto_id = ?", [id]);
    assert.strictEqual(epiService.camposDoRegistro(await ent(com.id), await ev(com.id)).dias_uso, 30);
    assert.ok(!('dias_uso' in epiService.camposDoRegistro(await ent(sem.id), await ev(sem.id))), 'sem dias, a chave nao existe no registro');
    const cad = await request(app).get('/api/almoxarifado/epi/cadeia/verificar');
    assert.strictEqual(cad.status, 200);
    assert.ok(!(cad.body.problemas || []).some((p) => [com.numero, sem.numero].includes(p.numero)), JSON.stringify(cad.body));
  });

  // ── RN-361.05/06: o alerta ─────────────────────────────────────────────────────────────────────────────────────────────────
  const epiA = await criarEpi(10);
  const epiB = await criarEpi(10);
  const vencida = await criarColab('BRUNO 361');
  const proxima = await criarColab('CARLA 361');
  const hojeTroca = await criarColab('DORA 361');
  const longe = await criarColab('EDU 361');
  const trocado = await criarColab('FABIO 361');
  const inativo = await criarColab('GIL 361', 'inativo');
  const semDias = await criarColab('HELO 361');
  const idVencida = await entregaDireta(vencida, epiA, meioDia(-15), 10); // troca hoje - 5
  const idProxima = await entregaDireta(proxima, epiA, meioDia(-7), 10); // troca hoje + 3
  const idHoje = await entregaDireta(hojeTroca, epiA, meioDia(-10), 10); // troca hoje
  await entregaDireta(longe, epiA, meioDia(0), 30); // troca hoje + 30: fora da janela 7
  await entregaDireta(trocado, epiA, meioDia(-20), 10); // venceu, mas...
  const idTrocadoNovo = await entregaDireta(trocado, epiA, meioDia(-1), 30); // ...foi trocado ontem: troca hoje + 29, fora
  const idTrocadoOutro = await entregaDireta(trocado, epiB, meioDia(-12), 10); // outro EPI do mesmo colaborador: troca hoje - 2, dentro
  await entregaDireta(inativo, epiA, meioDia(-15), 10); // desligado: fora
  await entregaDireta(semDias, epiA, meioDia(-400), null); // sem dias: fora

  const minhas = (c) => (c ? c.linhas.filter((l) => [vencida, proxima, hojeTroca, longe, trocado, inativo, semDias]
    .includes(l.colaborador_id)) : []);

  await test('[RN-361.05] a regra: entra vencida (-5), proxima (+3), troca hoje (0) e o outro EPI do trocado (-2); fica fora o resto', async () => {
    const c = await cartao(ADMIN);
    assert.ok(c, 'o cartao EPI_TROCA_VENCENDO nao veio na central');
    assert.strictEqual(c.titulo, 'Troca de EPI');
    assert.strictEqual(c.dias, 7);
    const ids = minhas(c).map((l) => l.entrega_id).sort((a, b) => a - b);
    assert.deepStrictEqual(ids, [idVencida, idProxima, idHoje, idTrocadoOutro].sort((a, b) => a - b), JSON.stringify(minhas(c)));
    const l = minhas(c).find((x) => x.entrega_id === idVencida);
    assert.strictEqual(l.data_troca, diaLocal.somarDiasISO(HOJE, -5));
    assert.strictEqual(l.dias_restantes, -5);
    assert.strictEqual(l.colaborador_nome, 'BRUNO 361');
    assert.ok(l.material_codigo && l.material_nome && l.numero && l.matricula, JSON.stringify(l));
    assert.strictEqual(minhas(c).find((x) => x.entrega_id === idProxima).dias_restantes, 3);
    assert.strictEqual(minhas(c).find((x) => x.entrega_id === idHoje).dias_restantes, 0);
    assert.ok(!minhas(c).some((x) => x.entrega_id === idTrocadoNovo), 'a entrega nova (troca em 29 dias) nao entra');
    // ordem: a troca mais antiga primeiro
    const datas = minhas(c).map((x) => x.data_troca);
    assert.deepStrictEqual(datas, [...datas].sort(), 'mais antiga primeiro');
  });

  await test('[RN-361.05] a janela vem da configuracao: alerta_epi_troca_dias = 2 tira a proxima (+3)', async () => {
    const s = await dbGet(db, "SELECT valor FROM configuracoes_almoxarifado WHERE chave = 'alerta_epi_troca_dias'");
    assert.ok(s && s.valor === '7', `a chave tem de estar semeada com 7: ${JSON.stringify(s)}`);
    await dbRun(db, "UPDATE configuracoes_almoxarifado SET valor = '2' WHERE chave = 'alerta_epi_troca_dias'");
    try {
      const c = await cartao(ADMIN);
      assert.strictEqual(c.dias, 2);
      assert.ok(!minhas(c).some((x) => x.entrega_id === idProxima), 'a de +3 ficou fora da janela 2');
      assert.ok(minhas(c).some((x) => x.entrega_id === idVencida), 'a vencida continua');
    } finally {
      await dbRun(db, "UPDATE configuracoes_almoxarifado SET valor = '7' WHERE chave = 'alerta_epi_troca_dias'");
    }
  });

  await test('[RN-361.05] a entrega devolvida (preparado para a 362) usa a condicao nomeada — hoje sempre verdadeira', async () => {
    assert.strictEqual(typeof epiTroca.AINDA_COM_O_COLABORADOR_SQL, 'string');
    const r = await dbAll(db, `SELECT e.id FROM entregas_epi_almoxarifado e WHERE ${epiTroca.AINDA_COM_O_COLABORADOR_SQL} AND e.id = ?`, [idVencida]);
    assert.strictEqual(r.length, 1);
  });

  await test('[RN-361.06] ALMOXARIFE ve o cartao; COMPRAS e GESTOR veem a central SEM o cartao (e sem nome de colaborador)', async () => {
    assert.ok(await cartao(ALMOXARIFE), 'o almoxarife tem entregar_epi: ve');
    for (const u of [COMPRAS, GESTOR]) {
      setUser(u);
      const r = await request(app).get('/api/almoxarifado/alertas/central');
      assert.strictEqual(r.status, 200, `${u.perfil_almoxarifado}: ${r.status}`);
      assert.ok(r.body.alertas.length > 0, 'a central veio (metade positiva)');
      assert.ok(!r.body.alertas.some((a) => a.chave === CHAVE), `${u.perfil_almoxarifado} recebeu o cartao`);
      assert.ok(!JSON.stringify(r.body).includes('BRUNO 361'), `${u.perfil_almoxarifado} leu o nome do colaborador`);
    }
  });

  await test('[RN-361.06] a varredura diaria nao enfileira e-mail da troca de EPI (e devolve a entrada no resultado)', async () => {
    const setConfig = (chave, valor) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
      ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [chave, valor]);
    await setConfig('alertas_estoque_emails', 'almox@gmp.ind.br');
    await setConfig('alertas_estoque_notificar_email', '1');
    const r = await queueService.varrerAlertasRegistrados(db);
    const minha = r.find((x) => x.chave === CHAVE);
    assert.ok(minha, 'a entrada no resultado');
    assert.strictEqual(minha.enfileiradas, 0);
    const fila = await dbAll(db, 'SELECT id FROM fila_notificacoes_almoxarifado WHERE evento = ?', [CHAVE]);
    assert.strictEqual(fila.length, 0, 'nenhum e-mail da troca de EPI');
    assert.ok(r.some((x) => x.chave !== CHAVE && x.enfileiradas + x.duplicadas > 0) || r.length === alertRegistry.ALERT_REGISTRY.length,
      'a varredura rodou as outras entradas');
  });

  // Por ultimo: derruba os triggers append-only (o atacante com o banco, como em epiCadeiaHmac).
  await test('[RN-361.03] os dias estao no lacre: trocar 30 por 365 na entrega (sem os triggers) -> "registro alterado"', async () => {
    const e = await entregar(colabFicha, epi30);
    setUser(ADMIN);
    const antes = await request(app).get(`/api/almoxarifado/epi/entregas/${e.id}/verificar`);
    assert.deepStrictEqual(antes.body, { integro: true });
    for (const nome of ['sem_update', 'sem_delete']) await dbRun(db, `DROP TRIGGER IF EXISTS trg_entregas_epi_almoxarifado_${nome}`);
    await dbRun(db, 'UPDATE entregas_epi_almoxarifado SET dias_uso = 365 WHERE id = ?', [e.id]);
    const depois = await request(app).get(`/api/almoxarifado/epi/entregas/${e.id}/verificar`);
    assert.deepStrictEqual(depois.body, { integro: false, motivo: 'registro alterado' });
  });

  await t.close?.();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
