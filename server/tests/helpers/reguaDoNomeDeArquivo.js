/**
 * Regua de fonte: em `path.join(<pasta>, <nome>)` o nome tem de ser feito pelo proprio codigo. O valor que vem do banco ou do pedido passa
 * por services/arquivoDaPasta.js (ou `path.basename`).
 *
 * O nome da variavel nao diz nada: a regua acha a ULTIMA atribuicao dela no mesmo trecho e confere de que ela e feita, pedaco por pedaco.
 * O que ela nao sabe provar vira achado.
 */
const PASTA = /^(uploads\w*|dir|pasta\w*|\w*[pP]asta|\w*Dir)$/;
const FEITO_PELO_CODIGO = [
  /^'[^'/\\]*'$/, /^\d+$/, // texto e numero fixos
  /^Date\.now\(\)$/, /^Math\.random\(\)\.toString\(36\)\.slice\(\d+, \d+\)$/,
  /^path\.(basename|extname)\(/, /^(idParaNome|nomeSimples|nomeArquivoPdfOs|materialPhotoFilename)\(/, // devolvem nome sem barra (os dois ultimos: conferidos em (g) de arquivoSoDaPasta)
  /^req\.file\.filename$/, /^img\.ext$/, // o nome que o multer deu; a extensao do mapa do extensaoSegura
  /^crypto\.createHash\('sha256'\)/,
];

/** Os pedacos de `a + b + c`, sem entrar em parenteses, aspas ou crase. */
function pedacos(expr, sep = '+') {
  const saida = []; let n = 0; let aspas = null; let atual = '';
  for (let i = 0; i < expr.length; i += 1) {
    const c = expr[i];
    if (aspas) { if (c === aspas) aspas = null; } else if (c === "'" || c === '`') aspas = c;
    else if ('([{'.includes(c)) n += 1; else if (')]}'.includes(c)) n -= 1;
    if (!aspas && n === 0 && c === sep) { saida.push(atual.trim()); atual = ''; } else atual += c;
  }
  saida.push(atual.trim());
  return saida;
}

function feitoPeloCodigo(expr, antes, fundo = 0) {
  const e = expr.trim();
  if (fundo > 6) return false;
  const partes = pedacos(e);
  if (partes.length > 1) return partes.every((p) => feitoPeloCodigo(p, antes, fundo + 1));
  if (/^`.*`$/.test(e)) {
    const soltos = e.slice(1, -1).replace(/\$\{([^{}]*)\}/g, '');
    return !/[\\/$]/.test(soltos) && [...e.matchAll(/\$\{([^{}]*)\}/g)].every((m) => feitoPeloCodigo(m[1], antes, fundo + 1));
  }
  if (FEITO_PELO_CODIGO.some((r) => r.test(e))) return true;
  if (!/^\w+$/.test(e)) return false;
  for (let i = antes.length - 1; i >= 0; i -= 1) {
    if (new RegExp(`(for \\(const ${e} of |\\.(map|filter)\\(\\(?${e}\\)? =>)`).test(antes[i])) return /readdirSync\(/.test(antes.slice(Math.max(0, i - 3), i + 1).join(' '));
    const m = antes[i].match(new RegExp(`(?:^|[^\\w.])${e} = (.+?);\\s*(?://.*)?$`));
    if (m && !/^null$/.test(m[1])) return feitoPeloCodigo(m[1], antes.slice(0, i), fundo + 1);
  }
  return false;
}

/** { vistos, achados } de um fonte. `alcance(linhas, i)`: a linha e conferida? O trecho vai do ultimo inicio de rota ou funcao ate ela. */
function conferirNomes(fonte, alcance = () => true) {
  const linhas = fonte.split('\n'); let vistos = 0; const achados = [];
  linhas.forEach((l, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
    for (let p = l.indexOf('path.join('); p >= 0; p = l.indexOf('path.join(', p + 1)) {
      let n = 1; let q = p + 10; while (q < l.length && n > 0) { if (l[q] === '(') n += 1; else if (l[q] === ')') n -= 1; q += 1; }
      const [pasta, ...nomes] = pedacos(l.slice(p + 10, q - 1), ',');
      if (!PASTA.test(pasta) || !alcance(linhas, i)) continue;
      vistos += 1;
      let ini = i; while (ini > 0 && !/^(async )?function |^\s*(app|router)\.\w+\(/.test(linhas[ini])) ini -= 1;
      if (!nomes.every((x) => feitoPeloCodigo(x, linhas.slice(ini, i)))) achados.push(`${i + 1} ${l.trim()}`);
    }
  });
  return { vistos, achados };
}

module.exports = { conferirNomes };
