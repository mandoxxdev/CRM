/**
 * Etapa 296 (D (295) 1, B1700) — o relatorio Historico de movimentacoes (tela e planilha) com o numero da regua das telas.
 *
 * O AJUSTE grava em `quantidade` o NOVO TOTAL (o Ajuste de 10 para 7 grava 7). Desde a Etapa 295 a tela Movimentacoes, o extrato e o painel
 * mostram quanto o estoque mudou (|depois − antes|; parado, a quantidade gravada — `client/.../quantidadeDoMovimento.js`). O relatorio e a
 * planilha continuavam com a gravada. Agora: a coluna Quantidade pela mesma regua (sem sinal, numero) e a coluna Saldo antes ao lado de Saldo apos.
 *
 * RN-296.04 (o numero), RN-296.05 (a coluna), RN-296.06 (paridade com o arquivo do cliente), RN-296.07 (sem gate novo, estornado fora).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa296-painel-e-historico-de-movimentacoes.md
 * Executar: cd server && node tests/api/historicoNumeroDoAjuste.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const reportService = require('../../services/almoxarifado/reportService');
const { numeroDoMovimento } = require('../../services/almoxarifado/quantidadeDoMovimento');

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

const ADMIN = { id: 1, nome: 'Adm 296', role: 'admin', is_superadmin: 1, email: 'a296@t.com' };
const API = '/api/almoxarifado';

// RN-296.06: a regua do cliente, lida do PROPRIO arquivo (ESM) — `export` tirado, avaliada aqui. Mudar uma sem a outra fica vermelho.
function reguaDoCliente() {
  const arq = path.join(__dirname, '../../../client/src/components/almoxarifado/quantidadeDoMovimento.js');
  const fonte = fs.readFileSync(arq, 'utf8');
  assert.ok(/export function quantidadeDoMovimento/.test(fonte), 'premissa: o arquivo do cliente exporta quantidadeDoMovimento');
  const corpo = fonte.replace(/^export default .*$/m, '').replace(/^export /gm, '');
  // eslint-disable-next-line no-new-func
  return new Function(`${corpo}\nreturn quantidadeDoMovimento;`)();
}

(async () => {
  console.log('\n=== Etapa 296: o numero do Ajuste no Historico de movimentacoes (D (295) 1) ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0'); await cfg('liberacao_valor_ativo', '0');
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM296', nome: 'A296' });
  const loc = async (codigo) => {
    await post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A = await loc('A296'); const B = await loc('B296');
  let seq = 0;
  const material = async () => {
    const c = `HN296-${++seq}`;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,0,0,0,?,1)`, [c, c, A.id])).lastID;
  };
  const mov = async (m, tipo, q, extra = {}) => {
    const r = await post(`${API}/movimentacoes/v2`, { material_id: m, tipo, quantidade: q, motivo: 'teste 296', justificativa: 'teste 296',
      ...extra });
    assert.strictEqual(r.status, 201, `${tipo} de premissa: ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  const historico = async (m) => {
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return new Map(r.body.map((x) => [x.id, x]));
  };
  const gravada = async (id) => dbGet(db, 'SELECT quantidade, saldo_anterior, saldo_posterior FROM movimentacoes_almoxarifado WHERE id = ?', [id]);

  // Cenario: Entrada 10, Ajuste 10 -> 7, Ajuste 7 -> 9, Saida 6, Transferencia 2 de A para B.
  const montar = async () => {
    const m = await material();
    const e = await mov(m, 'ENTRADA', 10);
    const aj1 = await mov(m, 'AJUSTE', 7);
    const aj2 = await mov(m, 'AJUSTE', 9);
    const s = await mov(m, 'SAIDA', 6);
    const t = await mov(m, 'TRANSFERENCIA', 2, { localizacao_origem_id: A.id, localizacao_destino_id: B.id });
    return { m, e, aj1, aj2, s, t };
  };

  await test('[RN-296.04] pela rota: o Ajuste 10 -> 7 com Quantidade 3 (gravada 7), o 7 -> 9 com 2; Saida 6, Entrada 10, Transferencia 2', async () => {
    const { m, e, aj1, aj2, s, t } = await montar();
    assert.strictEqual(Number((await gravada(aj1)).quantidade), 7, 'premissa: o Ajuste grava o novo total');
    assert.strictEqual(Number((await gravada(aj2)).quantidade), 9, 'premissa: o Ajuste grava o novo total');
    const tg = await gravada(t);
    assert.strictEqual(Number(tg.saldo_anterior), Number(tg.saldo_posterior), 'premissa: a transferencia nao muda o total');
    const h = await historico(m);
    assert.strictEqual(h.get(aj1).quantidade, 3);
    assert.strictEqual(h.get(aj2).quantidade, 2);
    assert.strictEqual(h.get(s).quantidade, 6);
    assert.strictEqual(h.get(e).quantidade, 10);
    assert.strictEqual(h.get(t).quantidade, 2);
  });

  await test('[RN-296.04, Fase 5] o Ajuste que nao muda o total sai com Quantidade 0 (antes, a gravada); a transferencia continua com a movida', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 10);
    const parado = await mov(m, 'AJUSTE', 10);
    const t = await mov(m, 'TRANSFERENCIA', 2, { localizacao_origem_id: A.id, localizacao_destino_id: B.id });
    const g = await gravada(parado);
    assert.strictEqual(Number(g.quantidade), 10, 'premissa: o Ajuste para o mesmo total grava 10');
    assert.strictEqual(Number(g.saldo_anterior), Number(g.saldo_posterior), 'premissa: o total nao mudou');
    const h = await historico(m);
    assert.strictEqual(h.get(parado).quantidade, 0);
    assert.strictEqual(h.get(t).quantidade, 2);
  });

  await test('[RN-296.04] pelo servico (relatorioHistoricoMovimentacoes): o mesmo numero', async () => {
    const { m, aj1, s } = await montar();
    const linhas = await reportService.relatorioHistoricoMovimentacoes(db, { material_id: m });
    assert.strictEqual(linhas.find((l) => l.id === aj1).quantidade, 3);
    assert.strictEqual(linhas.find((l) => l.id === s).quantidade, 6);
  });

  await test('[RN-296.05] a coluna "Saldo antes" entre "Quantidade" e "Saldo após" na lista de colunas servida', async () => {
    const r = await request(app).get(`${API}/relatorios`);
    assert.strictEqual(r.status, 200);
    const lista = Array.isArray(r.body) ? r.body : (r.body.relatorios || []);
    const hist = lista.find((x) => (x.tipo || x.chave) === 'historico-movimentacoes');
    assert.ok(hist, `premissa: o historico na lista: ${JSON.stringify(r.body).slice(0, 300)}`);
    const chaves = hist.colunas.map((c) => c.chave);
    const i = chaves.indexOf('saldo_anterior');
    assert.ok(i >= 0, `sem saldo_anterior: ${JSON.stringify(chaves)}`);
    assert.strictEqual(hist.colunas[i].rotulo, 'Saldo antes');
    assert.strictEqual(chaves[i - 1], 'quantidade', JSON.stringify(chaves));
    assert.strictEqual(chaves[i + 1], 'saldo_posterior', JSON.stringify(chaves));
  });

  await test('[RN-296.04/.05] planilha: Quantidade 3 no Ajuste 10 -> 7, numerica, e "Saldo antes" 10 antes de "Saldo após" 7', async () => {
    const { m } = await montar();
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes/export`).query({ material_id: m })
      .buffer().parse(binaryParser);
    assert.strictEqual(r.status, 200, `export ${r.status}`);
    const wb = XLSX.read(r.body, { type: 'buffer' });
    const tab = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    const cab = tab[0];
    const iQ = cab.indexOf('Quantidade'); const iAntes = cab.indexOf('Saldo antes'); const iApos = cab.indexOf('Saldo após');
    assert.ok(iAntes >= 0, `sem "Saldo antes": ${JSON.stringify(cab)}`);
    assert.strictEqual(iAntes, iQ + 1, JSON.stringify(cab));
    assert.strictEqual(iApos, iAntes + 1, JSON.stringify(cab));
    const ajustes = tab.slice(1).filter((l) => l[cab.indexOf('Código do tipo')] === 'AJUSTE');
    const de10para7 = ajustes.find((l) => l[iAntes] === 10 && l[iApos] === 7);
    assert.ok(de10para7, `premissa: o Ajuste 10 -> 7 na planilha: ${JSON.stringify(ajustes)}`);
    assert.strictEqual(de10para7[iQ], 3);
    const saida = tab.slice(1).find((l) => l[cab.indexOf('Código do tipo')] === 'SAIDA');
    assert.strictEqual(saida[iQ], 6, 'a metade positiva: a Saida com a quantidade dela');
  });

  await test('[RN-296.06] paridade: numeroDoMovimento (servidor) = quantidadeDoMovimento(m).numero (arquivo do cliente)', async () => {
    const doCliente = reguaDoCliente();
    const casos = [
      { quantidade: 5, saldo_anterior: 0, saldo_posterior: 5 },
      { quantidade: 7, saldo_anterior: 10, saldo_posterior: 7 },
      { quantidade: 12, saldo_anterior: 10, saldo_posterior: 12 },
      { quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 },
      { quantidade: 0.2, saldo_anterior: 0.3, saldo_posterior: 0.1 },
      { quantidade: 1.5, saldo_anterior: 3, saldo_posterior: 1.5 },
      { quantidade: 2 },
      { quantidade: null, saldo_anterior: 4, saldo_posterior: 4 },
      { quantidade: '3', saldo_anterior: '8', saldo_posterior: '5' },
      // Fase 5: o Ajuste que nao muda o total (para o mesmo total, ou a prateleira para o que ja tinha) — 0, nao a gravada
      { tipo: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 },
      { tipo: 'AJUSTE_INVENTARIO', quantidade: 5, saldo_anterior: 15, saldo_posterior: 15 },
      { tipo: 'TRANSFERENCIA', quantidade: 2, saldo_anterior: 3, saldo_posterior: 3 },
    ];
    for (const c of casos) {
      assert.strictEqual(numeroDoMovimento(c), doCliente(c).numero, `caso ${JSON.stringify(c)}`);
    }
    assert.strictEqual(numeroDoMovimento({ quantidade: 7, saldo_anterior: 10, saldo_posterior: 7 }), 3, 'a metade com valor');
    assert.strictEqual(numeroDoMovimento({ tipo: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 }), 0, 'o Ajuste parado: 0');
    assert.strictEqual(numeroDoMovimento({ tipo: 'TRANSFERENCIA', quantidade: 2, saldo_anterior: 3, saldo_posterior: 3 }), 2, 'a transferencia: a movida');
  });

  await test('[RN-296.04 integracao] o mesmo Ajuste pelo relatorio e pelo GET /movimentacoes: o numero = |depois − antes| do livro', async () => {
    const { m, aj1, aj2 } = await montar();
    const r = await request(app).get(`${API}/movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200);
    const mv = new Map(r.body.map((x) => [x.id, x]));
    const h = await historico(m);
    for (const id of [aj1, aj2]) {
      assert.strictEqual(h.get(id).saldo_anterior, mv.get(id).saldo_anterior);
      assert.strictEqual(h.get(id).saldo_posterior, mv.get(id).saldo_posterior);
      assert.strictEqual(h.get(id).quantidade, Math.abs(mv.get(id).saldo_posterior - mv.get(id).saldo_anterior));
      assert.notStrictEqual(h.get(id).quantidade, mv.get(id).quantidade, 'premissa: a gravada do Ajuste e outra');
    }
  });

  await test('[RN-296.07] sem gate novo e o estornado fora: usuario sem perfil le o numero; o Ajuste estornado sai do relatorio', async () => {
    const { m, aj1, aj2 } = await montar();
    const est = await post(`${API}/movimentacoes/${aj2}/cancelar`, { motivo: 'teste 296 estorno' });
    assert.ok([200, 201].includes(est.status), `premissa: o estorno do Ajuste: ${est.status} ${JSON.stringify(est.body)}`);
    const h0 = await historico(m);
    assert.ok(!h0.has(aj2), 'o Ajuste estornado continua no relatorio');
    assert.ok(h0.has(aj1), 'a metade positiva: o outro Ajuste continua');
    // Fase 2: a linha ESTORNO copia a quantidade do original (9, o novo total do Ajuste 7 -> 9) e tira 2 do total — o relatorio diz 2
    const linhaEstorno = [...h0.values()].find((l) => l.tipo === 'ESTORNO');
    assert.ok(linhaEstorno, 'premissa: a linha ESTORNO no relatorio');
    assert.strictEqual(Number((await gravada(linhaEstorno.id)).quantidade), 9, 'premissa: o ESTORNO grava a quantidade do Ajuste');
    assert.strictEqual(linhaEstorno.quantidade, 2);
    setUser({ id: 77, nome: 'Chao 296', role: 'user', email: 'c296@t.com', modulos: ['almoxarifado'] });
    try {
      const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.find((x) => x.id === aj1).quantidade, 3);
    } finally { setUser({ ...ADMIN }); }
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
