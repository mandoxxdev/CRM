/**
 * Ordem de industrialização de EXEMPLO (Etapa 291 — o pedido manda "seed com uma ordem de exemplo").
 *
 * Não roda sozinho no boot de propósito: em produção uma ordem fictícia misturaria com as reais. Rode à mão, numa base de teste ou de
 * demonstração:
 *
 *   node scripts/seed-industrializacao-exemplo.js                     -> só mostra o que faria
 *   node scripts/seed-industrializacao-exemplo.js --aplicar           -> grava (usa o primeiro cliente ativo)
 *   node scripts/seed-industrializacao-exemplo.js --aplicar --cliente 12
 *
 * Grava pelo mesmo caminho da tela (serviço da ordem, orçamento e a fila de importação lendo XMLs de NF-e de verdade), com os casos de
 * borda do pedido: o mesmo código duas vezes numa nota e 520 kg contra 260 orçados, desconto no rodapé com IPI, item sem orçamento,
 * devolução parcial emitida pelo cliente e CFOP fora das listas (bonificação). Fornecedor e CNPJs fictícios ("FORNECEDOR EXEMPLO").
 */
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const { PERSISTENT_DATA_DIR } = require('../config/paths');
const { garantirTabelas } = require('../services/industrializacao/schema');
const servico = require('../services/industrializacao/servico');
const importacao = require('../services/industrializacao/importacao');

const FORN = '00000000000191'; // CNPJ de exemplo (DV válido), não é empresa real
const FORN_NOME = 'FORNECEDOR EXEMPLO LTDA';

function chave(cnpj, serie, nNF) {
  const base = `352612${cnpj}55${String(serie).padStart(3, '0')}${String(nNF).padStart(9, '0')}1${String(nNF).padStart(8, '0')}`;
  let soma = 0; let peso = 2;
  for (let i = base.length - 1; i >= 0; i -= 1) { soma += Number(base[i]) * peso; peso = peso === 9 ? 2 : peso + 1; }
  const r = soma % 11;
  return base + (r < 2 ? 0 : 11 - r);
}
function xmlNfe({ nNF, emit, emitNome, dest, destNome, itens, vDesc = '0.00', vIPI = '0.00', vNF, infCpl = '' }) {
  const k = chave(emit, '1', nNF);
  const vProd = itens.reduce((s, i) => s + Math.round(Number(i.vProd) * 100), 0) / 100;
  const det = itens.map((i, n) => `<det nItem="${n + 1}"><prod><cProd>${i.cProd}</cProd><xProd>${i.xProd}</xProd><NCM>72085100</NCM><CFOP>${i.CFOP}</CFOP>`
    + `<uCom>${i.uCom}</uCom><qCom>${i.qCom}</qCom><vUnCom>${i.vUnCom}</vUnCom><vProd>${i.vProd}</vProd></prod>`
    + `<imposto><IPI><IPITrib><vIPI>${i.vIPI || '0.00'}</vIPI></IPITrib></IPI></imposto></det>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe${k}" versao="4.00">`
    + `<ide><natOp>VENDA</natOp><serie>1</serie><nNF>${nNF}</nNF><dhEmi>2026-12-0${(nNF % 8) + 1}T10:00:00-03:00</dhEmi></ide>`
    + `<emit><CNPJ>${emit}</CNPJ><xNome>${emitNome}</xNome><IE>123</IE></emit><dest><CNPJ>${dest}</CNPJ><xNome>${destNome}</xNome></dest>`
    + `${det}<total><ICMSTot><vProd>${vProd.toFixed(2)}</vProd><vDesc>${vDesc}</vDesc><vIPI>${vIPI}</vIPI><vFrete>0.00</vFrete><vOutro>0.00</vOutro><vNF>${vNF}</vNF></ICMSTot></total>`
    + `<infAdic><infCpl>${infCpl}</infCpl></infAdic></infNFe></NFe><protNFe><infProt><chNFe>${k}</chNFe></infProt></protNFe></nfeProc>`;
}

const CHAPA = 'CHAPA ACO 1020 3/16 X 1200 X 3000';
const TUBO = 'TUBO QUADRADO 50 X 50 X 3';
const PARAF = 'PARAFUSO SEXTAVADO M10';

function arquivosDeExemplo(cliente) {
  const c = String(cliente.cnpj || '').replace(/\D/g, '') || '00000000000272';
  const nomeC = cliente.razao_social || 'CLIENTE';
  const venda = (o) => xmlNfe({ emit: FORN, emitNome: FORN_NOME, dest: c, destNome: nomeC, ...o });
  return [
    ['exemplo-nf1001.xml', venda({ nNF: 1001, vNF: '4607.80', itens: [
      { cProd: '4710', xProd: CHAPA, CFOP: '5101', uCom: 'KG', qCom: '260.0000', vUnCom: '8.7650000000', vProd: '2278.90' },
      { cProd: '4710', xProd: CHAPA, CFOP: '5101', uCom: 'KG', qCom: '260.0000', vUnCom: '8.7650000000', vProd: '2278.90' },
      { cProd: '5000', xProd: PARAF, CFOP: '5101', uCom: 'UN', qCom: '100.0000', vUnCom: '0.50', vProd: '50.00' },
    ] })],
    ['exemplo-nf1002.xml', venda({ nNF: 1002, vDesc: '100.00', vIPI: '60.00', vNF: '1160.00', infCpl: 'Material entregue por conta e ordem a GMP Industriais',
      itens: [{ cProd: 'T50', xProd: TUBO, CFOP: '6101', uCom: 'PC', qCom: '10.0000', vUnCom: '120.00', vProd: '1200.00', vIPI: '60.00' }] })],
    ['exemplo-nf88-devolucao.xml', xmlNfe({ nNF: 88, emit: c, emitNome: nomeC, dest: FORN, destNome: FORN_NOME, vNF: '50.00',
      itens: [{ cProd: '5000', xProd: PARAF, CFOP: '5202', uCom: 'UN', qCom: '100.0000', vUnCom: '0.50', vProd: '50.00' }] })],
    ['exemplo-nf1003-bonificacao.xml', venda({ nNF: 1003, vNF: '10.00',
      itens: [{ cProd: '8', xProd: 'AMOSTRA', CFOP: '5910', uCom: 'UN', qCom: '1.0000', vUnCom: '10.00', vProd: '10.00' }] })],
  ].map(([nome, xml]) => ({ nome, buffer: Buffer.from(xml, 'utf8') }));
}

(async () => {
  const args = process.argv.slice(2);
  const aplicar = args.includes('--aplicar');
  const iCli = args.indexOf('--cliente');
  const dbPath = path.join(PERSISTENT_DATA_DIR, 'database.sqlite');
  if (!fs.existsSync(dbPath)) { console.error(`Banco nao encontrado: ${dbPath} (confira CRM_DATA_DIR). Nada feito.`); process.exit(1); }
  const db = new sqlite3.Database(dbPath);
  db.configure('busyTimeout', 15000);
  const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (e, r) => (e ? rej(e) : res(r))));
  try {
    await garantirTabelas(db);
    const cliente = iCli >= 0
      ? await get('SELECT id, razao_social, cnpj FROM clientes WHERE id = ?', [args[iCli + 1]])
      : await get("SELECT id, razao_social, cnpj FROM clientes WHERE COALESCE(status, 'ativo') = 'ativo' ORDER BY id LIMIT 1");
    if (!cliente) { console.error('Nenhum cliente para a ordem de exemplo (cadastre um ou use --cliente <id>). Nada feito.'); process.exit(1); }
    console.log(`Banco: ${dbPath}\nCliente: ${cliente.razao_social} (id ${cliente.id})`);
    console.log('Ordem: "EXEMPLO - estrutura metalica", pedido R$ 50.000,00, entrada R$ 15.000,00, 1 orcamento, 4 notas (XML).');
    if (!aplicar) { console.log('\nNada gravado. Rode de novo com --aplicar para gravar.'); return; }

    const o = await servico.criarOrdem(db, { cliente_id: cliente.id, descricao: 'EXEMPLO - estrutura metalica', valor_pedido: '50000.00',
      material_deduz_do_pedido: true, entrada: { valor: '15000.00', data: '2026-12-01' } }, null);
    await importacao.gravarOrcamento(db, o.id, { numero: 'EXEMPLO-01', fornecedor_nome: FORN_NOME, fornecedor_cnpj: FORN, data_emissao: '2026-11-25',
      condicao_pagamento: '28 ddl', itens: [
        { codigo: '4710', descricao: CHAPA, unidade: 'KG', quantidade: '260', valor_unitario: '8.765' },
        { codigo: 'T50', descricao: TUBO, unidade: 'PC', quantidade: '10', valor_unitario: '120' },
      ] });
    const pasta = path.join(PERSISTENT_DATA_DIR, 'industrializacao');
    const docs = await importacao.registrarArquivos(db, { ordemId: o.id, arquivos: arquivosDeExemplo(cliente), userId: null, pasta });
    docs.filter((d) => !d.repetido).forEach((d) => importacao.enfileirar(db, d.id, { leitorIA: null, userId: null }));
    await importacao.aguardarFila();
    console.log(`\nGravada a ordem ${o.codigo} (id ${o.id}). Abra em Comercial > Industrializacao.`);
  } catch (e) {
    console.error('Falhou:', e.message);
    process.exitCode = 1;
  } finally {
    db.close();
  }
})();
