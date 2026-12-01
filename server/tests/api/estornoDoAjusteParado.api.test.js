/**
 * Etapa 300 (D (298) 2, B1704) — o estorno de um Ajuste que nao mudou o total.
 *
 * O Ajuste para o mesmo total (10 -> 10) grava o total em `quantidade`; desde a 296 a regua mostra 0 para ele. O ESTORNO desse Ajuste copia a
 * quantidade (10) e tambem tem os saldos iguais — caia no ramo "parado, a quantidade movida" e mostrava 10 no painel, na tela Movimentacoes, no
 * Extrato e no relatorio. Agora as portas leem o tipo do original (`tipo_original`, pelo vinculo `movimento_estorno_id`) e a regua, nas duas
 * copias, trata o ESTORNO parado de AJUSTE/AJUSTE_INVENTARIO como o proprio Ajuste: 0. Nada gravado muda.
 *
 * RN-300.01 (o numero), RN-300.02 (o que nao muda), RN-300.03 (tipo_original no JSON), RN-300.04 (paridade com o arquivo do cliente).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa300-estorno-do-ajuste-e-virgula-nas-mensagens.md
 * Executar: cd server && node tests/api/estornoDoAjusteParado.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const reportService = require('../../services/almoxarifado/reportService');
const regua = require('../../services/almoxarifado/quantidadeDoMovimento');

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

const ADMIN = { id: 1, nome: 'Adm 300', role: 'admin', is_superadmin: 1, email: 'a300@t.com' };
const API = '/api/almoxarifado';

// RN-300.04: o arquivo do cliente (ESM) avaliado aqui, sem os `export` — mudar uma copia sem a outra fica vermelho.
function doCliente() {
  const arq = path.join(__dirname, '../../../client/src/components/almoxarifado/quantidadeDoMovimento.js');
  const fonte = fs.readFileSync(arq, 'utf8');
  assert.ok(/export function quantidadeDoMovimento/.test(fonte), 'premissa: o arquivo do cliente exporta quantidadeDoMovimento');
  const corpo = fonte.replace(/^export default .*$/m, '').replace(/^export /gm, '');
  // eslint-disable-next-line no-new-func
  return new Function(`${corpo}\nreturn { quantidadeDoMovimento, numeroPtBr, numeroPtBrFixo };`)();
}

(async () => {
  console.log('\n=== Etapa 300: o estorno do Ajuste que nao mudou o total (D (298) 2) ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0'); await cfg('liberacao_valor_ativo', '0');
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM300', nome: 'A300' });
  const loc = async (codigo) => {
    await post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A = await loc('A300'); const B = await loc('B300');
  let seq = 0;
  const material = async () => {
    const c = `EA300-${++seq}`;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,0,0,0,?,1)`, [c, c, A.id])).lastID;
  };
  const mov = async (m, tipo, q, extra = {}) => {
    const r = await post(`${API}/movimentacoes/v2`, { material_id: m, tipo, quantidade: q, motivo: 'teste 300', justificativa: 'teste 300',
      ...extra });
    assert.strictEqual(r.status, 201, `${tipo} de premissa: ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  const estornar = async (id) => {
    const r = await post(`${API}/movimentacoes/${id}/cancelar`, { motivo: 'teste 300 estorno' });
    assert.ok([200, 201].includes(r.status), `premissa: o estorno de #${id}: ${r.status} ${JSON.stringify(r.body)}`);
    const o = await dbGet(db, 'SELECT movimento_estorno_id FROM movimentacoes_almoxarifado WHERE id = ?', [id]);
    assert.ok(o.movimento_estorno_id, `premissa: #${id} com o vinculo do estorno`);
    return o.movimento_estorno_id;
  };
  const gravada = async (id) => dbGet(db, 'SELECT tipo, quantidade, saldo_anterior, saldo_posterior FROM movimentacoes_almoxarifado WHERE id = ?', [id]);
  const cli = doCliente();

  // Cenario: Entrada 10, Ajuste 10 -> 10 (parado) e o estorno dele; Ajuste 10 -> 7 e o estorno; Transferencia 2 de A para B e o estorno.
  const montar = async () => {
    const m = await material();
    const e = await mov(m, 'ENTRADA', 10);
    const parado = await mov(m, 'AJUSTE', 10);
    const estParado = await estornar(parado);
    const aj = await mov(m, 'AJUSTE', 7);
    const estAj = await estornar(aj);
    const t = await mov(m, 'TRANSFERENCIA', 2, { localizacao_origem_id: A.id, localizacao_destino_id: B.id });
    const estT = await estornar(t);
    return { m, e, parado, estParado, aj, estAj, t, estT };
  };

  await test('[RN-300.01/.02] premissas: o ESTORNO do Ajuste parado grava 10 com os saldos iguais (nada gravado muda)', async () => {
    const { estParado, estAj, estT } = await montar();
    const g = await gravada(estParado);
    assert.strictEqual(g.tipo, 'ESTORNO');
    assert.strictEqual(Number(g.quantidade), 10, 'o ESTORNO continua gravando o total copiado');
    assert.strictEqual(Number(g.saldo_anterior), Number(g.saldo_posterior), 'o total nao mudou');
    const ga = await gravada(estAj);
    assert.strictEqual(Number(ga.saldo_anterior), 7); assert.strictEqual(Number(ga.saldo_posterior), 10);
    const gt = await gravada(estT);
    assert.strictEqual(Number(gt.saldo_anterior), Number(gt.saldo_posterior), 'a transferencia estornada: parada');
  });

  await test('[RN-300.03, RN-300.01] GET /movimentacoes: tipo_original na linha ESTORNO e null nas outras; a regua (servidor e cliente) da 0', async () => {
    const { m, e, parado, estParado, estAj, estT } = await montar();
    const r = await request(app).get(`${API}/movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const mv = new Map(r.body.map((x) => [x.id, x]));
    assert.strictEqual(mv.get(estParado).tipo_original, 'AJUSTE');
    assert.strictEqual(mv.get(estAj).tipo_original, 'AJUSTE');
    assert.strictEqual(mv.get(estT).tipo_original, 'TRANSFERENCIA');
    assert.strictEqual(mv.get(e).tipo_original, null, 'a Entrada: null');
    assert.strictEqual(mv.get(parado).tipo_original, null, 'o proprio Ajuste: null');
    assert.strictEqual(regua.numeroDoMovimento(mv.get(estParado)), 0, 'o estorno do Ajuste parado: 0 (servidor)');
    assert.strictEqual(cli.quantidadeDoMovimento(mv.get(estParado)).numero, 0, 'o estorno do Ajuste parado: 0 (cliente)');
    assert.strictEqual(cli.quantidadeDoMovimento(mv.get(estAj)).numero, 3, 'a metade: o estorno do 10 -> 7 devolve 3');
    assert.strictEqual(cli.quantidadeDoMovimento(mv.get(estT)).numero, 2, 'a metade: o estorno da transferencia, a movida');
  });

  await test('[RN-300.03] o Extrato e o painel inicial trazem tipo_original', async () => {
    const { m, estParado, estT, e } = await montar();
    const x = await request(app).get(`${API}/materiais/${m}/extrato`);
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    const ex = new Map(x.body.movimentacoes.map((l) => [l.id, l]));
    assert.strictEqual(ex.get(estParado).tipo_original, 'AJUSTE');
    assert.strictEqual(ex.get(estT).tipo_original, 'TRANSFERENCIA');
    assert.strictEqual(ex.get(e).tipo_original, null);
    assert.strictEqual(cli.quantidadeDoMovimento(ex.get(estParado)).numero, 0);
    // o painel ordena por created_at (segundo): os dois estornos postos no topo, sem depender do empate
    await dbRun(db, "UPDATE movimentacoes_almoxarifado SET created_at = datetime('now', '+1 hour') WHERE id IN (?, ?)", [estParado, estT]);
    const d = await request(app).get(`${API}/dashboard`);
    assert.strictEqual(d.status, 200, JSON.stringify(d.body));
    const ult = new Map(d.body.ultimasMovimentacoes.map((l) => [l.id, l]));
    assert.ok(ult.has(estParado), `premissa: o estorno entre as ultimas: ${[...ult.keys()]}`);
    assert.strictEqual(ult.get(estParado).tipo_original, 'AJUSTE');
    assert.strictEqual(ult.get(estT).tipo_original, 'TRANSFERENCIA');
    assert.strictEqual(cli.quantidadeDoMovimento(ult.get(estParado)).numero, 0);
  });

  await test('[RN-300.01] relatorio (rota e servico): Quantidade 0 no estorno do Ajuste parado, 3 no do 10 -> 7, 2 no da transferencia; sem tipo_original', async () => {
    const { m, estParado, estAj, estT } = await montar();
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const h = new Map(r.body.map((x) => [x.id, x]));
    assert.strictEqual(h.get(estParado).quantidade, 0);
    assert.strictEqual(h.get(estAj).quantidade, 3);
    assert.strictEqual(h.get(estT).quantidade, 2);
    assert.ok(!('tipo_original' in h.get(estParado)), 'o relatorio nao ganha o campo');
    const linhas = await reportService.relatorioHistoricoMovimentacoes(db, { material_id: m });
    assert.strictEqual(linhas.find((l) => l.id === estParado).quantidade, 0, 'pelo servico');
    assert.strictEqual(linhas.find((l) => l.id === estT).quantidade, 2, 'pelo servico, a metade');
  });

  await test('[RN-300.01] planilha: a linha do estorno do Ajuste parado com Quantidade 0 (numero), a da transferencia com 2', async () => {
    const { m } = await montar();
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes/export`).query({ material_id: m })
      .buffer().parse(binaryParser);
    assert.strictEqual(r.status, 200, `export ${r.status}`);
    const wb = XLSX.read(r.body, { type: 'buffer' });
    const tab = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    const cab = tab[0];
    const iQ = cab.indexOf('Quantidade'); const iTipo = cab.indexOf('Código do tipo');
    const iAntes = cab.indexOf('Saldo antes'); const iApos = cab.indexOf('Saldo após');
    const estornos = tab.slice(1).filter((l) => l[iTipo] === 'ESTORNO');
    assert.strictEqual(estornos.length, 3, `premissa: tres estornos: ${JSON.stringify(estornos)}`);
    const parados = estornos.filter((l) => l[iAntes] === l[iApos]);
    assert.strictEqual(parados.length, 2, 'premissa: o do Ajuste parado e o da transferencia');
    assert.deepStrictEqual(parados.map((l) => l[iQ]).sort(), [0, 2]);
  });

  await test('[RN-300.04] paridade: numeroDoMovimento = quantidadeDoMovimento(m).numero, com o ESTORNO', async () => {
    const casos = [
      { tipo: 'ESTORNO', tipo_original: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 },
      { tipo: 'ESTORNO', tipo_original: 'AJUSTE_INVENTARIO', quantidade: 5, saldo_anterior: 15, saldo_posterior: 15 },
      { tipo: 'ESTORNO', tipo_original: 'TRANSFERENCIA', quantidade: 2, saldo_anterior: 3, saldo_posterior: 3 },
      { tipo: 'ESTORNO', tipo_original: null, quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 },
      { tipo: 'ESTORNO', quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 },
      { tipo: 'ESTORNO', tipo_original: 'AJUSTE', quantidade: 7, saldo_anterior: 7, saldo_posterior: 10 },
      { tipo: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 },
      { tipo: 'TRANSFERENCIA', tipo_original: 'AJUSTE', quantidade: 2, saldo_anterior: 3, saldo_posterior: 3 },
    ];
    for (const c of casos) {
      assert.strictEqual(regua.numeroDoMovimento(c), cli.quantidadeDoMovimento(c).numero, `caso ${JSON.stringify(c)}`);
    }
    assert.strictEqual(regua.numeroDoMovimento(casos[0]), 0, 'o estorno do Ajuste parado: 0');
    assert.strictEqual(regua.numeroDoMovimento(casos[1]), 0, 'o estorno do Ajuste de inventario parado: 0');
    assert.strictEqual(regua.numeroDoMovimento(casos[2]), 2, 'o da transferencia: a movida');
    assert.strictEqual(regua.numeroDoMovimento(casos[3]), 4, 'sem original achado: a gravada');
    assert.strictEqual(regua.numeroDoMovimento(casos[5]), 3, 'o que mudou o total: a diferenca');
    assert.strictEqual(regua.numeroDoMovimento(casos[7]), 2, 'tipo_original so vale no ESTORNO');
  });

  await test('[RN-300.04] paridade: numeroPtBr e numeroPtBrFixo do servidor = os do cliente', async () => {
    assert.strictEqual(typeof regua.numeroPtBr, 'function', 'o servidor tem numeroPtBr');
    assert.strictEqual(typeof regua.numeroPtBrFixo, 'function', 'o servidor tem numeroPtBrFixo');
    const casos = [2.5, 1500, 1500.25, -1e-7, 0.30000000000000004, 0.0011, 0, -0, -2.5, '3.5', null, undefined, '', 'x', 4.999999, 1234567.123456];
    for (const c of casos) assert.strictEqual(regua.numeroPtBr(c), cli.numeroPtBr(c), `numeroPtBr(${JSON.stringify(c)})`);
    for (const c of [92.30769, 10, 0.005, -0.001, 1234.567, null, 'x']) {
      assert.strictEqual(regua.numeroPtBrFixo(c, 2), cli.numeroPtBrFixo(c, 2), `numeroPtBrFixo(${JSON.stringify(c)}, 2)`);
    }
    assert.strictEqual(regua.numeroPtBr(2.5), '2,5', 'a metade com valor');
    assert.strictEqual(regua.numeroPtBr(1500), '1.500');
    assert.strictEqual(regua.numeroPtBrFixo(92.30769, 2), '92,31');
  });

  await test('[RN-300.03] sem gate novo: usuario sem perfil le o tipo_original e o 0 no relatorio', async () => {
    const { m, estParado } = await montar();
    setUser({ id: 78, nome: 'Chao 300', role: 'user', email: 'c300@t.com', modulos: ['almoxarifado'] });
    try {
      const r = await request(app).get(`${API}/movimentacoes`).query({ material_id: m });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.find((x) => x.id === estParado).tipo_original, 'AJUSTE');
      const h = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
      assert.strictEqual(h.status, 200, JSON.stringify(h.body));
      assert.strictEqual(h.body.find((x) => x.id === estParado).quantidade, 0);
    } finally { setUser({ ...ADMIN }); }
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
