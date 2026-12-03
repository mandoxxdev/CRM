/**
 * Texto de um PDF sem dependência nova (Etapa 291 — o pedido proíbe biblioteca nova sem perguntar): abre cada `stream`, descomprime
 * com o zlib do Node (FlateDecode) e recolhe as strings dos operadores de texto (Tj, TJ, ', "). Fontes com mapa ToUnicode (comum em
 * DANFE de sistema) são traduzidas por um mapa único juntando todos os ToUnicode do arquivo — suficiente para achar a chave de
 * acesso, a palavra DANFE e os totais; não pretende reproduzir o layout.
 *
 * PDF escaneado (só imagem) devolve texto vazio: quem chama decide (leitura por IA, se configurada, ou preenchimento à mão).
 */
const zlib = require('zlib');

function inflar(buf) {
  for (const f of [zlib.inflateSync, zlib.inflateRawSync]) {
    try { return f(buf); } catch (e) { /* tenta o próximo */ }
  }
  try { return zlib.inflateSync(buf, { finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch (e) { return null; }
}

/** Os streams do PDF: [{ dicionario, dados(Buffer já descomprimido ou cru) }]. */
function streams(pdf) {
  const txt = pdf.toString('latin1');
  const lista = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(txt))) {
    const ini = m.index + m[0].length;
    const fim = txt.indexOf('endstream', ini);
    if (fim < 0) break;
    const dicIni = txt.lastIndexOf('<<', m.index);
    const dicionario = dicIni >= 0 ? txt.slice(dicIni, m.index) : '';
    let cru = pdf.subarray(ini, fim);
    // tira o fim de linha antes de "endstream"
    while (cru.length && (cru[cru.length - 1] === 0x0a || cru[cru.length - 1] === 0x0d)) cru = cru.subarray(0, cru.length - 1);
    const dados = /FlateDecode/.test(dicionario) ? inflar(cru) : (/\/Filter/.test(dicionario) ? null : cru);
    if (dados) lista.push({ dicionario, dados });
    re.lastIndex = fim + 9;
  }
  return lista;
}

const hexParaBuffer = (h) => Buffer.from(h.replace(/[^0-9a-fA-F]/g, '').padEnd(Math.ceil(h.replace(/[^0-9a-fA-F]/g, '').length / 2) * 2, '0'), 'hex');

/** Junta os ToUnicode (bfchar e bfrange) num mapa código-hex → texto. */
function mapaUnicode(lista) {
  const mapa = new Map();
  const utf16 = (hex) => {
    const b = hexParaBuffer(hex);
    let s = '';
    for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode((b[i] << 8) | b[i + 1]);
    return s;
  };
  lista.forEach(({ dados }) => {
    const t = dados.toString('latin1');
    if (!/begincmap/.test(t)) return;
    let m;
    const reChar = /beginbfchar([\s\S]*?)endbfchar/g;
    while ((m = reChar.exec(t))) {
      const pares = m[1].match(/<[0-9a-fA-F]+>/g) || [];
      for (let i = 0; i + 1 < pares.length; i += 2) mapa.set(pares[i].slice(1, -1).toUpperCase(), utf16(pares[i + 1].slice(1, -1)));
    }
    const reRange = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = reRange.exec(t))) {
      const linhas = m[1].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      linhas.forEach((l) => {
        const r = l.match(/^<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]+)>|\[(.*)\])/);
        if (!r) return;
        const largura = r[1].length;
        const a = parseInt(r[1], 16); const z = parseInt(r[2], 16);
        if (z - a > 5000) return;
        if (r[4]) {
          const base = parseInt(r[4], 16);
          for (let c = a; c <= z; c += 1) mapa.set(c.toString(16).toUpperCase().padStart(largura, '0'), String.fromCharCode(base + (c - a)));
        } else if (r[5]) {
          const alvos = r[5].match(/<[0-9a-fA-F]+>/g) || [];
          alvos.forEach((h, i) => mapa.set((a + i).toString(16).toUpperCase().padStart(largura, '0'), utf16(h.slice(1, -1))));
        }
      });
    }
  });
  return mapa;
}

/** String literal do PDF "(…)" com escapes. */
function literal(s) {
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (c !== '\\') { out += c; continue; }
    const n = s[i + 1];
    i += 1;
    if (n === 'n') out += '\n'; else if (n === 'r') out += '\r'; else if (n === 't') out += '\t';
    else if (n === 'b' || n === 'f') out += '';
    else if (/[0-7]/.test(n)) {
      let oct = n;
      while (oct.length < 3 && /[0-7]/.test(s[i + 1])) { i += 1; oct += s[i]; }
      out += String.fromCharCode(parseInt(oct, 8));
    } else if (n === '\r' || n === '\n') { /* quebra de linha escapada */ } else out += n;
  }
  return out;
}

function hexTexto(hex, mapa) {
  const h = hex.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (mapa.size) {
    // tenta 4 dígitos (CID) e depois 2
    let out = ''; let ok = 0;
    for (let i = 0; i + 3 < h.length + 0; i += 4) { const v = mapa.get(h.slice(i, i + 4)); if (v != null) { out += v; ok += 1; } }
    if (ok > 0 && ok >= h.length / 8) return out;
    out = ''; ok = 0;
    for (let i = 0; i + 1 < h.length; i += 2) { const v = mapa.get(h.slice(i, i + 2)); if (v != null) { out += v; ok += 1; } else out += String.fromCharCode(parseInt(h.slice(i, i + 2), 16)); }
    return out;
  }
  return hexParaBuffer(h).toString('latin1');
}

/** Texto de um stream de conteúdo (entre BT e ET). */
function textoDoConteudo(conteudo, mapa) {
  const t = conteudo.toString('latin1');
  if (!/\bBT\b/.test(t)) return '';
  const partes = [];
  // tokens: string literal com parênteses balanceados, string hex, array, operadores de posição
  // Td/TD com deslocamento vertical zero (texto posicionado letra a letra) e Tm na mesma altura NÃO quebram a linha — senão a chave
  // de acesso de um DANFE espaçado sairia um dígito por linha.
  const num = '-?(?:\\d+\\.?\\d*|\\.\\d+)';
  const re = new RegExp(`\\((?:\\\\.|[^\\\\()]|\\((?:\\\\.|[^\\\\()])*\\))*\\)|<[0-9a-fA-F\\s]*>|(${num})\\s+(${num})\\s+T[dD]\\b|((?:${num}\\s+){5})(${num})\\s+Tm\\b|\\bT\\*|\\bET\\b|'|"`, 'g');
  let m;
  let linha = '';
  let yTm = null;
  const quebra = () => { if (linha) { partes.push(linha); linha = ''; } };
  while ((m = re.exec(t))) {
    const tok = m[0];
    if (tok[0] === '(') linha += literal(tok.slice(1, -1));
    else if (tok[0] === '<') linha += hexTexto(tok.slice(1, -1), mapa);
    else if (m[2] !== undefined) { if (Number(m[2]) !== 0) quebra(); }
    else if (m[4] !== undefined) { const y = Number(m[4]); if (yTm === null || Math.abs(y - yTm) > 0.5) quebra(); yTm = y; }
    else quebra();
  }
  if (linha) partes.push(linha);
  return partes.join('\n');
}

/** Texto do PDF inteiro (Buffer → string). Vazio se não houver texto (escaneado). */
function textoDoPdf(pdf) {
  const buf = Buffer.isBuffer(pdf) ? pdf : Buffer.from(pdf);
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return '';
  const lista = streams(buf);
  const mapa = mapaUnicode(lista);
  return lista
    .filter(({ dicionario }) => !/\/(Image|XObject\s*\/Subtype\s*\/Image|FontFile)/.test(dicionario))
    .map(({ dados }) => textoDoConteudo(dados, mapa))
    .filter(Boolean)
    .join('\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

module.exports = { textoDoPdf };
