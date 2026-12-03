/**
 * Leitura determinística do XML de NF-e (Etapa 291, RN-291.08) — sem biblioteca nova: um leitor de XML mínimo (tags, atributos, texto,
 * CDATA, entidades) e a extração dos campos que o controle usa. O XML é a fonte exata: confiança 100%.
 *
 * Campos: ide (nNF, serie, dhEmi/dEmi, natOp), emit/dest (CNPJ/CPF, xNome, IE), det/prod (cProd, xProd, NCM, CFOP, uCom, qCom, vUnCom,
 * vProd, xPed), det/imposto/IPI (vIPI), total/ICMSTot (vProd, vDesc, vIPI, vFrete, vOutro, vNF), compra/xPed, infAdic/infCpl e a chave
 * (protNFe/infProt/chNFe ou o Id do infNFe). Valores como TEXTO (RN-291.01/.02): a conversão para centavos é de quem grava.
 */

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function decodificar(t) {
  return String(t).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const cod = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(cod) ? String.fromCodePoint(cod) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** XML → árvore { nome, attrs, filhos, texto }. Prefixo de namespace sai do nome ("ns1:NFe" → "NFe"). Lança em XML mal formado. */
function lerXml(xml) {
  const s = String(xml).replace(/^﻿/, '');
  const raiz = { nome: '#raiz', attrs: {}, filhos: [], texto: '' };
  const pilha = [raiz];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(s))) {
    const topo = pilha[pilha.length - 1];
    if (m[1] !== undefined) { topo.texto += m[1]; continue; }
    if (m[2]) {
      const nome = m[2].replace(/^.*:/, '');
      if (topo.nome !== nome) throw new Error(`XML mal formado: </${nome}> sem abertura`);
      pilha.pop();
      continue;
    }
    if (m[3]) {
      const attrs = {};
      String(m[4] || '').replace(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (x, k, v1, v2) => { attrs[k.replace(/^.*:/, '')] = decodificar(v1 ?? v2 ?? ''); return x; });
      const no = { nome: m[3].replace(/^.*:/, ''), attrs, filhos: [], texto: '' };
      topo.filhos.push(no);
      if (!m[5]) pilha.push(no);
      continue;
    }
    if (m[6] !== undefined) topo.texto += decodificar(m[6]);
  }
  if (pilha.length !== 1) throw new Error('XML mal formado: tag sem fechamento');
  return raiz;
}

const filho = (no, nome) => (no ? no.filhos.find((f) => f.nome === nome) || null : null);
const filhos = (no, nome) => (no ? no.filhos.filter((f) => f.nome === nome) : []);
/** caminho "a/b/c" a partir do nó; texto aparado ou null. */
function txt(no, caminho) {
  let atual = no;
  for (const p of caminho.split('/')) { atual = filho(atual, p); if (!atual) return null; }
  const t = String(atual.texto || '').trim();
  return t === '' ? null : t;
}
/** Acha o primeiro nó com o nome em qualquer profundidade. */
function achar(no, nome) {
  if (!no) return null;
  if (no.nome === nome) return no;
  for (const f of no.filhos) { const r = achar(f, nome); if (r) return r; }
  return null;
}

/** É XML de NF-e? (pelo conteúdo, RN-291.04) */
function ehXmlNfe(texto) {
  const ini = String(texto).slice(0, 4000);
  return /<(\w+:)?(nfeProc|NFe|infNFe)[\s>]/.test(ini);
}

/**
 * Extrai a NF-e. Devolve { chave, numero, serie, data_emissao, natureza, emitente{cnpj,nome,ie}, destinatario{cnpj,nome},
 * totais{produtos,desconto,ipi,frete,outros,total}, pedido_fornecedor, info_complementar, itens[{sequencia,codigo,descricao,ncm,cfop,
 * unidade,quantidade,valor_unitario,valor_total,ipi,pedido}] } — valores em texto decimal.
 */
function extrairNfe(xml) {
  const raiz = lerXml(xml);
  const inf = achar(raiz, 'infNFe');
  if (!inf) throw new Error('XML sem infNFe: não é uma NF-e.');
  const ide = filho(inf, 'ide');
  const emit = filho(inf, 'emit');
  const dest = filho(inf, 'dest');
  const tot = achar(filho(inf, 'total'), 'ICMSTot');
  const chaveProt = txt(achar(raiz, 'infProt'), 'chNFe');
  const chaveId = String(inf.attrs.Id || '').replace(/^NFe/, '');
  const chave = (chaveProt || chaveId || '').replace(/\D/g, '') || null;
  const data = txt(ide, 'dhEmi') || txt(ide, 'dEmi');
  const itens = filhos(inf, 'det').map((det, i) => {
    const prod = filho(det, 'prod');
    const ipi = achar(filho(det, 'imposto'), 'IPI');
    return {
      sequencia: Number(det.attrs.nItem) || i + 1,
      codigo: txt(prod, 'cProd'),
      descricao: txt(prod, 'xProd'),
      ncm: txt(prod, 'NCM'),
      cfop: txt(prod, 'CFOP'),
      unidade: txt(prod, 'uCom'),
      quantidade: txt(prod, 'qCom') || '0',
      valor_unitario: txt(prod, 'vUnCom') || '0',
      valor_total: txt(prod, 'vProd') || '0',
      ipi: (ipi && (txt(achar(ipi, 'IPITrib'), 'vIPI'))) || '0',
      pedido: txt(prod, 'xPed'),
    };
  });
  const pedidos = [...new Set([txt(filho(inf, 'compra'), 'xPed'), ...itens.map((i) => i.pedido)].filter(Boolean))];
  return {
    chave,
    numero: txt(ide, 'nNF'),
    serie: txt(ide, 'serie'),
    data_emissao: data ? data.slice(0, 10) : null,
    natureza: txt(ide, 'natOp'),
    emitente: { cnpj: (txt(emit, 'CNPJ') || txt(emit, 'CPF') || '').replace(/\D/g, '') || null, nome: txt(emit, 'xNome'), ie: txt(emit, 'IE') },
    destinatario: { cnpj: (txt(dest, 'CNPJ') || txt(dest, 'CPF') || '').replace(/\D/g, '') || null, nome: txt(dest, 'xNome') },
    // Local de entrega (industrialização por conta e ordem: a nota é contra o cliente, o material chega na fábrica)
    entrega: (() => {
      const e = filho(inf, 'entrega');
      if (!e) return null;
      return {
        cnpj: (txt(e, 'CNPJ') || txt(e, 'CPF') || '').replace(/\D/g, '') || null,
        nome: txt(e, 'xNome') || [txt(e, 'xLgr'), txt(e, 'nro'), txt(e, 'xMun')].filter(Boolean).join(', ') || null,
      };
    })(),
    totais: {
      produtos: txt(tot, 'vProd') || '0',
      desconto: txt(tot, 'vDesc') || '0',
      ipi: txt(tot, 'vIPI') || '0',
      frete: txt(tot, 'vFrete') || '0',
      outros: txt(tot, 'vOutro') || '0',
      // Fase 2, achado 8: sem estes a conta vProd − vDesc + … = vNF não fecha em nota com ST, seguro ou importação.
      st: txt(tot, 'vST') || '0',
      fcp_st: txt(tot, 'vFCPST') || '0',
      seguro: txt(tot, 'vSeg') || '0',
      ii: txt(tot, 'vII') || '0',
      total: txt(tot, 'vNF') || '0',
    },
    pedido_fornecedor: pedidos.join(', ') || null,
    info_complementar: txt(filho(inf, 'infAdic'), 'infCpl'),
    itens,
  };
}

module.exports = { lerXml, extrairNfe, ehXmlNfe };
