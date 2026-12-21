/**
 * Etapa 159 (RN-159.02, C385) — a busca de texto que acha a letra acentuada em qualquer caixa.
 *
 * O cadastro grava razao social, titulo, nome do produto etc. em maiusculas pelo `toUpperCase` do JavaScript ("SÃO JOSÉ"). O `LIKE`
 * do SQLite ignora a caixa so das letras SEM acento (`'SÃO' LIKE '%são%'` = 0) e o `LOWER`/`UPPER` dele nao mudam a letra acentuada
 * (`LOWER('SÃO')` = 'sÃo'). Entao a busca procura cada coluna com o termo como veio, em maiusculas e em minusculas (pelo JavaScript):
 * acha o gravado em maiusculas e o legado em minusculas. Limite declarado (B1013; sem a opcao `semAcento`, abaixo): acento nao e ignorado ("sao" nao acha "SÃO") e o
 * legado misturado com duas letras acentuadas de caixas diferentes ("Ótica Paixão") so e achado pela mesma grafia.
 *
 * `%` e `_` no termo continuam curingas do LIKE (como antes).
 *
 * Etapa 378 (B1888, fecha a B1870 nas buscas do Almoxarifado): `{ semAcento: true }` tambem ignora o acento — "oculos" acha "Óculos",
 * "acao" acha "AÇÃO", "óculos integração" acha "Óculos Integração". Medido em 10 mil linhas x 3 colunas (mediana de 15): a busca atual
 * 3-7 ms; REPLACE encadeado das 24 letras na coluna 63-131 ms (20-30x, e com 48 letras estoura a pilha do parser do SQLite); GLOB com
 * uma classe por letra 14-36 ms (3-6x). Ficou o GLOB: a coluna nao e transformada, o termo vira um padrao. As formas LIKE continuam na
 * condicao (nada que era achado deixa de ser). Sem a opcao, a condicao e a de antes (o resto do sistema nao muda).
 */

/** As variantes de cada letra base (minusculas; a classe junta as maiusculas). */
const VARIANTES = { a: 'aáàâãä', e: 'eéèêë', i: 'iíìîï', o: 'oóòôõö', u: 'uúùûü', c: 'cç', n: 'nñ' };

/**
 * O padrao GLOB do termo que ignora acento e caixa: cada letra vira uma classe com as variantes ("oç" -> "*[oóòôõöOÓÒÔÕÖ][cçCÇ]*");
 * os curingas do GLOB (`*`, `?`, `[`) valem como texto. Vazio -> ''.
 */
function padraoSemAcento(termo) {
  if (typeof termo !== 'string') return '';
  const t = termo.normalize('NFC').trim();
  if (!t) return '';
  const partes = [...t].map((ch) => {
    const base = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    if (VARIANTES[base]) return `[${VARIANTES[base]}${VARIANTES[base].toUpperCase()}]`;
    if ('*?['.includes(ch)) return `[${ch}]`;
    const l = ch.toLowerCase(); const u = ch.toUpperCase();
    return l !== u && [...l].length === 1 && [...u].length === 1 ? `[${l}${u}]` : ch;
  });
  return `*${partes.join('')}*`;
}

/** As formas distintas do termo aparado: [como veio, MAIUSCULAS, minusculas]. Nao texto, vazio ou so espacos -> []. */
function formasDoTermo(termo) {
  if (typeof termo !== 'string') return [];
  // Fase 5 r1 M1: o termo na forma composta (NFC), a do cadastro — o "são" colado de um PDF ou digitado no macOS vem decomposto
  // ("sa\u0303o") e nao casava com nada
  const t = termo.normalize('NFC').trim();
  if (!t) return [];
  const formas = [];
  for (const f of [t, t.toUpperCase(), t.toLowerCase()]) if (!formas.includes(f)) formas.push(f);
  return formas;
}

/**
 * A condicao SQL da busca nas colunas: `(COALESCE(c, '') LIKE ? OR ...)` com um `?` por forma e coluna, e os parametros `%forma%`.
 * Sem termo -> `{ sql: '', params: [] }` (quem chama nao acrescenta nada).
 *
 * Etapa 160 (RN-160.04): `{ escapar: true }` escapa \, % e _ em cada forma e acrescenta `ESCAPE '\'` — o termo vale como texto
 * (o filtro de usuario do historico de movimentacoes ja era assim; sem a opcao, % e _ continuam curingas, como na 159).
 */
function condicaoDeBusca(colunas, termo, { escapar = false, semAcento = false } = {}) {
  const formas = formasDoTermo(termo);
  if (!formas.length) return { sql: '', params: [] };
  const partes = [];
  const params = [];
  const esc = escapar ? " ESCAPE '\\'" : '';
  for (const c of colunas) {
    for (const f of formas) {
      partes.push(`COALESCE(${c}, '') LIKE ?${esc}`);
      params.push(`%${escapar ? f.replace(/[\\%_]/g, (x) => `\\${x}`) : f}%`);
    }
    if (semAcento) {
      partes.push(`COALESCE(${c}, '') GLOB ?`);
      params.push(padraoSemAcento(termo));
    }
  }
  return { sql: `(${partes.join(' OR ')})`, params };
}

/**
 * Etapa 309 (B132) — a coluna sem a pontuacao de documento (`.`, `/`, `-` e espaco), para entrar como mais uma "coluna" da
 * `condicaoDeBusca`: o termo so com digitos ("11222333000181") acha o CNPJ gravado com mascara ("11.222.333/0001-81"). O termo
 * mascarado continua achado pela coluna crua, que segue na lista.
 */
function semPontuacaoSql(coluna) {
  return `REPLACE(REPLACE(REPLACE(REPLACE(${coluna}, '.', ''), '/', ''), '-', ''), ' ', '')`;
}

module.exports = { formasDoTermo, condicaoDeBusca, semPontuacaoSql, padraoSemAcento };
