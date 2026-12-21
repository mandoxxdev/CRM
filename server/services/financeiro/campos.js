/** Leitura dos campos do Financeiro (contas, fluxo de caixa e bancos): a mesma regua para os tres. Recusa com a frase que a tela mostra. */
const diaLocal = require('../diaLocal');
const { erroComMensagemUsuario: recusa } = require('../errosApi');

const VALOR_MAXIMO = 999999999.99;
const AGORA = "strftime('%Y-%m-%d %H:%M:%f', 'now')"; // milesimos: em segundos, duas gravacoes do mesmo segundo pareceriam a mesma versao
const LIMITES = {
  descricao: [255, 'A descrição'], fornecedor: [255, 'O fornecedor'], cliente: [255, 'O cliente'], categoria: [100, 'A categoria'], observacoes: [2000, 'As observações'],
  nome: [255, 'O nome'], banco: [100, 'O banco'], agencia: [30, 'A agência'], conta: [30, 'O número da conta'], tipo: [50, 'O tipo'],
};

const centavos = (v) => Math.round(Number(v) * 100);
const mesmoValor = (veio, gravado) => (typeof veio === 'number' || (typeof veio === 'string' && veio.trim() !== '')) && centavos(veio) === centavos(gravado);

/** `AAAA-MM-DD` de verdade, entre 2000 e 2100 (o campo de data aceita "0026-12-21" no meio da digitacao). */
function dataValida(v) {
  return typeof v === 'string' && /^(20\d{2}|2100)-/.test(v) && diaLocal.somarDiasISO(v, 0) === v;
}

function lerTexto(v, campo) {
  if (v === null || v === undefined) return null;
  const [maximo, nome] = LIMITES[campo];
  if (typeof v !== 'string') throw recusa(`${nome} tem um formato inválido.`);
  const texto = v.trim();
  if (texto.length > maximo) throw recusa(`${nome} pode ter no máximo ${maximo} caracteres.`);
  return texto || null;
}

/** Numero, ou texto so com ponto decimal ("1500.50"). O formato brasileiro e lido na tela: aqui "1.500" seria ambiguo. */
function lerNumero(v) {
  return typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
}

/** `frases`: VALOR (nao e valor maior que zero), VALOR_MAXIMO e CENTAVOS. `comSinal`: o saldo do banco pode ser zero ou negativo. */
function lerValor(v, frases, { comSinal = false } = {}) {
  const n = lerNumero(v);
  if (!Number.isFinite(n) || (!comSinal && n <= 0)) throw recusa(frases.VALOR);
  if (Math.abs(n) > VALOR_MAXIMO) throw recusa(frases.VALOR_MAXIMO);
  const redondo = centavos(n) / 100;
  if (Math.abs(redondo - n) > 1e-6) throw recusa(frases.CENTAVOS);
  return redondo || 0; // sem o -0
}

module.exports = { VALOR_MAXIMO, AGORA, centavos, mesmoValor, dataValida, lerTexto, lerValor };
