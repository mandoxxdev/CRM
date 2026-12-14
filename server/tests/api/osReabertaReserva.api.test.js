/**
 * Etapa 364 (a) — C427: reabrir a OS cancelada ou concluida reserva de novo o material que a compra dela tinha preso (RN-364.01 a .06).
 *
 *   - So a TRANSICAO fechada -> aberta (`saiuDoFechado`, o espelho de `entrouNoFechado`).
 *   - "O comprado" (B1802): o que os fechamentos soltaram das reservas de compra da OS (LIBERACAO_RESERVA com o motivo do fechamento) menos
 *     o que reaberturas anteriores ja reservaram de novo (RESERVA com o motivo "... — OS reaberta"), por material e nota.
 *   - Teto = o livre de caixa agora; sem livre (ou com parte), reserva o que couber e AVISA (literal da B1803).
 *   - Sob a trava do material (`comLockDosMateriais`), a conta e o livre lidos dentro da secao. Corrida no molde do CLAUDE.md: o gancho so
 *     SINALIZA e SEGURA; a reserva concorrente e disparada do contexto do TESTE.
 *
 * No harness (molde: osEncerradaLiberaCompra.api.test.js): `ordens_servico` criada aqui; a reserva da OS semeada como a chegada a cria. A
 * fiacao no index.js: osEncerradaRotas.api.test.js (RN-364.07).
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa364-os-reaberta-e-lote-bloqueado.md
 * Executar: cd server && node tests/api/osReabertaReserva.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');
const osEncerradaService = require('../../services/almoxarifado/osEncerradaService');
const trava = require('../../services/almoxarifado/travaPorMaterial');

let passed = 0; let failed = 0;
let terminou = false;
process.on('exit', () => {
  if (!terminou) { console.error('  ✗ o teste saiu sem terminar (promessa pendurada — trava esperando a si mesma?)'); process.exitCode = 1; }
});
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e && e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); });
}

const ADMIN = { id: 1, nome: 'Operacional 364', role: 'admin', is_superadmin: 1, email: 'op364@t.com' };
const API = '/api/almoxarifado';
let seq = 0;
const aviso = (numeroOs, lista) => `A OS ${numeroOs} foi reaberta, mas nem todo o material comprado para ela voltou a ser reservado — `
  + `${lista} (o resto não está livre no estoque). Reserve o que faltar pela tela de Reservas do Almoxarifado quando houver saldo.`;

(async () => {
  console.log('\n=== Etapa 364 (a): a OS reaberta reserva de novo o material dela ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: ADMIN });
  setUser({ ...ADMIN });

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, status TEXT DEFAULT 'pendente', cliente_id INTEGER)`);
  const novaOs = async (status = 'em_andamento', clienteId = null) => {
    const numero = `OS-364-${++seq}`;
    return { id: (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, status, cliente_id) VALUES (?, ?, ?)', [numero, status, clienteId])).lastID,
      numero };
  };
  const material = async (dono = null) => {
    const c = `E364-${++seq}`;
    return { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
      material_critico, proprietario_cliente_id) VALUES (?, ?, 'PC', 0, 0, 1, 0, ?)`, [c, `Mat ${c}`, dono])).lastID, codigo: c };
  };
  const entrada = async (m, q) => {
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'setup 364' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
  };
  const recebimento = async () => (await dbRun(db, "INSERT INTO recebimentos_material_almoxarifado (numero, status) VALUES (?, 'CONCLUIDO')",
    [`REC-364-${++seq}`])).lastID;
  // A reserva da OS como a chegada a cria (o predicado congelado): MANUAL, os_id, recebimento_id, sem prazo.
  const reservaDaOs = async (m, q, os, recId) => (await stockService.criarReserva(db, ADMIN,
    { material_id: m, quantidade: q, os_id: os.id, os_referencia: os.numero },
    { sistema: true, recebimento_id: recId, motivo: `Compra para a OS ${os.numero}`, semExpiracao: true })).id;
  const fechar = async (os, status = 'cancelado') => {
    await dbRun(db, 'UPDATE ordens_servico SET status = ? WHERE id = ?', [status, os.id]);
    return osEncerradaService.liberarReservasDaOs(db, ADMIN, os.id, status);
  };
  const reabrir = async (os, status = 'em_andamento') => {
    await dbRun(db, 'UPDATE ordens_servico SET status = ? WHERE id = ?', [status, os.id]);
    return osEncerradaService.reservarDeNovoDaOsReaberta(db, ADMIN, os.id);
  };
  const ativasDaOs = (m, os) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND origem = 'MANUAL'
    AND os_id = ? AND material_id = ? ORDER BY id`, [os.id, m]);
  const daOs = async (m, os) => (await ativasDaOs(m, os)).reduce((s, r) => s + Number(r.quantidade) - Number(r.quantidade_utilizada || 0), 0);
  const reservado = async (m) => Number((await dbGet(db, 'SELECT quantidade_reservada r FROM materiais_almoxarifado WHERE id = ?', [m])).r);
  const coerente = async (m) => {
    const soma = (await dbAll(db, "SELECT quantidade - COALESCE(quantidade_utilizada,0) q FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND material_id = ?", [m]))
      .reduce((s, r) => s + Number(r.q), 0);
    assert.ok(Math.abs(soma - await reservado(m)) < 1e-9, `reservado ${await reservado(m)} x soma das ativas ${soma}`);
  };
  const reservaManual = (m, q) => stockService.criarReserva(db, ADMIN, { material_id: m, quantidade: q, observacoes: 'outro 364' });

  // ══════════════ RN-364.02: so a transicao ══════════════
  await test('[RN-364.02] saiuDoFechado: so de fechado para aberto', async () => {
    const casos = [['cancelado', 'em_andamento', true], [' Cancelada ', 'pendente', true], ['concluida', 'em_andamento', true],
      ['encerrada', 'pendente', true], ['pendente', 'em_andamento', false], ['cancelado', 'concluido', false], ['em_andamento', 'cancelado', false],
      [null, 'pendente', false]];
    for (const [a, n, esperado] of casos) assert.strictEqual(osEncerradaService.saiuDoFechado(a, n), esperado, `${a} -> ${n}`);
  });

  // ══════════════ RN-364.01: a reserva volta ══════════════
  await test('[RN-364.01] OS cancelada e reaberta: a reserva da compra volta (MANUAL, os_id, a nota, sem prazo, motivo "— OS reaberta")', async () => {
    const m = await material(); await entrada(m.id, 10);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 10, os, rec);
    assert.strictEqual(await fechar(os), 1, 'premissa: o fechamento solta');
    assert.strictEqual(await reservado(m.id), 0, 'premissa: o material voltou ao livre');
    const r = await reabrir(os);
    assert.deepStrictEqual(r, { reservas_refeitas: 1, avisos: [] });
    const [nova] = await ativasDaOs(m.id, os);
    assert.ok(nova, 'nenhuma reserva ATIVA da OS');
    assert.deepStrictEqual({ q: Number(nova.quantidade), rec: nova.recebimento_id, exp: nova.expira_em, ref: nova.os_referencia, req: nova.requisicao_id },
      { q: 10, rec, exp: null, ref: os.numero, req: null });
    const mv = await dbGet(db, "SELECT motivo, quantidade FROM movimentacoes_almoxarifado WHERE reserva_id = ? AND tipo = 'RESERVA'", [nova.id]);
    assert.deepStrictEqual({ motivo: mv.motivo, q: Number(mv.quantidade) }, { motivo: `Compra para a OS ${os.numero} — OS reaberta`, q: 10 });
    assert.strictEqual(await reservado(m.id), 10);
    await coerente(m.id);
  });

  await test('[RN-364.01/02] OS concluida e reaberta tambem; reabrir de novo (aberta -> aberta) nao reserva outra vez', async () => {
    const m = await material(); await entrada(m.id, 5);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 5, os, rec);
    await fechar(os, 'concluida');
    assert.strictEqual((await reabrir(os)).reservas_refeitas, 1);
    // a rota so chama na transicao; chamar o servico de novo com a OS aberta e o mesmo que uma segunda reabertura: o comprado ja voltou
    assert.deepStrictEqual(await osEncerradaService.reservarDeNovoDaOsReaberta(db, ADMIN, os.id), { reservas_refeitas: 0, avisos: [] });
    assert.strictEqual(await daOs(m.id, os), 5);
    await coerente(m.id);
  });

  await test('[RN-364.01] a OS ainda fechada (servico chamado sem reabrir) nao reserva', async () => {
    const m = await material(); await entrada(m.id, 3);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 3, os, rec);
    await fechar(os);
    assert.deepStrictEqual(await osEncerradaService.reservarDeNovoDaOsReaberta(db, ADMIN, os.id), { reservas_refeitas: 0, avisos: [] });
    assert.strictEqual(await daOs(m.id, os), 0);
  });

  // ══════════════ RN-364.03: o teto e o livre ══════════════
  await test('[RN-364.03] parte reservada por outro enquanto fechada: reserva o resto e avisa (literal)', async () => {
    const m = await material(); await entrada(m.id, 10);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 10, os, rec);
    await fechar(os);
    await reservaManual(m.id, 6);
    const r = await reabrir(os);
    assert.deepStrictEqual(r, { reservas_refeitas: 1, avisos: [aviso(os.numero, `${m.codigo}: 4 de 10 PC`)] });
    assert.strictEqual(await daOs(m.id, os), 4);
    await coerente(m.id);
  });

  await test('[RN-364.03] sem livre: nenhuma reserva e o aviso; a reserva de outro nao e tocada', async () => {
    const m = await material(); await entrada(m.id, 10);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 10, os, rec);
    await fechar(os);
    const outra = (await reservaManual(m.id, 10)).id;
    const r = await reabrir(os);
    assert.deepStrictEqual(r, { reservas_refeitas: 0, avisos: [aviso(os.numero, `${m.codigo}: 0 de 10 PC`)] });
    assert.strictEqual(await daOs(m.id, os), 0);
    assert.strictEqual((await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [outra])).status, 'ATIVA');
    await coerente(m.id);
  });

  await test('[RN-364.03] duas notas e dois materiais: cada par volta pela sua nota; o aviso lista so o que faltou', async () => {
    const a = await material(); await entrada(a.id, 4);
    const b = await material(); await entrada(b.id, 6);
    const os = await novaOs(); const r1 = await recebimento(); const r2 = await recebimento();
    await reservaDaOs(a.id, 4, os, r1);
    await reservaDaOs(b.id, 3, os, r1);
    await reservaDaOs(b.id, 3, os, r2);
    assert.strictEqual(await fechar(os), 3);
    await reservaManual(b.id, 4);
    const r = await reabrir(os);
    assert.strictEqual(r.reservas_refeitas, 2, JSON.stringify(r));
    assert.deepStrictEqual(r.avisos, [aviso(os.numero, `${b.codigo}: 2 de 6 PC`)]);
    assert.deepStrictEqual((await ativasDaOs(a.id, os)).map((x) => [x.recebimento_id, Number(x.quantidade)]), [[r1, 4]]);
    assert.deepStrictEqual((await ativasDaOs(b.id, os)).map((x) => [x.recebimento_id, Number(x.quantidade)]), [[r1, 2]],
      'a primeira nota leva o livre (2); a segunda fica no aviso');
    await coerente(a.id); await coerente(b.id);
  });

  // ══════════════ RN-364.04: ciclos e a parte convertida ══════════════
  await test('[RN-364.04] fechar -> reabrir -> fechar -> reabrir: a OS fica com o mesmo 8 (nao dobra)', async () => {
    const m = await material(); await entrada(m.id, 20);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 8, os, rec);
    await fechar(os); await reabrir(os);
    await fechar(os, 'concluido');
    const r = await reabrir(os);
    assert.strictEqual(r.reservas_refeitas, 1);
    assert.strictEqual(await daOs(m.id, os), 8);
    assert.strictEqual(await reservado(m.id), 8);
    await coerente(m.id);
  });

  await test('[RN-364.04] reabertura em parte (2 de 8), fecha e reabre com livre: volta aos 8 do comprado', async () => {
    const m = await material(); await entrada(m.id, 8);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 8, os, rec);
    await fechar(os);
    const outra = (await reservaManual(m.id, 6)).id;
    assert.strictEqual((await reabrir(os)).avisos.length, 1, 'premissa: so 2 voltaram');
    await fechar(os);
    await stockService.liberarReserva(db, ADMIN, outra, null, { motivo: 'outro desistiu' });
    const r = await reabrir(os);
    assert.deepStrictEqual(r, { reservas_refeitas: 1, avisos: [] });
    assert.strictEqual(await daOs(m.id, os), 8);
    await coerente(m.id);
  });

  await test('[RN-364.04] a parte que a requisicao da OS ja converteu antes de fechar nao volta (so o que o fechamento soltou)', async () => {
    const m = await material(); await entrada(m.id, 10);
    const os = await novaOs(); const rec = await recebimento();
    const rid = await reservaDaOs(m.id, 10, os, rec);
    // a conversao na aprovacao solta parte da reserva da OS com outro motivo (Etapa 171, RN-171.12)
    await stockService.liberarReserva(db, ADMIN, rid, 3, { motivo: 'Convertida para a requisição REQ-X', motivoMovimentacao: 'Convertida para a requisição REQ-X' });
    assert.strictEqual(await fechar(os), 1);
    const r = await reabrir(os);
    assert.deepStrictEqual(r, { reservas_refeitas: 1, avisos: [] });
    assert.strictEqual(await daOs(m.id, os), 7);
  });

  // ══════════════ RN-364.06: o dono ══════════════
  await test('[RN-364.06] material de cliente que nao casa com o cliente da OS: nao reserva e avisa a frase do dono', async () => {
    const c1 = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente A 364')")).lastID;
    const c2 = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente B 364')")).lastID;
    const m = await material(c1); await entrada(m.id, 5);
    const os = await novaOs('em_andamento', c1); const rec = await recebimento();
    await reservaDaOs(m.id, 5, os, rec);
    await fechar(os);
    await dbRun(db, 'UPDATE ordens_servico SET cliente_id = ? WHERE id = ?', [c2, os.id]);
    const r = await reabrir(os);
    assert.strictEqual(r.reservas_refeitas, 0, JSON.stringify(r));
    assert.strictEqual(r.avisos.length, 2, JSON.stringify(r.avisos));
    assert.match(r.avisos[0], new RegExp(`${m.codigo}`));
    assert.match(r.avisos[0], /a reserva da OS não foi refeita/);
    assert.strictEqual(r.avisos[1], aviso(os.numero, `${m.codigo}: 0 de 5 PC`));
    assert.strictEqual(await daOs(m.id, os), 0);
  });

  // ══════════════ RN-364.05: a trava ══════════════
  await test('[RN-364.05] a reserva nasce dentro da secao que segura o material (sem material fora)', async () => {
    const m = await material(); await entrada(m.id, 4);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 4, os, rec);
    await fechar(os);
    const orig = stockService.criarReservaSemTrava;
    const visto = [];
    stockService.criarReservaSemTrava = async (dbx, u, data, op) => {
      if (Number(data.material_id) === m.id) visto.push([trava.travado(m.id), trava.materiaisForaDaSecao([m.id]).length]);
      return orig(dbx, u, data, op);
    };
    try { await reabrir(os); } finally { stockService.criarReservaSemTrava = orig; }
    assert.deepStrictEqual(visto, [[true, 0]]);
  });

  await test('[RN-364.05] corrida: a reserva manual disparada enquanto a reabertura segura a secao espera e e recusada; o reservado fecha', async () => {
    const m = await material(); await entrada(m.id, 6);
    const os = await novaOs(); const rec = await recebimento();
    await reservaDaOs(m.id, 6, os, rec);
    await fechar(os);
    let sinal; const dentro = new Promise((r) => { sinal = r; });
    let soltar; const segura = new Promise((r) => { soltar = r; });
    osEncerradaService.ganchos.dentroDaReabertura = async () => { sinal(); await segura; };
    let p;
    try {
      await dbRun(db, 'UPDATE ordens_servico SET status = ? WHERE id = ?', ['em_andamento', os.id]);
      p = osEncerradaService.reservarDeNovoDaOsReaberta(db, ADMIN, os.id);
      await dentro;
      // disparada do contexto do TESTE (nao de dentro do gancho): pega a trava do material e espera
      const concorrente = reservaManual(m.id, 6).then(() => 'reservou', (e) => e.message);
      await new Promise((r) => setTimeout(r, 30));
      soltar();
      const r = await p;
      const rc = await concorrente;
      assert.deepStrictEqual(r, { reservas_refeitas: 1, avisos: [] }, 'a reabertura levou os 6');
      assert.match(rc, /^Saldo disponível insuficiente/, `a concorrente: ${rc}`);
    } finally { osEncerradaService.ganchos.dentroDaReabertura = null; soltar(); }
    assert.strictEqual(await daOs(m.id, os), 6);
    assert.strictEqual(await reservado(m.id), 6);
    await coerente(m.id);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  terminou = true;
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); terminou = true; process.exit(1); });
