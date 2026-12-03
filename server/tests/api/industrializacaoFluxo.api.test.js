/**
 * Etapa 291 (T10) — Controle de Industrialização, de ponta a ponta PELA ROTA (registrador de produção sobre SQLite real):
 * criar ordem → orçamento → lote de XMLs com os casos de borda do pedido (mesmo código repetido na nota, desconto no rodapé, devolução
 * parcial + refaturamento, remessa, CFOP fora das listas, quantidade acima do orçado, item sem orçamento, por conta e ordem) → vínculo
 * → pagamentos → apuração → relatório (snapshot que não muda) → link assinado; PDF com texto (DANFE) substituído pelo XML; nota em outra
 * ordem; documento escaneado sem e com leitura por IA; revisão que trava o reprocessar; portão do Comercial.
 */
const assert = require('assert');
const express = require('express');
const request = require('supertest');
const sqlite3 = require('sqlite3');
const os = require('os');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');

const registrar = require('../../routes/industrializacao');
const importacao = require('../../services/industrializacao/importacao');
const vinculo = require('../../services/industrializacao/vinculo');
const { validarNota } = importacao;

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const db = new sqlite3.Database(':memory:');
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, (e) => (e ? rej(e) : res())));
const get1 = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => (e ? rej(e) : res(r))));
const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (e, r) => (e ? rej(e) : res(r))));
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ind-'));
const P = '/api/comercial/industrializacao';

let quem = { id: 1, role: 'admin' };
let app; let appIA;
const auth = (req, res, next) => { req.user = { ...quem }; next(); };
const portao = (req, res, next) => (req.user.semComercial ? res.status(403).json({ error: 'Sem acesso ao Comercial.' }) : next());

const CLIENTE = '11222333000181';
const FORN = '22333444000190';
const TERCEIRO = '33444555000102';

/* ---------- fábrica de NF-e ---------- */
function chave(cnpj, serie, nNF) {
  const base = `352611${cnpj}55${String(serie).padStart(3, '0')}${String(nNF).padStart(9, '0')}1${String(nNF).padStart(8, '0')}`;
  let soma = 0; let peso = 2;
  for (let i = base.length - 1; i >= 0; i -= 1) { soma += Number(base[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
  const r = soma % 11;
  return base + (r < 2 ? 0 : 11 - r);
}
function xmlNfe({ nNF, serie = '1', emit = FORN, emitNome = 'ACOS INTERSTEEL LTDA', dest = CLIENTE, destNome = 'CLIENTE TESTE SA', itens, vDesc = '0.00', vIPI = '0.00', vNF, infCpl = '', entrega = null }) {
  const k = chave(emit, serie, nNF);
  const vProd = itens.reduce((s, i) => s + Math.round(Number(i.vProd) * 100), 0) / 100;
  const det = itens.map((i, n) => `<det nItem="${n + 1}"><prod><cProd>${i.cProd}</cProd><xProd>${i.xProd}</xProd><NCM>72085100</NCM><CFOP>${i.CFOP}</CFOP>`
    + `<uCom>${i.uCom}</uCom><qCom>${i.qCom}</qCom><vUnCom>${i.vUnCom}</vUnCom><vProd>${i.vProd}</vProd></prod>`
    + `<imposto><IPI><IPITrib><vIPI>${i.vIPI || '0.00'}</vIPI></IPITrib></IPI></imposto></det>`).join('');
  return { chave: k, xml: `<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe${k}" versao="4.00">`
    + `<ide><natOp>VENDA</natOp><serie>${serie}</serie><nNF>${nNF}</nNF><dhEmi>2026-11-1${nNF % 9}T10:00:00-03:00</dhEmi></ide>`
    + `<emit><CNPJ>${emit}</CNPJ><xNome>${emitNome}</xNome><IE>123</IE></emit><dest><CNPJ>${dest}</CNPJ><xNome>${destNome}</xNome></dest>`
    + (entrega ? `<entrega><CNPJ>${entrega.cnpj}</CNPJ><xNome>${entrega.nome}</xNome></entrega>` : '')
    + `${det}<total><ICMSTot><vProd>${vProd.toFixed(2)}</vProd><vDesc>${vDesc}</vDesc><vIPI>${vIPI}</vIPI><vFrete>0.00</vFrete><vOutro>0.00</vOutro><vNF>${vNF}</vNF></ICMSTot></total>`
    + `<infAdic><infCpl>${infCpl}</infCpl></infAdic></infNFe></NFe><protNFe><infProt><chNFe>${k}</chNFe></infProt></protNFe></nfeProc>` };
}
const CHAPA = 'CHAPA ACO 1020 3/16 X 1200 X 3000';
const TUBO = 'TUBO QUADRADO 50 X 50 X 3';
const PARAF = 'PARAFUSO SEXTAVADO M10';
const NF = {
  // mesmo código 4710 duas vezes (itens distintos pela sequência) e 520 kg contra 260 orçados; parafuso fora do orçamento
  nf1: xmlNfe({ nNF: 6668, itens: [
    { cProd: '4710', xProd: CHAPA, CFOP: '5101', uCom: 'KG', qCom: '260.0000', vUnCom: '8.7650000000', vProd: '2278.90' },
    { cProd: '4710', xProd: CHAPA, CFOP: '5101', uCom: 'KG', qCom: '260.0000', vUnCom: '8.7650000000', vProd: '2278.90' },
    { cProd: '5000', xProd: PARAF, CFOP: '5101', uCom: 'UN', qCom: '100.0000', vUnCom: '0.50', vProd: '50.00' },
  ], vNF: '4607.80' }),
  // desconto no rodapé + IPI; nota contra um terceiro, entregue por conta e ordem
  nf2: xmlNfe({ nNF: 6670, dest: TERCEIRO, destNome: 'TERCEIRO LTDA', infCpl: 'Material entregue por conta e ordem a GMP Industriais', entrega: { cnpj: '99888777000166', nome: 'GMP INDUSTRIAIS' },
    itens: [{ cProd: 'T50', xProd: TUBO, CFOP: '6101', uCom: 'PC', qCom: '10.0000', vUnCom: '120.00', vProd: '1200.00', vIPI: '60.00' }], vDesc: '100.00', vIPI: '60.00', vNF: '1160.00' }),
  // devolução parcial emitida pelo cliente (fornecedor = destinatário) e o refaturamento pelo mesmo valor
  nf3: xmlNfe({ nNF: 812, emit: CLIENTE, emitNome: 'CLIENTE TESTE SA', dest: FORN, destNome: 'ACOS INTERSTEEL LTDA',
    itens: [{ cProd: '5000', xProd: PARAF, CFOP: '5202', uCom: 'UN', qCom: '100.0000', vUnCom: '0.50', vProd: '50.00' }], vNF: '50.00' }),
  nf4: xmlNfe({ nNF: 6690, itens: [{ cProd: '5000', xProd: PARAF, CFOP: '5101', uCom: 'UN', qCom: '100.0000', vUnCom: '0.50', vProd: '50.00' }], vNF: '50.00' }),
  // remessa: fica fora da conta e do vínculo
  nf5: xmlNfe({ nNF: 6700, itens: [{ cProd: '9', xProd: 'GABARITO', CFOP: '5901', uCom: 'UN', qCom: '1.0000', vUnCom: '300.00', vProd: '300.00' }], vNF: '300.00' }),
  // bonificação (5910): fora das listas → indefinido, fora da conta até alguém escolher
  nf6: xmlNfe({ nNF: 6710, itens: [{ cProd: '8', xProd: 'AMOSTRA', CFOP: '5910', uCom: 'UN', qCom: '1.0000', vUnCom: '10.00', vProd: '10.00' }], vNF: '10.00' }),
  nf7: xmlNfe({ nNF: 7001, itens: [{ cProd: '4710', xProd: CHAPA, CFOP: '5101', uCom: 'KG', qCom: '100.0000', vUnCom: '9.99', vProd: '999.00' }], vNF: '999.00' }),
};

function pdfComTexto(linhas) {
  return new Promise((res) => {
    const d = new PDFDocument(); const b = [];
    d.on('data', (x) => b.push(x)); d.on('end', () => res(Buffer.concat(b)));
    linhas.forEach((l) => d.text(l)); d.end();
  });
}
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]);

const ids = {};
async function subir(ordemId, arquivos, a = app) {
  let r = request(a).post(`${P}/ordens/${ordemId}/documentos`);
  arquivos.forEach(([nome, buf]) => { r = r.attach('arquivos', Buffer.isBuffer(buf) ? buf : Buffer.from(buf), nome); });
  const resp = await r;
  await importacao.aguardarFila();
  return resp;
}
const detalhe = async (id) => (await request(app).get(`${P}/ordens/${id}`)).body;

/* ================================================================== testes */

test('[RN-291.20] sem o Comercial → 403 em toda rota (portão aplicado)', async () => {
  quem = { id: 2, semComercial: true };
  for (const [m, u] of [['get', '/ordens'], ['post', '/ordens'], ['get', '/ordens/1'], ['post', '/ordens/1/relatorio']]) {
    const r = await request(app)[m](`${P}${u}`).send({});
    assert.strictEqual(r.status, 403, `${m} ${u}`);
  }
  quem = { id: 1, role: 'admin' };
});

test('[contrato] criar ordem: recusas literais', async () => {
  let r = await request(app).post(`${P}/ordens`).send({});
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Escolha o cliente.']);
  r = await request(app).post(`${P}/ordens`).send({ cliente_id: 999 });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Cliente não encontrado.']);
  r = await request(app).post(`${P}/ordens`).send({ cliente_id: 1, valor_pedido: 'abc' });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Valor inválido: use números (ex.: 1234,56).']);
});

test('[RN-291.18] criar ordem com pedido e entrada: código, quem e quando', async () => {
  const r = await request(app).post(`${P}/ordens`).send({ cliente_id: 1, descricao: 'Estrutura do silo', valor_pedido: '50.000,00', entrada: { valor: '10000', data: '2026-11-01' } });
  assert.strictEqual(r.status, 201);
  assert.match(r.body.codigo, /^IND-\d{4}-0001$/);
  ids.o1 = r.body.id; ids.cod1 = r.body.codigo;
  const d = await detalhe(ids.o1);
  assert.strictEqual(d.ordem.valor_pedido, '50000.00');
  assert.strictEqual(d.ordem.valor_pedido_por, 'Ana');
  assert.ok(d.ordem.valor_pedido_em);
  assert.strictEqual(d.pagamentos.length, 1);
  assert.deepStrictEqual([d.pagamentos[0].tipo, d.pagamentos[0].valor, d.pagamentos[0].informado_por], ['entrada', '10000.00', 'Ana']);
});

test('[contrato] orçamento: número obrigatório; itens com unitário de 3 casas e total exato', async () => {
  let r = await request(app).post(`${P}/ordens/${ids.o1}/orcamentos`).send({ itens: [] });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Informe o número do orçamento.']);
  r = await request(app).post(`${P}/ordens/${ids.o1}/orcamentos`).send({
    numero: '000099', fornecedor_cnpj: '22.333.444/0001-90', data_emissao: '2026-10-20', condicao_pagamento: '28 DDL',
    itens: [
      { descricao: CHAPA, unidade: 'KG', quantidade: '260', valor_unitario: '8,765' },
      { descricao: TUBO, unidade: 'PC', quantidade: '10', valor_unitario: '120,00' },
    ],
  });
  assert.strictEqual(r.status, 201);
  ids.orc = r.body.id;
  const d = await detalhe(ids.o1);
  const o = d.orcamentos[0];
  assert.strictEqual(o.numero, '000099', 'RN-291.01: número em texto, com os zeros');
  assert.strictEqual(o.fornecedor_nome, 'Aços Intersteel', 'achado 15: o CNPJ achou o fornecedor do Compras');
  assert.deepStrictEqual(o.itens.map((i) => i.valor_total), ['2278.90', '1200.00'], '260 × 8,765 = 2278,90 exato');
  assert.strictEqual(o.valor_total, '3478.90');
  ids.itA = o.itens[0].id; ids.itB = o.itens[1].id;
});

test('[RN-291.03/.04] lote de XMLs: 202 na fila; repetido avisa; formato desconhecido vira erro', async () => {
  const r = await subir(ids.o1, [['nf1.xml', NF.nf1.xml], ['nf2.XML', NF.nf2.xml], ['nf3.xml', NF.nf3.xml], ['nf4.xml', NF.nf4.xml],
    ['nf5.xml', NF.nf5.xml], ['nf6.pdf', NF.nf6.xml], ['lixo.txt', 'qualquer coisa']]);
  assert.strictEqual(r.status, 202);
  assert.ok(r.body.documentos.every((x) => x.status === 'na_fila'));
  const docs = (await request(app).get(`${P}/ordens/${ids.o1}/documentos`)).body;
  const porNome = Object.fromEntries(docs.map((x) => [x.nome, x]));
  assert.strictEqual(porNome['nf6.pdf'].tipo, 'xml', 'RN-291.04: XML renomeado para .pdf é lido como XML');
  assert.deepStrictEqual([porNome['lixo.txt'].status, porNome['lixo.txt'].mensagem], ['erro', 'Formato não reconhecido (use XML de NF-e, PDF ou imagem).']);
  assert.strictEqual(porNome['nf1.xml'].status, 'extraido');
  assert.strictEqual(porNome['nf6.pdf'].status, 'precisa_revisao', 'CFOP 5910 → tipo a definir → revisão');
  const deNovo = await subir(ids.o1, [['nf1-copia.xml', NF.nf1.xml]]);
  assert.deepStrictEqual([deNovo.body.documentos[0].mensagem, deNovo.body.documentos[0].repetido], ['Este arquivo já está nesta ordem.', true]);
  const n = await get1('SELECT COUNT(*) AS c FROM ind_nota_fiscal WHERE ordem_id = ?', [ids.o1]);
  assert.strictEqual(n.c, 6);
});

test('[RN-291.01/.05/.07/.09] notas: número em texto, tipo pelo CFOP, código repetido = 2 itens, por conta e ordem guardado', async () => {
  const d = await detalhe(ids.o1);
  const por = Object.fromEntries(d.notas.map((n) => [n.numero, n]));
  assert.deepStrictEqual(Object.keys(por).sort(), ['6668', '6670', '6690', '6700', '6710', '812']);
  assert.strictEqual(por['6668'].itens.length, 3);
  assert.deepStrictEqual(por['6668'].itens.map((i) => [i.sequencia, i.codigo]), [[1, '4710'], [2, '4710'], [3, '5000']]);
  assert.strictEqual(por['6668'].itens[0].valor_unitario, '8.7650000000', 'achado 8: unitário com as casas do XML');
  assert.deepStrictEqual(['6668', '6670', '812', '6690', '6700', '6710'].map((k) => por[k].tipo), ['venda', 'venda', 'devolucao', 'venda', 'remessa', 'indefinido']);
  assert.strictEqual(por['812'].fornecedor_cnpj, FORN, 'achado 1: devolução emitida pelo cliente → fornecedor é o destinatário');
  assert.strictEqual(por['812'].valor_total, '50.00', 'achado 1: gravado como no documento; o sinal sai do tipo');
  assert.match(por['6670'].info_complementar, /por conta e ordem/);
  assert.strictEqual(por['6670'].entrega_nome, 'GMP INDUSTRIAIS');
  assert.ok(por['6670'].divergencias.some((x) => x.campo === 'destinatario' && x.nivel === 'aviso'), 'destinatário ≠ cliente: só aviso');
  assert.strictEqual(por['6670'].status, 'extraido', 'aviso não manda para a revisão');
  assert.strictEqual(por['6670'].valor_desconto, '100.00');
});

test('[RN-291.16] vínculo automático por item; remessa fora; sem orçamento marcado', async () => {
  const d = await detalhe(ids.o1);
  const por = Object.fromEntries(d.notas.map((n) => [n.numero, n]));
  assert.deepStrictEqual(por['6668'].itens.map((i) => [i.vinculo_status, i.orcamento_item_id]),
    [['automatico', ids.itA], ['automatico', ids.itA], ['sem_orcamento', null]]);
  assert.deepStrictEqual([por['6670'].itens[0].vinculo_status, por['6670'].itens[0].orcamento_item_id], ['automatico', ids.itB]);
  assert.deepStrictEqual([por['6700'].itens[0].vinculo_status, por['6700'].itens[0].orcamento_item_id], ['sem_orcamento', null]);
});

test('[RN-291.10 a .14] apuração ao vivo: devolução e refaturamento se anulam; saldo por item negativo; pendências', async () => {
  let r = await request(app).post(`${P}/ordens/${ids.o1}/pagamentos`).send({ tipo: 'parcela', valor: '5000', data: '' });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Informe a data do pagamento.']);
  r = await request(app).post(`${P}/ordens/${ids.o1}/pagamentos`).send({ tipo: 'bonus', valor: '5000', data: '2026-11-20' });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Tipo de pagamento inválido.']);
  r = await request(app).post(`${P}/ordens/${ids.o1}/pagamentos`).send({ tipo: 'parcela', valor: '5.000,00', data: '2026-11-20' });
  assert.strictEqual(r.status, 201);
  const a = (await detalhe(ids.o1)).apuracao;
  // bruto = 4607,80 + 1160,00 + 50,00 (refaturamento) ; devolução −50 ; remessa (300) e indefinida (10) fora
  assert.deepStrictEqual([a.material_bruto, a.devolucoes, a.material_liquido], ['5817.80', '-50.00', '5767.80']);
  assert.deepStrictEqual([a.total_pago, a.saldo_a_pagar], ['15000.00', '29232.20']);
  assert.deepStrictEqual([a.total_orcado, a.diferenca], ['3478.90', '2288.90']);
  const d = await detalhe(ids.o1);
  const itA = d.orcamentos[0].itens.find((i) => i.id === ids.itA);
  const itB = d.orcamentos[0].itens.find((i) => i.id === ids.itB);
  assert.deepStrictEqual([itA.faturado, itA.saldo], ['520.0000', '-260.0000'], 'mesmo item em duas linhas: acumula e fica negativo');
  assert.deepStrictEqual([itB.faturado, itB.saldo], ['10.0000', '0.0000']);
  assert.ok(a.fora_do_orcado.some((f) => f.motivo === 'acima_do_orcado' && f.excedente === '260.0000'));
  const semOrc = a.fora_do_orcado.filter((f) => f.motivo === 'sem_orcamento');
  assert.strictEqual(semOrc.length, 3, 'parafuso na venda, na devolução e no refaturamento');
  // a devolução sai negativa e marcada — não é uma segunda compra (achado da conferência na tela)
  assert.deepStrictEqual(semOrc.map((f) => [f.devolucao, f.quantidade, f.valor_total]).sort(),
    [[false, '100.0000', '50.00'], [false, '100.0000', '50.00'], [true, '-100.0000', '-50.00']].sort());
  assert.ok(a.avisos.some((x) => /fora da conta até alguém escolher o tipo/.test(x)));
});

test('[RN-291.11] material corre por fora: saldo = pedido − pago; a troca guarda quem e quando', async () => {
  await request(app).put(`${P}/ordens/${ids.o1}`).send({ material_deduz_do_pedido: false }).expect(200);
  let d = await detalhe(ids.o1);
  assert.strictEqual(d.apuracao.saldo_a_pagar, '35000.00');
  assert.strictEqual(d.ordem.deduz_por, 'Ana');
  await request(app).put(`${P}/ordens/${ids.o1}`).send({ material_deduz_do_pedido: true }).expect(200);
  const r = await request(app).put(`${P}/ordens/${ids.o1}`).send({ status: 'xyz' });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Status inválido.']);
  d = await detalhe(ids.o1);
  assert.strictEqual(d.apuracao.saldo_a_pagar, '29232.20');
});

test('[achado 9] escolher o tipo da nota indefinida a põe na conta', async () => {
  const d = await detalhe(ids.o1);
  const n = d.notas.find((x) => x.numero === '6710');
  const r = await request(app).put(`${P}/notas/${n.id}`).send({ tipo: 'venda' });
  assert.strictEqual(r.status, 200);
  const a = (await detalhe(ids.o1)).apuracao;
  assert.strictEqual(a.material_bruto, '5827.80');
  await request(app).put(`${P}/notas/${n.id}`).send({ tipo: 'remessa' }).expect(200);
  assert.strictEqual((await detalhe(ids.o1)).apuracao.material_bruto, '5817.80');
});

test('[RN-291.17, achado 4] confirmar grava de-para; desvincular é decisão e o /vincular não desfaz', async () => {
  const d = await detalhe(ids.o1);
  const paraf = d.notas.find((x) => x.numero === '6668').itens[2];
  let r = await request(app).put(`${P}/itens/${paraf.id}/vinculo`).send({ orcamento_item_id: ids.itB });
  assert.deepStrictEqual([r.status, r.body.status], [200, 'confirmado']);
  const dp = await get1('SELECT * FROM ind_depara WHERE codigo_produto = ?', ['5000']);
  assert.strictEqual(dp.fornecedor_chave, `cnpj:${FORN}`);
  assert.strictEqual(dp.orcamento_descricao_norm, 'TUBO QUADRADO 50 X 50 X 3');
  // a próxima nota do mesmo fornecedor com o código 5000 liga sozinha (refaturamento já está na ordem: refaz o vínculo)
  const v = await request(app).post(`${P}/ordens/${ids.o1}/vincular`);
  assert.strictEqual(v.status, 200);
  const d2 = await detalhe(ids.o1);
  const refat = d2.notas.find((x) => x.numero === '6690').itens[0];
  // achado 5: o de-para acha o destino, mas a unidade difere (UN na nota, PC no orçamento) → nunca automático: sugerido, sem mexer no saldo
  assert.deepStrictEqual([refat.vinculo_status, refat.orcamento_item_id, refat.vinculo_candidatos[0].orcamento_item_id, refat.vinculo_candidatos[0].origem],
    ['sugerido', null, ids.itB, 'depara'], 'de-para aplicado');
  // desvincular
  r = await request(app).put(`${P}/itens/${paraf.id}/vinculo`).send({ orcamento_item_id: null });
  assert.deepStrictEqual([r.body.status, r.body.orcamento_item_id], ['confirmado', null]);
  await request(app).post(`${P}/ordens/${ids.o1}/vincular`).expect(200);
  const d3 = await detalhe(ids.o1);
  const p3 = d3.notas.find((x) => x.numero === '6668').itens[2];
  assert.deepStrictEqual([p3.vinculo_status, p3.orcamento_item_id], ['confirmado', null]);
  r = await request(app).put(`${P}/itens/${paraf.id}/vinculo`).send({ orcamento_item_id: 99999 });
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Este item de orçamento não é desta ordem.']);
  const c = await request(app).get(`${P}/itens/${paraf.id}/candidatos`);
  assert.ok(c.body.length >= 2 && c.body[0].score >= c.body[1].score, 'candidatos ordenados pela pontuação');
  // volta o de-para do refaturamento ao normal para não mexer nas contas seguintes
  const ref = d3.notas.find((x) => x.numero === '6690').itens[0];
  await request(app).put(`${P}/itens/${ref.id}/vinculo`).send({ orcamento_item_id: null }).expect(200);
});

test('[RN-291.15, achado 13] relatório: versão 1 congelada; XLSX com 4 abas e número em texto; link assinado', async () => {
  const r = await request(app).post(`${P}/ordens/${ids.o1}/relatorio`);
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.body.versao, 1);
  assert.strictEqual(r.body.pdf_url, null, 'sem Chromium injetado o PDF não sai (e o XLSX sai igual)');
  const x = await request(app).get(r.body.xlsx_url).buffer(true).parse((res, cb) => { const b = []; res.on('data', (c) => b.push(c)); res.on('end', () => cb(null, Buffer.concat(b))); });
  assert.strictEqual(x.status, 200);
  const wb = XLSX.read(x.body, { type: 'buffer' });
  assert.deepStrictEqual(wb.SheetNames, ['Resumo', 'Notas Fiscais', 'Materiais', 'Orçamentos']);
  const notas = wb.Sheets['Notas Fiscais'];
  const linhas = XLSX.utils.sheet_to_json(notas, { header: 1, raw: true });
  const l812 = linhas.find((l) => l[0] === '812');
  assert.ok(l812, 'número da nota em texto');
  const ref = Object.keys(notas).find((k) => notas[k].v === 'Abrir');
  assert.ok(ref && notas[ref].l && /\/arquivo\/\d+\?t=[0-9a-f]{40}$/.test(notas[ref].l.Target), 'link com token');
  const resumo = XLSX.utils.sheet_to_json(wb.Sheets.Resumo, { header: 1, raw: true });
  const saldo = resumo.find((l) => l[0] === 'Saldo a pagar');
  assert.strictEqual(saldo[1], 29232.2);
  assert.ok(resumo.some((l) => l[0] === 'Quantidade acima do orçado'), 'seção Fora do orçado');
  assert.ok(resumo.some((l) => /versão 1 · gerada em .* por Ana/.test(String(l[0]))), 'rodapé');
  const orcs = XLSX.utils.sheet_to_json(wb.Sheets['Orçamentos'], { header: 1, raw: true });
  assert.ok(orcs.some((l) => l[0] === '000099'), 'número do orçamento com os zeros');
  // link sem login: token certo abre, errado é 404
  const url = new URL(notas[ref].l.Target);
  quem = { id: 3, semComercial: true };
  const ok = await request(app).get(`${url.pathname}${url.search}`);
  assert.strictEqual(ok.status, 200);
  const ruim = await request(app).get(`${url.pathname}?t=${'0'.repeat(40)}`);
  assert.strictEqual(ruim.status, 404);
  quem = { id: 1, role: 'admin' };
  // nota nova depois do relatório: a versão 1 não muda
  await subir(ids.o1, [['nf7.xml', NF.nf7.xml]]);
  const snap = JSON.parse((await get1('SELECT snapshot FROM ind_apuracao WHERE ordem_id = ? AND versao = 1', [ids.o1])).snapshot);
  assert.strictEqual(snap.apuracao.material_bruto, '5817.80');
  assert.strictEqual((await detalhe(ids.o1)).apuracao.material_bruto, '6816.80');
  const r2 = await request(app).post(`${P}/ordens/${ids.o1}/relatorio`);
  assert.strictEqual(r2.body.versao, 2);
  assert.deepStrictEqual((await detalhe(ids.o1)).versoes.map((v) => [v.versao, v.gerado_por]), [[2, 'Ana'], [1, 'Ana']]);
});

test('[achado 10] a mesma nota em outra ordem é recusada com o código da primeira', async () => {
  const o = await request(app).post(`${P}/ordens`).send({ cliente_id: 1, descricao: 'Outra' });
  ids.o2 = o.body.id;
  await subir(ids.o2, [['nf1.xml', NF.nf1.xml]]);
  const docs = (await request(app).get(`${P}/ordens/${ids.o2}/documentos`)).body;
  assert.deepStrictEqual([docs[0].status, docs[0].mensagem], ['erro', `Esta nota já está na ordem ${ids.cod1}.`]);
});

test('[RN-291.08, achados 2 e 3] DANFE em PDF com texto: nota a revisar sem itens; o XML da mesma chave a substitui', async () => {
  const k = xmlNfe({ nNF: 9100, itens: [{ cProd: '4710', xProd: CHAPA, CFOP: '5101', uCom: 'KG', qCom: '10.0000', vUnCom: '10.00', vProd: '100.00' }], vNF: '100.00' });
  const grupos = k.chave.match(/.{4}/g).join(' ');
  const pdf = await pdfComTexto(['DANFE - DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRONICA', `CHAVE DE ACESSO ${grupos}`, 'VALOR TOTAL DA NOTA 100,00']);
  await subir(ids.o2, [['danfe-9100.pdf', pdf]]);
  let d = await detalhe(ids.o2);
  assert.strictEqual(d.notas.length, 1);
  let n = d.notas[0];
  assert.deepStrictEqual([n.origem, n.status, n.numero, n.serie, n.fornecedor_cnpj, n.valor_total, n.itens.length],
    ['pdf', 'precisa_revisao', '9100', '1', FORN, '100.00', 0]);
  assert.strictEqual(n.confianca.chave_acesso, 1);
  assert.strictEqual(n.confianca.itens, 0, 'RN-291.21: campo sem leitura confiável fica abaixo de 0,9');
  await subir(ids.o2, [['9100.xml', k.xml]]);
  d = await detalhe(ids.o2);
  assert.strictEqual(d.notas.length, 1, 'a chave é única: o XML substituiu, não duplicou');
  n = d.notas[0];
  assert.deepStrictEqual([n.origem, n.status, n.itens.length], ['xml', 'extraido', 1]);
  // o PDF de novo, agora com o XML na ordem: fica como cópia
  const pdf2 = await pdfComTexto(['DANFE', `CHAVE DE ACESSO ${grupos}`, 'segunda via']);
  await subir(ids.o2, [['danfe-copia.pdf', pdf2]]);
  const docs = (await request(app).get(`${P}/ordens/${ids.o2}/documentos`)).body;
  const copia = docs.find((x) => x.nome === 'danfe-copia.pdf');
  assert.deepStrictEqual([copia.status, copia.mensagem], ['extraido', 'Nota já lida pelo XML; o PDF fica como cópia.']);
});

test('[RN-291.08] escaneado sem leitura automática: revisão com o motivo, nunca nota em branco; lançar à mão', async () => {
  await subir(ids.o2, [['foto-nota.png', PNG]]);
  const docs = (await request(app).get(`${P}/ordens/${ids.o2}/documentos`)).body;
  const foto = docs.find((x) => x.nome === 'foto-nota.png');
  assert.deepStrictEqual([foto.status, foto.nota_id], ['precisa_revisao', null]);
  assert.match(foto.mensagem, /sem leitura automática configurada/);
  let r = await request(app).post(`${P}/ordens/${ids.o2}/notas`).send({ documento_id: foto.id, numero: '000555', serie: '1', emitente_cnpj: FORN,
    tipo: 'venda', valor_produtos: '200,00', valor_total: '200,00', itens: [{ descricao: TUBO, unidade: 'PC', quantidade: '2', valor_unitario: '100', valor_total: '200' }] });
  assert.strictEqual(r.status, 201);
  // dedupe sem chave: CNPJ + número + série (com ou sem zeros)
  r = await request(app).post(`${P}/ordens/${ids.o2}/notas`).send({ numero: '555', serie: '001', emitente_cnpj: FORN, valor_total: '200' });
  assert.strictEqual(r.status, 409);
  const n = (await detalhe(ids.o2)).notas.find((x) => x.numero === '000555');
  assert.deepStrictEqual([n.origem, n.tipo, n.editado_por], ['manual', 'venda', 1]);
});

test('[achados 6 e 7] revisar grava quem/quando; reprocessar nota revisada é recusado', async () => {
  const d = await detalhe(ids.o1);
  const n = d.notas.find((x) => x.numero === '6710');
  const r = await request(app).put(`${P}/notas/${n.id}`).send({ revisado: true });
  assert.strictEqual(r.body.validacao.status, 'revisado');
  const banco = await get1('SELECT revisado_por, revisado_em, divergencias_aceitas FROM ind_nota_fiscal WHERE id = ?', [n.id]);
  assert.strictEqual(banco.revisado_por, 1);
  assert.ok(banco.revisado_em);
  const rp = await request(app).post(`${P}/ordens/${ids.o1}/documentos/${n.documento_id}/reprocessar`);
  assert.deepStrictEqual([rp.status, rp.body.error], [400, 'Esta nota já foi revisada; reprocessar desfaria as correções.']);
  // mudar um valor depois de revisada: a validação volta a valer
  await request(app).put(`${P}/notas/${n.id}`).send({ valor_total: '999' }).expect(200);
  const s = await get1('SELECT status FROM ind_nota_fiscal WHERE id = ?', [n.id]);
  assert.strictEqual(s.status, 'precisa_revisao');
});

test('[T9, RN-291.19] leitura por IA (leitor injetado): proposta vira orçamento a revisar; nota escaneada a revisar', async () => {
  const o = await request(appIA).post(`${P}/ordens`).send({ cliente_id: 1, descricao: 'Com IA' });
  const pedidos = [];
  global.respostaIA = (buf, mime) => {
    pedidos.push(mime);
    return mime === 'image/png'
      ? { finalidade: 'proposta', campos_duvidosos: ['proposta.itens[1].quantidade'], nota: { itens: [] },
        proposta: { numero: '0042', fornecedor_cnpj: FORN, fornecedor_nome: 'Intersteel', data_emissao: '2026-11-02', validade: '', condicao_pagamento: '30 dias',
          valor_ipi: '', valor_total: '300.00', itens: [
            { codigo: '', descricao: CHAPA, unidade: 'KG', quantidade: '10', valor_unitario: '20', desconto: '', valor_total: '200.00' },
            { codigo: '', descricao: TUBO, unidade: 'PC', quantidade: '1', valor_unitario: '100', desconto: '', valor_total: '100.00' }] } }
      : { finalidade: 'nota', campos_duvidosos: ['nota.valor_total'], proposta: { itens: [] },
        nota: { chave: '', numero: '000777', serie: '1', data_emissao: '2026-11-05', emitente_cnpj: FORN, emitente_nome: 'ACOS', destinatario_cnpj: CLIENTE,
          destinatario_nome: 'CLIENTE', natureza: 'VENDA', valor_produtos: '200.00', valor_desconto: '', valor_ipi: '', valor_frete: '', valor_outros: '',
          valor_total: '200.00', info_complementar: '', itens: [{ codigo: 'X', descricao: CHAPA, ncm: '', cfop: '5101', unidade: 'KG', quantidade: '10', valor_unitario: '20', valor_total: '200.00', valor_ipi: '' }] } };
  };
  const escaneado = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 0x20), Buffer.from('\n%%EOF')]);
  await subir(o.body.id, [['proposta.png', PNG], ['nota-escaneada.pdf', escaneado]], appIA);
  assert.deepStrictEqual(pedidos.sort(), ['application/pdf', 'image/png']);
  const d = (await request(appIA).get(`${P}/ordens/${o.body.id}`)).body;
  assert.strictEqual(d.orcamentos.length, 1);
  assert.deepStrictEqual([d.orcamentos[0].numero, d.orcamentos[0].status, d.orcamentos[0].itens.length, d.orcamentos[0].valor_total], ['0042', 'precisa_revisao', 2, '300.00']);
  assert.strictEqual(d.notas.length, 1);
  assert.deepStrictEqual([d.notas[0].origem, d.notas[0].status, d.notas[0].confianca.valor_total], ['ia', 'precisa_revisao', 0.3]);
  assert.strictEqual(d.notas[0].itens[0].vinculo_status, 'automatico', 'a nota lida pela IA já liga no orçamento lido pela IA');
});

test('[unidade, controle positivo] validarNota reprova o que não fecha e aprova o que fecha', () => {
  const base = { valor_produtos_centavos: 120000, valor_desconto_centavos: 10000, valor_st_centavos: 0, valor_frete_centavos: 0, valor_outros_centavos: 0,
    valor_ipi_centavos: 6000, valor_total_centavos: 116000, chave_acesso: null, tipo: 'venda' };
  const itens = [{ sequencia: 1, quantidade_texto: '10', valor_unitario: '120.00', valor_total_centavos: 120000 }];
  assert.deepStrictEqual(validarNota(base, itens, { origem: 'manual' }).filter((x) => x.nivel === 'erro'), []);
  assert.ok(validarNota({ ...base, valor_total_centavos: 120000 }, itens, { origem: 'manual' }).some((x) => x.campo === 'valor_total'));
  assert.ok(validarNota(base, [{ ...itens[0], valor_unitario: '12.00' }], { origem: 'manual' }).some((x) => x.campo === 'itens[1].valor_total'));
  assert.ok(validarNota({ ...base, chave_acesso: '1'.repeat(44) }, itens, {}).some((x) => x.campo === 'chave_acesso'));
  assert.ok(vinculo.pontuar({ descricao: CHAPA }, { descricao: CHAPA }) === 1);
  assert.ok(vinculo.pontuar({ descricao: CHAPA }, { descricao: TUBO }) < 0.45);
});

test('[contrato] excluir documento leva a nota que só ele gravou; excluir ordem limpa tudo', async () => {
  const docs = (await request(app).get(`${P}/ordens/${ids.o2}/documentos`)).body;
  const xml = docs.find((x) => x.nome === '9100.xml');
  await request(app).delete(`${P}/ordens/${ids.o2}/documentos/${xml.id}`).expect(200);
  assert.ok(!(await detalhe(ids.o2)).notas.some((n) => n.numero === '9100'));
  await request(app).delete(`${P}/ordens/${ids.o2}`).expect(200);
  assert.strictEqual((await request(app).get(`${P}/ordens/${ids.o2}`)).status, 404);
  const sobra = await get1('SELECT COUNT(*) AS c FROM ind_nota_fiscal WHERE ordem_id = ?', [ids.o2]);
  assert.strictEqual(sobra.c, 0);
});

test('[contrato] lista de ordens com material líquido, saldo e filtro por status', async () => {
  const r = await request(app).get(`${P}/ordens?status=em_andamento`);
  assert.strictEqual(r.status, 200);
  const o1 = r.body.find((o) => o.id === ids.o1);
  assert.ok(o1);
  assert.deepStrictEqual([o1.cliente_nome, o1.material_liquido], ['Cliente Teste', '6766.80']);
  assert.ok(o1.ultima_movimentacao);
});

test('[RN-291.18] o PDF falhou (sem Chromium): a versão sai com a planilha e um aviso; com o PDF, a versão marca tem_pdf', async () => {
  const comPdf = (fn) => { const a = express(); a.use(express.json()); registrar(a, db, auth, portao, { dataDir, segredo: 'segredo-teste', leitorIA: null, gerarPdfDeHtml: fn }); return a; };
  const semChrome = comPdf(async () => { throw new Error('Could not find Chrome'); });
  const comChrome = comPdf(async () => Buffer.from('%PDF-1.4 teste'));
  const o = (await request(app).post(`${P}/ordens`).send({ cliente_id: 1, descricao: 'pdf' })).body;
  let r = await request(semChrome).post(`${P}/ordens/${o.id}/relatorio`);
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  assert.strictEqual(r.body.pdf_url, null);
  assert.match(r.body.aviso, /planilha foi gerada, mas o PDF não/);
  assert.strictEqual((await request(app).get(r.body.xlsx_url)).status, 200);
  assert.strictEqual((await request(app).get(`${P}/ordens/${o.id}/relatorio/1.pdf`)).status, 404);
  r = await request(comChrome).post(`${P}/ordens/${o.id}/relatorio`);
  assert.deepStrictEqual([r.status, r.body.versao, r.body.aviso, !!r.body.pdf_url], [201, 2, null, true]);
  const d = await detalhe(o.id);
  assert.deepStrictEqual(d.versoes.map((v) => [v.versao, v.tem_pdf]), [[2, true], [1, false]]);
});

(async () => {
  await run(`CREATE TABLE clientes (id INTEGER PRIMARY KEY AUTOINCREMENT, razao_social TEXT NOT NULL, nome_fantasia TEXT, cnpj TEXT, status TEXT DEFAULT 'ativo')`);
  await run(`CREATE TABLE fornecedores (id INTEGER PRIMARY KEY AUTOINCREMENT, razao_social TEXT NOT NULL, nome_fantasia TEXT, cnpj TEXT, status TEXT DEFAULT 'ativo')`);
  await run('CREATE TABLE usuarios (id INTEGER PRIMARY KEY, nome TEXT)');
  await run("INSERT INTO clientes (id, razao_social, nome_fantasia, cnpj) VALUES (1, 'CLIENTE TESTE SA', 'Cliente Teste', '11.222.333/0001-81')");
  await run("INSERT INTO fornecedores (id, razao_social, nome_fantasia, cnpj) VALUES (1, 'ACOS INTERSTEEL LTDA', 'Aços Intersteel', '22.333.444/0001-90')");
  await run("INSERT INTO usuarios (id, nome) VALUES (1, 'Ana')");
  app = express(); app.use(express.json());
  registrar(app, db, auth, portao, { dataDir, segredo: 'segredo-teste', leitorIA: null });
  appIA = express(); appIA.use(express.json());
  registrar(appIA, db, auth, portao, { dataDir, segredo: 'segredo-teste', leitorIA: async (buf, mime) => global.respostaIA(buf, mime) });
  await new Promise((r) => setTimeout(r, 50));

  for (const [nome, fn] of testes) {
    try { await fn(); passed += 1; console.log(`  ✓ ${nome}`); } catch (e) { failed += 1; console.log(`  ✗ ${nome}\n    ${e.stack.split('\n').slice(0, 4).join('\n    ')}`); }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) { /* */ }
  process.exit(failed ? 1 : 0);
})();
