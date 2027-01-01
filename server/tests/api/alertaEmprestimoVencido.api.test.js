/**
 * Etapa 392 (item 4; RN-392.08 a RN-392.10) — o emprestimo de ferramenta vencido na central de Alertas.
 *
 * A entrada EMPRESTIMO_VENCIDO do registro de alertas le a regra que ja existia para o lembrete por e-mail
 * (toolReminderService.listarEmprestimosVencidos: EMPRESTADA, com devolucao prevista antes do hoje de Brasilia). Molde: o cartao Troca de
 * EPI (Etapa 361) — `acao: 'gerenciar_ferramentas'` (quem esta com que ferramenta e dado restrito desde a 180/181: so quem ve a tela de
 * ferramentas ve o cartao) e `email: false` (o e-mail do emprestimo vencido ja sai pelo lembrete proprio; a varredura nao manda outro).
 *
 * Plano: docs/superpowers/plans/2027-01-01-crm-etapa392-maquina-relatorios-e-alerta.md
 * Executar: cd server && node tests/api/alertaEmprestimoVencido.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbAll } = require('../../services/almoxarifado/db');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e && e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`);
  }
}

const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const ALMOXARIFE = { id: 3921, nome: 'Almox E392', role: 'user', email: 'a392@test.com', perfil_almoxarifado: 'ALMOXARIFE' };
const COMPRAS = { id: 3922, nome: 'Compras E392', role: 'user', email: 'p392@test.com', perfil_almoxarifado: 'COMPRAS' };
const GESTOR = { id: 3923, nome: 'Gestor E392', role: 'user', email: 'g392@test.com', perfil_almoxarifado: 'GESTOR' };
const CHAVE = 'EMPRESTIMO_VENCIDO';

(async () => {
  const t = await createTestApp({ user: ADMIN });
  const { app, db, setUser } = t;
  const alertRegistry = require('../../services/almoxarifado/alertRegistry');
  const toolReminderService = require('../../services/almoxarifado/toolReminderService');
  const queueService = require('../../services/almoxarifado/notificationQueueService');
  const HOJE = diaLocal.hojeLocalISO();
  const dia = (n) => diaLocal.somarDiasISO(HOJE, n);

  let seq = 0;
  const emprestimo = async ({ prevista, status = 'EMPRESTADA', quem = 'CARLOS 392' }) => {
    seq += 1;
    const f = (await dbRun(db, "INSERT INTO ferramentas_almoxarifado (codigo_patrimonio, nome, status) VALUES (?, ?, 'EMPRESTADA')",
      [`PAT-392-${seq}`, `Furadeira 392 ${seq}`])).lastID;
    return (await dbRun(db, `INSERT INTO emprestimos_ferramenta_almoxarifado (ferramenta_id, colaborador_nome, setor, data_retirada, data_prevista_devolucao, status)
      VALUES (?, ?, 'MONTAGEM', '2026-12-20 12:00:00', ?, ?)`, [f, quem, prevista, status])).lastID;
  };
  const cartao = async (user) => {
    setUser(user);
    const r = await request(app).get('/api/almoxarifado/alertas/central');
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, `central: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    return { central: r.body, cartao: r.body.alertas.find((a) => a.chave === CHAVE) };
  };

  const velho = await emprestimo({ prevista: dia(-6) });
  const ontem = await emprestimo({ prevista: dia(-1), quem: 'DIANA 392' });
  // fora: devolvido (mesmo com a data no passado), vence hoje, no futuro, sem data prevista
  await emprestimo({ prevista: dia(-3), status: 'DEVOLVIDA', quem: 'FORA 392' });
  await emprestimo({ prevista: HOJE, quem: 'FORA 392' });
  await emprestimo({ prevista: dia(2), quem: 'FORA 392' });
  await emprestimo({ prevista: null, quem: 'FORA 392' });

  try {
    await test('[RN-392.08] o cartao traz os emprestimos vencidos: ferramenta, patrimonio, com quem, setor, devolucao prevista e dias vencido', async () => {
      const { cartao: c } = await cartao(ALMOXARIFE);
      assert.ok(c && !c.erro, `o cartao nao veio: ${JSON.stringify(c)}`);
      assert.deepStrictEqual([c.titulo, c.total], ['Empréstimo de ferramenta vencido', 2]);
      assert.deepStrictEqual(c.linhas.map((l) => [l.id, l.ferramenta_nome, l.codigo_patrimonio, l.colaborador_nome, l.setor, l.data_prevista_devolucao, l.dias_vencido]), [
        [velho, 'Furadeira 392 1', 'PAT-392-1', 'CARLOS 392', 'MONTAGEM', dia(-6), 6],
        [ontem, 'Furadeira 392 2', 'PAT-392-2', 'DIANA 392', 'MONTAGEM', dia(-1), 1],
      ]);
      assert.ok(!JSON.stringify(c).includes('FORA 392'), 'devolvido, de hoje, futuro e sem data ficam fora');
    });

    await test('[RN-392.08] a regra e a do lembrete por e-mail: o cartao e listarEmprestimosVencidos devolvem os mesmos', async () => {
      const { cartao: c } = await cartao(ADMIN);
      assert.deepStrictEqual(c.linhas.map((l) => l.id), (await toolReminderService.listarEmprestimosVencidos(db)).map((l) => l.id));
      await dbRun(db, "UPDATE emprestimos_ferramenta_almoxarifado SET status = 'DEVOLVIDA' WHERE id = ?", [ontem]);
      assert.deepStrictEqual((await cartao(ADMIN)).cartao.linhas.map((l) => l.id), [velho], 'devolvido sai do cartao');
      await dbRun(db, "UPDATE emprestimos_ferramenta_almoxarifado SET status = 'EMPRESTADA' WHERE id = ?", [ontem]);
    });

    await test('[RN-392.09] so quem tem gerenciar_ferramentas ve o cartao: COMPRAS e GESTOR veem a central sem ele (e sem o nome de quem esta com a ferramenta)', async () => {
      assert.ok((await cartao(ALMOXARIFE)).cartao, 'o almoxarife ve (metade positiva)');
      for (const u of [COMPRAS, GESTOR]) {
        const { central, cartao: c } = await cartao(u); // eslint-disable-line no-await-in-loop
        assert.ok(central.alertas.length > 0, `${u.perfil_almoxarifado}: a central veio (metade positiva)`);
        assert.strictEqual(c, undefined, `${u.perfil_almoxarifado} recebeu o cartao`);
        assert.ok(!JSON.stringify(central).includes('CARLOS 392'), `${u.perfil_almoxarifado} leu o nome`);
      }
      // sem dizer o usuario (podeVer), a central deixa a entrada de fora (fechado por padrao)
      const semUsuario = await alertRegistry.montarCentral(db);
      assert.ok(!semUsuario.alertas.some((a) => a.chave === CHAVE));
      assert.ok(semUsuario.alertas.some((a) => a.chave === 'REQUISICAO_ATRASADA'), 'metade positiva: as outras vem');
    });

    await test('[RN-392.10] a varredura diaria nao enfileira e-mail desta entrada (o lembrete proprio continua sendo o unico e-mail)', async () => {
      const setConfig = (chave, valor) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
        ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [chave, valor]);
      await setConfig('alertas_estoque_emails', 'almox@gmp.ind.br');
      await setConfig('alertas_estoque_notificar_email', '1');
      const r = await queueService.varrerAlertasRegistrados(db);
      const minha = r.find((x) => x.chave === CHAVE);
      assert.deepStrictEqual(minha, { chave: CHAVE, enfileiradas: 0, duplicadas: 0, sem_destinatario: 0, motivo: 'sem e-mail' });
      assert.strictEqual((await dbAll(db, 'SELECT id FROM fila_notificacoes_almoxarifado WHERE evento = ?', [CHAVE])).length, 0);
      assert.strictEqual(r.length, alertRegistry.ALERT_REGISTRY.length, 'a varredura rodou todas as entradas');
      // metade positiva: o lembrete proprio enfileira os dois vencidos
      const lembrete = await queueService.varrerLembretesFerramenta(db);
      assert.strictEqual(lembrete.enfileiradas, 2, JSON.stringify(lembrete));
    });

    await test('[RN-392.08] o registro: 18 entradas, a nova no fim, sem janela de dias', async () => {
      const reg = alertRegistry.ALERT_REGISTRY;
      assert.strictEqual(reg.length, 18);
      const e = reg[reg.length - 1];
      assert.deepStrictEqual([e.chave, e.acao, e.email, e.configDias], [CHAVE, 'gerenciar_ferramentas', false, null]);
    });
  } finally { await t.close(); }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
