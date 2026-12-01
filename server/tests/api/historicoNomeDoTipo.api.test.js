/**
 * Etapa 297 (D (296) 1, B1701) — o relatorio Historico de movimentacoes (tela e planilha) com o NOME do tipo.
 *
 * A coluna Tipo do relatorio escrevia o codigo gravado (SAIDA, ENTRADA_COMPRA), enquanto o painel e a tela Movimentacoes escrevem o nome da
 * lista unica (`client/src/components/almoxarifado/tiposDeMovimento.js`, Etapa 296). Agora: a coluna Tipo com o nome (`tipo_nome`) e o codigo
 * numa coluna "Código do tipo" logo depois (o filtro Tipo de movimento pede o codigo). O JSON continua com `tipo` = codigo.
 *
 * RN-297.02 (o nome e as colunas), RN-297.03 (paridade com o arquivo do cliente), RN-297.05 (sem gate novo; a planilha numerica).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa297-nome-dos-tipos-e-virgula-no-extrato.md
 * Executar: cd server && node tests/api/historicoNomeDoTipo.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const reportService = require('../../services/almoxarifado/reportService');
const tiposDoServidor = require('../../services/almoxarifado/tiposDeMovimento');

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

const ADMIN = { id: 1, nome: 'Adm 297', role: 'admin', is_superadmin: 1, email: 'a297@t.com' };
const API = '/api/almoxarifado';

// RN-297.03: a lista do cliente, lida do PROPRIO arquivo (ESM) — `export` tirado, avaliada aqui. Mudar um nome so de um lado fica vermelho.
function listaDoCliente() {
  const arq = path.join(__dirname, '../../../client/src/components/almoxarifado/tiposDeMovimento.js');
  const fonte = fs.readFileSync(arq, 'utf8');
  assert.ok(/export function tipoDoMovimento/.test(fonte), 'premissa: o arquivo do cliente exporta tipoDoMovimento');
  const corpo = fonte.replace(/^export default .*$/m, '').replace(/^export /gm, '');
  // eslint-disable-next-line no-new-func
  return new Function(`${corpo}\nreturn { TIPOS_DO_LIVRO, ROTULOS_SO_DE_EXIBICAO, tipoDoMovimento };`)();
}

(async () => {
  console.log('\n=== Etapa 297: o nome do tipo no Historico de movimentacoes (D (296) 1) ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0'); await cfg('liberacao_valor_ativo', '0');
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM297', nome: 'A297' });
  const loc = async (codigo) => {
    await post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A = await loc('A297'); const B = await loc('B297');
  let seq = 0;
  const material = async () => {
    const c = `HT297-${++seq}`;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,0,0,0,?,1)`, [c, c, A.id])).lastID;
  };
  const mov = async (m, tipo, q, extra = {}) => {
    const r = await post(`${API}/movimentacoes/v2`, { material_id: m, tipo, quantidade: q, motivo: 'teste 297', justificativa: 'teste 297',
      ...extra });
    assert.strictEqual(r.status, 201, `${tipo} de premissa: ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  const historico = async (m) => {
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return new Map(r.body.map((x) => [x.id, x]));
  };

  // Cenario: Entrada 10, Ajuste 10 -> 7, Saida 1.5, Transferencia 2 de A para B.
  const montar = async () => {
    const m = await material();
    const e = await mov(m, 'ENTRADA', 10);
    const aj = await mov(m, 'AJUSTE', 7);
    const s = await mov(m, 'SAIDA', 1.5);
    const t = await mov(m, 'TRANSFERENCIA', 2, { localizacao_origem_id: A.id, localizacao_destino_id: B.id });
    return { m, e, aj, s, t };
  };

  await test('[RN-297.02] pela rota: tipo_nome com o nome (Entrada, Ajuste, Saída, Transferência) e tipo com o codigo, como antes', async () => {
    const { m, e, aj, s, t } = await montar();
    const h = await historico(m);
    assert.strictEqual(h.get(e).tipo_nome, 'Entrada');
    assert.strictEqual(h.get(aj).tipo_nome, 'Ajuste');
    assert.strictEqual(h.get(s).tipo_nome, 'Saída');
    assert.strictEqual(h.get(t).tipo_nome, 'Transferência');
    assert.strictEqual(h.get(s).tipo, 'SAIDA', 'o codigo continua em tipo');
    assert.strictEqual(h.get(t).tipo, 'TRANSFERENCIA', 'o codigo continua em tipo');
  });

  await test('[RN-297.02] pelo servico (relatorioHistoricoMovimentacoes): o mesmo nome; tipo desconhecido sai como gravado', async () => {
    const { m, s } = await montar();
    const linhas = await reportService.relatorioHistoricoMovimentacoes(db, { material_id: m });
    assert.strictEqual(linhas.find((l) => l.id === s).tipo_nome, 'Saída');
    assert.strictEqual(tiposDoServidor.nomeDoTipo('TIPO_QUE_NAO_EXISTE'), 'TIPO_QUE_NAO_EXISTE');
    assert.strictEqual(tiposDoServidor.nomeDoTipo('constructor'), 'constructor');
    assert.strictEqual(tiposDoServidor.nomeDoTipo('ENTRADA_COMPRA'), 'Entrada por compra');
    assert.strictEqual(tiposDoServidor.nomeDoTipo('AJUSTE_INVENTARIO'), 'Ajuste (inventário)');
  });

  await test('[RN-297.02] as colunas servidas: "Tipo" (tipo_nome) seguida de "Código do tipo" (tipo), antes de "Quantidade"', async () => {
    const r = await request(app).get(`${API}/relatorios`);
    assert.strictEqual(r.status, 200);
    const lista = Array.isArray(r.body) ? r.body : (r.body.relatorios || []);
    const hist = lista.find((x) => (x.tipo || x.chave) === 'historico-movimentacoes');
    assert.ok(hist, 'premissa: o historico na lista');
    const chaves = hist.colunas.map((c) => c.chave);
    const i = chaves.indexOf('tipo_nome');
    assert.ok(i >= 0, `sem tipo_nome: ${JSON.stringify(chaves)}`);
    assert.strictEqual(hist.colunas[i].rotulo, 'Tipo');
    assert.strictEqual(chaves[i + 1], 'tipo', JSON.stringify(chaves));
    assert.strictEqual(hist.colunas[i + 1].rotulo, 'Código do tipo');
    assert.strictEqual(chaves[i + 2], 'quantidade', JSON.stringify(chaves));
    assert.strictEqual(hist.colunas.filter((c) => c.rotulo === 'Tipo').length, 1, 'uma coluna Tipo so');
  });

  await test('[RN-297.02/.05] planilha: "Tipo" com o nome e "Código do tipo" com o codigo; Quantidade e saldos numericos (1.5, nao "1,5")', async () => {
    const { m } = await montar();
    const r = await request(app).get(`${API}/relatorios/historico-movimentacoes/export`).query({ material_id: m })
      .buffer().parse(binaryParser);
    assert.strictEqual(r.status, 200, `export ${r.status}`);
    const wb = XLSX.read(r.body, { type: 'buffer' });
    const tab = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    const cab = tab[0];
    const iTipo = cab.indexOf('Tipo'); const iCod = cab.indexOf('Código do tipo'); const iQ = cab.indexOf('Quantidade');
    assert.ok(iTipo >= 0 && iCod === iTipo + 1, JSON.stringify(cab));
    const saida = tab.slice(1).find((l) => l[iCod] === 'SAIDA');
    assert.ok(saida, `premissa: a Saida na planilha: ${JSON.stringify(tab)}`);
    assert.strictEqual(saida[iTipo], 'Saída');
    assert.strictEqual(saida[iQ], 1.5, 'a quantidade continua numero');
    assert.strictEqual(typeof saida[cab.indexOf('Saldo antes')], 'number');
    assert.strictEqual(typeof saida[cab.indexOf('Saldo após')], 'number');
    const transf = tab.slice(1).find((l) => l[iCod] === 'TRANSFERENCIA');
    assert.strictEqual(transf[iTipo], 'Transferência');
  });

  await test('[RN-297.03] paridade: nomeDoTipo (servidor) = tipoDoMovimento(t).label (arquivo do cliente), as mesmas chaves', async () => {
    const cli = listaDoCliente();
    const chavesCli = [...cli.TIPOS_DO_LIVRO.map((t) => t.value), ...Object.keys(cli.ROTULOS_SO_DE_EXIBICAO)].sort();
    assert.ok(chavesCli.length >= 30, `premissa: a lista do cliente tem os tipos (${chavesCli.length})`);
    assert.deepStrictEqual(Object.keys(tiposDoServidor.NOMES_DOS_TIPOS).sort(), chavesCli, 'as duas listas com as mesmas chaves');
    for (const t of [...chavesCli, 'TIPO_QUE_NAO_EXISTE', 'constructor', 'toString', '']) {
      assert.strictEqual(tiposDoServidor.nomeDoTipo(t), cli.tipoDoMovimento(t).label, `tipo ${JSON.stringify(t)}`);
    }
  });

  await test('[RN-297.02 integracao] o mesmo movimento pelo relatorio e pelo GET /movimentacoes: o codigo igual e o nome da lista do cliente', async () => {
    const { m, aj, s, t } = await montar();
    const r = await request(app).get(`${API}/movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200);
    const mv = new Map(r.body.map((x) => [x.id, x]));
    const h = await historico(m);
    const cli = listaDoCliente();
    for (const id of [aj, s, t]) {
      assert.strictEqual(h.get(id).tipo, mv.get(id).tipo);
      assert.strictEqual(h.get(id).tipo_nome, cli.tipoDoMovimento(mv.get(id).tipo).label);
    }
  });

  await test('[RN-297.05] sem gate novo: usuario sem perfil le o nome; o filtro tipo continua pelo codigo', async () => {
    const { m, s } = await montar();
    setUser({ id: 78, nome: 'Chao 297', role: 'user', email: 'c297@t.com', modulos: ['almoxarifado'] });
    try {
      const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m, tipo: 'saida' });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.deepStrictEqual(r.body.map((x) => x.id), [s]);
      assert.strictEqual(r.body[0].tipo_nome, 'Saída');
    } finally { setUser({ ...ADMIN }); }
  });

  await test('[RN-297.06] o filtro Tipo de movimento aceita o nome que a coluna escreve ("Saída", "saida", "Transferência") e o codigo; outro texto, nada', async () => {
    const { m, s, t } = await montar();
    const filtrar = async (tipo) => {
      const r = await request(app).get(`${API}/relatorios/historico-movimentacoes`).query({ material_id: m, tipo });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      return r.body.map((x) => x.id);
    };
    assert.deepStrictEqual(await filtrar('Saída'), [s]);
    assert.deepStrictEqual(await filtrar(' saida '), [s]);
    assert.deepStrictEqual(await filtrar('SAIDA'), [s], 'o codigo, como antes');
    assert.deepStrictEqual(await filtrar('Transferência'), [t]);
    assert.deepStrictEqual(await filtrar('Entrada por compra'), [], 'o nome de outro tipo: so ele (nenhum neste material)');
    assert.deepStrictEqual(await filtrar('Saídas'), [], 'texto que nao e nome nem codigo: nada');
    // Fase 5: o '[]' de "Entrada por compra" acima passaria com a traducao quebrada — a metade positiva dos nomes de varias palavras
    assert.strictEqual(tiposDoServidor.codigoDoTipo(' Entrada  por   compra '), 'ENTRADA_COMPRA');
    assert.strictEqual(tiposDoServidor.codigoDoTipo('SAÍDA PARA PRODUÇÃO'), 'SAIDA_PRODUCAO');
    assert.strictEqual(tiposDoServidor.codigoDoTipo('ajuste (inventario)'), 'AJUSTE_INVENTARIO');
    assert.strictEqual(tiposDoServidor.codigoDoTipo('saida_producao'), 'SAIDA_PRODUCAO', 'o codigo em minusculas, como antes');
    assert.strictEqual(tiposDoServidor.codigoDoTipo(['a', 'b']), '', 'nao texto: sem filtro, como antes');
    const reg = (await request(app).get(`${API}/relatorios`)).body;
    const hist = (Array.isArray(reg) ? reg : reg.relatorios).find((x) => (x.tipo || x.chave) === 'historico-movimentacoes');
    assert.strictEqual(hist.params.find((p) => p.nome === 'tipo').rotulo, 'Tipo de movimento (nome ou código)');
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
