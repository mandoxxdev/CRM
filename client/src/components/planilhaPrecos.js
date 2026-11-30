/**
 * Leitura da planilha de preços (30/11/2026: "vou subir uma planilha, mas tem que ser algo super profissional: tem que ter abas").
 * Antes só a PRIMEIRA aba entrava, e o cabeçalho tinha de ser a linha 1 (planilha com título em cima saía com colunas "__EMPTY").
 *
 * Para cada aba: acha o cabeçalho (a linha mais "cheia" entre as primeiras — título e linhas em branco em cima ficam de fora), dá nome às
 * colunas sem título ("Coluna 3") e aos repetidos ("Preço (2)"), tira as colunas vazias e as linhas vazias. Devolve as linhas como listas
 * de valores na ordem das colunas — é o formato que o servidor recebe (`abas: [{ nome, colunas, linhas }]`), mais leve que objetos.
 */
const LINHAS_PARA_ACHAR_CABECALHO = 15;
const vazio = (v) => v == null || String(v).trim() === '';

/** O índice da linha de cabeçalho: a primeira entre as iniciais com pelo menos 60% das células da linha mais cheia (e 2 ou mais). */
export function linhaDoCabecalho(linhas) {
  const amostra = (linhas || []).slice(0, LINHAS_PARA_ACHAR_CABECALHO);
  const cheias = amostra.map((l) => (Array.isArray(l) ? l.filter((v) => !vazio(v)).length : 0));
  const maior = Math.max(0, ...cheias);
  if (maior === 0) return -1;
  const minimo = Math.max(2, Math.ceil(maior * 0.6));
  const i = cheias.findIndex((n) => n >= Math.min(minimo, maior));
  return i;
}

/** Uma aba (matriz de linhas, como o sheet_to_json com header: 1 devolve) → { colunas, linhas } limpos. */
export function abaDaMatriz(matriz) {
  const linhas = (matriz || []).filter(Array.isArray);
  const h = linhaDoCabecalho(linhas);
  if (h < 0) return { colunas: [], linhas: [] };
  const corpo = linhas.slice(h + 1).filter((l) => l.some((v) => !vazio(v)));
  const largura = Math.max(linhas[h].length, ...corpo.map((l) => l.length));
  // colunas que têm título ou algum valor
  const usadas = [];
  for (let k = 0; k < largura; k += 1) {
    if (!vazio(linhas[h][k]) || corpo.some((l) => !vazio(l[k]))) usadas.push(k);
  }
  const vistos = new Map();
  const colunas = usadas.map((k) => {
    const base = vazio(linhas[h][k]) ? `Coluna ${k + 1}` : String(linhas[h][k]).replace(/\s+/g, ' ').trim();
    const n = (vistos.get(base) || 0) + 1;
    vistos.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });
  return {
    colunas,
    linhas: corpo.map((l) => usadas.map((k) => (vazio(l[k]) ? '' : String(l[k]).trim()))),
  };
}

/** Todas as abas do arquivo (o objeto do XLSX.read). `XLSX` é passado para o teste não depender do arquivo real. */
export function abasDaPlanilha(XLSX, wb) {
  return (wb.SheetNames || []).map((nome) => {
    const matriz = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, defval: '', raw: false, blankrows: false });
    const { colunas, linhas } = abaDaMatriz(matriz);
    return { nome: String(nome).trim() || 'Planilha', colunas, linhas };
  });
}

const RE_NUMERO = /^-?\s*(R\$|US\$|€)?\s*-?[\d.\s]*\d(,\d+)?\s*%?$/;
/** As colunas numéricas (preço, quantidade, %): 80% ou mais dos valores preenchidos são números. Para alinhar à direita. */
export function colunasNumericas(colunas, itens) {
  const set = new Set();
  (colunas || []).forEach((c) => {
    const valores = (itens || []).map((i) => i && i[c]).filter((v) => !vazio(v));
    if (valores.length === 0) return;
    const numeros = valores.filter((v) => RE_NUMERO.test(String(v).trim())).length;
    if (numeros / valores.length >= 0.8) set.add(c);
  });
  return set;
}
