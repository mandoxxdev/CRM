/**
 * Etapa 294 (D (261) 4, B1698) — o "Saiu de" no extrato do material e no relatorio Historico de movimentacoes (tela e planilha).
 *
 * Desde a Etapa 261 so o `GET /movimentacoes` (a tela Movimentacoes) dizia de quais prateleiras a Saida e o Ajuste tiraram as pecas. Agora o
 * extrato (`GET /materiais/:id/extrato`) traz o mesmo `prateleiras` em cada movimentacao (RN-294.01) e o relatorio `historico-movimentacoes`
 * ganha a coluna de texto `saiu_de` (RN-294.03), na lista e no export — os tres pela mesma funcao (RN-294.04).
 *
 * Cuidado com teste vazio: todo "nao tem" (`[]`, null) vem junto de um movimento que TEM, na mesma resposta.
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa294-saiu-de-no-extrato-e-projeto-na-requisicao.md
 * Executar: cd server && node tests/api/saiuDeNoExtratoEHistorico.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
function binaryParser(res, cb) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (c) => { data += c; });
  res.on('end', () => cb(null, Buffer.from(data, 'binary')));
}

const ADMIN = { id: 1, nome: 'Adm 294', role: 'admin', is_superadmin: 1, email: 'a294@t.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 294: o "Saiu de" no extrato e no Historico de movimentacoes (D (261) 4) ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0'); await cfg('liberacao_valor_ativo', '0');
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM294', nome: 'A294' });
  const loc = async (codigo) => {
    await post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A = await loc('A294'); const B = await loc('B294');
  let seq = 0;
  const material = async () => {
    const c = `SD294-${++seq}`;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,0,0,0,?,1)`, [c, c, A.id])).lastID;
  };
  const mov = async (m, tipo, q, extra = {}) => {
    const r = await post(`${API}/movimentacoes/v2`, { material_id: m, tipo, quantidade: q, motivo: 'teste 294', justificativa: 'teste 294',
      ...extra });
    assert.strictEqual(r.status, 201, `${tipo} de premissa: ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  const extrato = async (m) => {
    const r = await request(app).get(`${API}/materiais/${m}/extrato`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return new Map(r.body.movimentacoes.map((x) => [x.id, x]));
  };
  const movimentacoes = async (m) => {
    const r = await request(app).get(`${API}/movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return new Map(r.body.map((x) => [x.id, x]));
  };
  const historico = async (m) => {
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return new Map(r.body.map((x) => [x.id, x]));
  };
  const texto = (p) => p.map((x) => `${x.padrao ? 'padrao' : (x.codigo || 'sem')} ${x.quantidade}`).join(' · ');

  await test('[RN-294.01] extrato: a Saida automatica de 6 com A 3 e B 5 diz A 3 · B 3; as Entradas, [] (antes: sem `prateleiras`)', async () => {
    const m = await material();
    const e = await mov(m, 'ENTRADA', 3);
    await mov(m, 'ENTRADA', 5, { localizacao_destino_id: B.id });
    const s = await mov(m, 'SAIDA', 6);
    const x = await extrato(m);
    assert.ok(Array.isArray(x.get(s).prateleiras), 'a Saida do extrato nao tem `prateleiras`');
    assert.strictEqual(texto(x.get(s).prateleiras), 'A294 3 · B294 3');
    assert.strictEqual(x.get(s).prateleiras[0].localizacao_id, A.id);
    assert.deepStrictEqual(x.get(e).prateleiras, [], 'a Entrada nao tem baixa');
  });

  await test('[RN-294.01] extrato: o Ajuste do total que drenou B diz B 3 · padrao 3 (a regua da 261)', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 3);
    await mov(m, 'ENTRADA', 5, { localizacao_destino_id: B.id });
    const aj = await mov(m, 'AJUSTE', 2);
    assert.strictEqual(texto((await extrato(m)).get(aj).prateleiras), 'B294 3 · padrao 3');
  });

  await test('[RN-294.03] relatorio: a coluna saiu_de — Saida "A294 3 · B294 3", Ajuste "B294 1 · posição padrão 4", Entrada null', async () => {
    const m = await material();
    const e = await mov(m, 'ENTRADA', 3);
    await mov(m, 'ENTRADA', 5, { localizacao_destino_id: B.id });
    const s = await mov(m, 'SAIDA', 6); // A 0, B 2
    await mov(m, 'ENTRADA', 4); // A 4
    const aj = await mov(m, 'AJUSTE', 1); // total 6 -> 1 (medido: A 4 -> 0, B 2 -> 1)
    const h = await historico(m);
    assert.strictEqual(h.get(s).saiu_de, 'A294 3 · B294 3');
    assert.strictEqual(h.get(aj).saiu_de, 'B294 1 · posição padrão 4');
    assert.ok(Object.prototype.hasOwnProperty.call(h.get(e), 'saiu_de'), 'a Entrada nao tem a chave saiu_de');
    assert.strictEqual(h.get(e).saiu_de, null);
    assert.ok(!('prateleiras' in h.get(s)), 'a lista crua `prateleiras` nao sai no relatorio (Fase 5, achado 2)');
  });

  await test('[RN-294.03] relatorio: fracao em pt-BR e linha sem endereco ("sem endereço")', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 5);
    const s = await mov(m, 'SAIDA', 1.5);
    await dbRun(db, 'INSERT INTO ajuste_linhas_drenadas_almoxarifado (movimentacao_id, saldo_id, quantidade) VALUES (?,?,?)', [s, 999999, 2]);
    assert.strictEqual((await historico(m)).get(s).saiu_de, 'A294 1,5 · sem endereço 2');
  });

  await test('[RN-294.03] planilha: a coluna "Saiu de" depois de "Saldo após", com o texto da tela', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 3);
    await mov(m, 'ENTRADA', 5, { localizacao_destino_id: B.id });
    const s = await mov(m, 'SAIDA', 6);
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes/export`).query({ material_id: m })
      .buffer().parse(binaryParser);
    assert.strictEqual(r.status, 200, `export ${r.status}`);
    const wb = XLSX.read(r.body, { type: 'buffer' });
    const tab = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    const cab = tab[0];
    const iSaiu = cab.indexOf('Saiu de');
    assert.ok(iSaiu >= 0, `sem a coluna "Saiu de": ${JSON.stringify(cab)}`);
    assert.strictEqual(cab[iSaiu - 1], 'Saldo após', JSON.stringify(cab));
    const iTipo = cab.indexOf('Código do tipo'); // Etapa 297 (B1701): o codigo; a coluna Tipo e o nome
    const linhaSaida = tab.slice(1).find((l) => l[iTipo] === 'SAIDA');
    assert.ok(linhaSaida, `premissa: a Saida na planilha (${s})`);
    assert.strictEqual(linhaSaida[iSaiu], 'A294 3 · B294 3');
    const linhaEntrada = tab.slice(1).find((l) => l[iTipo] === 'ENTRADA');
    assert.ok(linhaEntrada && (linhaEntrada[iSaiu] === undefined || linhaEntrada[iSaiu] === null || linhaEntrada[iSaiu] === ''),
      `a Entrada com "Saiu de": ${JSON.stringify(linhaEntrada)}`);
  });

  await test('[RN-294.04 integracao] o mesmo movimento pelas tres portas: Movimentacoes, extrato e relatorio dizem o mesmo', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 3);
    await mov(m, 'ENTRADA', 5, { localizacao_destino_id: B.id });
    const s = await mov(m, 'SAIDA', 4, { localizacao_origem_id: B.id }); // B 1
    await mov(m, 'ENTRADA', 2, { localizacao_destino_id: B.id }); // B 3
    const aj = await mov(m, 'AJUSTE', 1); // total 6 -> 1 (medido: B 3 -> 1, A 3 -> 0)
    const [mv, ex, hi] = [await movimentacoes(m), await extrato(m), await historico(m)];
    for (const id of [s, aj]) {
      assert.deepStrictEqual(ex.get(id).prateleiras, mv.get(id).prateleiras, `extrato x Movimentacoes no movimento ${id}`);
    }
    assert.strictEqual(hi.get(s).saiu_de, 'B294 4');
    assert.strictEqual(hi.get(aj).saiu_de, 'B294 2 · posição padrão 3');
    assert.strictEqual(texto(mv.get(aj).prateleiras), 'B294 2 · padrao 3', 'premissa: Movimentacoes com a mesma conta');
    // a frase da tela Movimentacoes (MovimentacoesAlmoxarifado.js) montada do JSON dela = a celula do relatorio
    const daTela = (p) => p.map((x) => `${x.padrao ? 'posição padrão' : (x.codigo || 'sem endereço')} ${Number(x.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 6 })}`).join(' · ');
    for (const id of [s, aj]) assert.strictEqual(hi.get(id).saiu_de, daTela(mv.get(id).prateleiras), `relatorio x Movimentacoes no movimento ${id}`);
  });

  await test('[RN-294.07] sem gate novo: usuario sem perfil (PRODUCAO) le o extrato com `prateleiras` e o relatorio com saiu_de', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 3);
    const s = await mov(m, 'SAIDA', 2);
    setUser({ id: 77, nome: 'Chao 294', role: 'user', email: 'c294@t.com', modulos: ['almoxarifado'] });
    try {
      const r1 = await request(app).get(`${API}/materiais/${m}/extrato`);
      const r2 = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
      assert.strictEqual(r1.status, 200, JSON.stringify(r1.body));
      assert.strictEqual(r2.status, 200, JSON.stringify(r2.body));
      assert.strictEqual(texto(r1.body.movimentacoes.find((x) => x.id === s).prateleiras), 'A294 2');
      assert.strictEqual(r2.body.find((x) => x.id === s).saiu_de, 'A294 2');
    } finally { setUser({ ...ADMIN }); }
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
