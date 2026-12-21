/**
 * Texto de um PDF sem dependência nova (Etapa 291 — o pedido proíbe biblioteca nova sem perguntar): abre cada `stream`, descomprime
 * com o zlib do Node (FlateDecode) e recolhe as strings dos operadores de texto (Tj, TJ, ', "). Fontes com mapa ToUnicode (comum em
 * DANFE de sistema) são traduzidas por um mapa único juntando todos os ToUnicode do arquivo — suficiente para achar a chave de
 * acesso, a palavra DANFE e os totais; não pretende reproduzir o layout.
 *
 * O arquivo vem de fora: o que sai da descompressão tem teto (por pedaço e na soma) e a leitura anda uma vez só pelo conteúdo. O que passa
 * do teto fica de fora do texto — a nota cai na revisão à mão, como a escaneada.
 *
 * PDF escaneado (só imagem) devolve texto vazio: quem chama decide (leitura por IA, se configurada, ou preenchimento à mão).
 */
const zlib = require('zlib');

const MAX_PEDACO = 8 * 1024 * 1024; // conteúdo de uma página de DANFE tem dezenas de KB
const MAX_SOMA = 40 * 1024 * 1024;
const MAX_TEXTO = 2 * 1000 * 1000; // caracteres de texto devolvidos
const MAX_MAPA = 200 * 1000; // letras no mapa ToUnicode
const MAX_DICIONARIO = 20 * 1000;
const NAO_E_TEXTO = /\/(Image|XObject\s*\/Subtype\s*\/Image|FontFile)/;

/** Descomprime até `limite` bytes: { dados } ou { estourou: true } ou {} (não é zlib). */
function inflar(buf, limite) {
  const tentativas = [
    () => zlib.inflateSync(buf, { maxOutputLength: limite }),
    () => zlib.inflateRawSync(buf, { maxOutputLength: limite }),
    () => zlib.inflateSync(buf, { maxOutputLength: limite, finishFlush: zlib.constants.Z_SYNC_FLUSH }),
  ];
  for (const f of tentativas) {
    try { return { dados: f() }; } catch (e) { if (e.code === 'ERR_BUFFER_TOO_LARGE') return { estourou: true }; }
  }
  return {};
}

/** Os streams do PDF: [{ dicionario, dados(Buffer já descomprimido ou cru) }]. */
function streams(pdf) {
  const txt = pdf.toString('latin1');
  const lista = [];
  const re = /stream\r?\n/g;
  let m;
  let resta = MAX_SOMA;
  let depois = 0; // fim do stream anterior: o dicionário deste está entre um e outro
  while (resta > 0 && (m = re.exec(txt))) {
    const ini = m.index + m[0].length;
    const fim = txt.indexOf('endstream', ini);
    if (fim < 0) break;
    const antes = txt.slice(Math.max(depois, m.index - MAX_DICIONARIO), m.index);
    const dicIni = antes.lastIndexOf('<<');
    const dicionario = dicIni >= 0 ? antes.slice(dicIni) : '';
    depois = fim + 9;
    re.lastIndex = depois;
    if (NAO_E_TEXTO.test(dicionario)) continue;
    let cru = pdf.subarray(ini, fim);
    // tira o fim de linha antes de "endstream"
    while (cru.length && (cru[cru.length - 1] === 0x0a || cru[cru.length - 1] === 0x0d)) cru = cru.subarray(0, cru.length - 1);
    let dados = null;
    if (/FlateDecode/.test(dicionario)) {
      const r = inflar(cru, Math.min(MAX_PEDACO, resta));
      if (r.estourou) resta -= MAX_PEDACO;
      dados = r.dados || null;
    } else if (!/\/Filter/.test(dicionario) && cru.length <= Math.min(MAX_PEDACO, resta)) dados = cru;
    if (dados) { resta -= dados.length; lista.push({ dicionario, dados }); }
  }
  return lista;
}

const hexParaBuffer = (h) => Buffer.from(h.replace(/[^0-9a-fA-F]/g, '').padEnd(Math.ceil(h.replace(/[^0-9a-fA-F]/g, '').length / 2) * 2, '0'), 'hex');

/** Os trechos entre duas marcas, andando uma vez só. */
function trechos(t, abre, fecha) {
  const lista = [];
  for (let i = t.indexOf(abre); i >= 0; ) {
    const fim = t.indexOf(fecha, i + abre.length);
    if (fim < 0) break;
    lista.push(t.slice(i + abre.length, fim));
    i = t.indexOf(abre, fim + fecha.length);
  }
  return lista;
}

/** Junta os ToUnicode (bfchar e bfrange) num mapa código-hex → texto. */
function mapaUnicode(lista) {
  const mapa = new Map();
  let gravadas = 0;
  const gravar = (k, v) => { gravadas += 1; if (gravadas <= MAX_MAPA) mapa.set(k, v); };
  const utf16 = (hex) => {
    const b = hexParaBuffer(hex);
    let s = '';
    for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode((b[i] << 8) | b[i + 1]);
    return s;
  };
  lista.forEach(({ dados }) => {
    const t = dados.toString('latin1');
    if (!/begincmap/.test(t)) return;
    trechos(t, 'beginbfchar', 'endbfchar').forEach((bloco) => {
      const pares = bloco.match(/<[0-9a-fA-F]+>/g) || [];
      for (let i = 0; i + 1 < pares.length; i += 2) gravar(pares[i].slice(1, -1).toUpperCase(), utf16(pares[i + 1].slice(1, -1)));
    });
    trechos(t, 'beginbfrange', 'endbfrange').forEach((bloco) => {
      const linhas = bloco.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      linhas.forEach((l) => {
        if (gravadas > MAX_MAPA) return;
        const r = l.match(/^<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]+)>|\[(.*)\])/);
        if (!r) return;
        const largura = r[1].length;
        const a = parseInt(r[1], 16); const z = parseInt(r[2], 16);
        if (z - a > 5000) return;
        if (r[4]) {
          const base = parseInt(r[4], 16);
          for (let c = a; c <= z; c += 1) gravar(c.toString(16).toUpperCase().padStart(largura, '0'), String.fromCharCode(base + (c - a)));
        } else if (r[5]) {
          const alvos = r[5].match(/<[0-9a-fA-F]+>/g) || [];
          alvos.forEach((h, i) => gravar((a + i).toString(16).toUpperCase().padStart(largura, '0'), utf16(h.slice(1, -1))));
        }
      });
    });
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

/**
 * Fim (posição depois do parêntese que fecha) da string que abre em `ini`, ou -1 se ela não fecha em MAX_STRING caracteres — aí o
 * parêntese era byte solto (imagem embutida no conteúdo), não texto.
 */
const MAX_STRING = 4096;
function fimDaString(t, ini) {
  let nivel = 0;
  const ate = Math.min(t.length, ini + MAX_STRING);
  for (let i = ini; i < ate; i += 1) {
    const c = t[i];
    if (c === '\\') i += 1;
    else if (c === '(') nivel += 1;
    else if (c === ')') { nivel -= 1; if (nivel === 0) return i + 1; }
  }
  return -1;
}

/** Texto de um stream de conteúdo (entre BT e ET). */
function textoDoConteudo(conteudo, mapa) {
  const t = conteudo.toString('latin1');
  if (!/\bBT\b/.test(t)) return '';
  const partes = [];
  // tokens: string literal com parênteses balanceados, string hex, array, operadores de posição
  // Td/TD com deslocamento vertical zero (texto posicionado letra a letra) e Tm na mesma altura NÃO quebram a linha — senão a chave
  // de acesso de um DANFE espaçado sairia um dígito por linha.
  const num = '-?(?:\\d{1,12}(?:\\.\\d{0,12})?|\\.\\d{1,12})';
  const re = new RegExp(`\\(|<[0-9a-fA-F\\s]*>|(?<![\\d.])(?:(${num})\\s+(${num})\\s+T[dD]|((?:${num}\\s+){5})(${num})\\s+Tm)\\b|\\bT\\*|\\bET\\b|'|"`, 'g');
  let m;
  let linha = '';
  let yTm = null;
  let soltos = 0; // parênteses que não fecham: depois de muitos, o conteúdo não é texto
  const quebra = () => { if (linha) { partes.push(linha); linha = ''; } };
  while ((m = re.exec(t))) {
    const tok = m[0];
    if (tok[0] === '(') {
      const fim = fimDaString(t, m.index);
      if (fim < 0) { soltos += 1; if (soltos > 2000) break; continue; }
      linha += literal(t.slice(m.index + 1, fim - 1));
      re.lastIndex = fim;
    }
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
    .map(({ dados }) => textoDoConteudo(dados, mapa))
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX_TEXTO)
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

module.exports = { textoDoPdf };
