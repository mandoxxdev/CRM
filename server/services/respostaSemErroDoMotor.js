/**
 * Resposta 5xx em linguagem de usuario: o texto que o banco, o Node ou o Chromium escreveu fica no log do servidor, e a tela recebe
 * uma frase simples. UM ponto so (middleware montado antes de todas as rotas), no lugar de cada `res.status(500).json({ error: err.message })`.
 *
 *  - So 5xx. As recusas de negocio (4xx) e as frases que o sistema escreve ("Banco temporariamente ocupado...") passam intactas.
 *  - Frase do sistema com o erro no meio, "Erro ao gravar os itens da proposta (SQLITE_...). Nada foi alterado — ...": so o trecho entre
 *    parenteses troca; o que aconteceu com o dado continua dito.
 *  - "Erro ao gerar PDF: <erro>" -> "Erro ao gerar PDF. " + a orientacao. Texto so do motor -> a frase inteira.
 *  - `code: 'SQLITE_BUSY'` (contrato do 503) fica; `stack` e `sql` saem.
 */
const TENTE = 'Tente novamente; se continuar, avise o administrador do sistema.';
const MSG_FALHA = `Não foi possível concluir. ${TENTE}`;
const MSG_OCUPADO = 'Banco temporariamente ocupado. Tente novamente em alguns segundos.';
const TRECHO = 'falha no sistema';

const DO_MOTOR = new RegExp([
  'SQLITE_[A-Z]+', 'no such (table|column|function|index|savepoint|module|file)', 'constraint failed', '(UNIQUE|NOT NULL|FOREIGN KEY|CHECK|PRIMARY KEY) constraint',
  'database (table |schema )?is (locked|closed|malformed|busy)', 'database disk image', 'syntax error', 'ambiguous column', 'datatype mismatch', 'readonly database',
  'disk I/O error', 'has no column named', 'values for \\d+ columns', 'index out of range', 'too many SQL variables', 'cannot (start|commit|rollback)', 'malformed JSON',
  '\\b(Type|Reference|Syntax|Range|URI|Eval|Aggregate)Error\\b', 'Cannot (read|set|destructure|convert|find|access|create|perform)\\b', 'is not (a function|defined|iterable|a constructor|valid JSON)',
  'Unexpected (token|end|identifier|string|number)', 'circular structure', 'call stack', 'Invalid (time value|array length|string length)',
  '\\b(ENOENT|EACCES|EPERM|EBUSY|ENOSPC|EEXIST|EISDIR|ENOTDIR|ENOTEMPTY|EMFILE|EROFS|ECONNREFUSED|ECONNRESET|ECONNABORTED|ETIMEDOUT|EHOSTUNREACH|ENOTFOUND|EAI_AGAIN|EPIPE|EAUTH|MODULE_NOT_FOUND)\\b', 'ERR_[A-Z_]{3,}',
  'Failed to launch', 'Protocol error', 'Navigation timeout', 'Target closed', 'net::', 'Execution context', 'Could not find (Chrome|expected browser)', 'Evaluation failed', 'Timed out after',
  '\\n\\s+at ', 'node_modules', '\\b[A-Za-z]:\\\\', '(^|[\\s\'"(])/(home|var|usr|app|opt|srv|root|tmp|etc|data|mnt)/',
].join('|'), 'i');
const doMotor = (texto) => DO_MOTOR.test(texto);
const deLock = (texto) => /SQLITE_BUSY|SQLITE_LOCKED|database (table )?is locked/i.test(texto);

/** Troca os trechos entre parenteses (balanceados) que tem texto do motor. */
function semParentesesDoMotor(texto) {
  let saida = ''; let i = 0;
  while (i < texto.length) {
    if (texto[i] !== '(') { saida += texto[i]; i += 1; continue; }
    let fim = i; let nivel = 0;
    for (; fim < texto.length; fim += 1) {
      if (texto[fim] === '(') nivel += 1;
      else if (texto[fim] === ')') { nivel -= 1; if (nivel === 0) break; }
    }
    if (nivel !== 0) return texto; // nao fecha: a frase inteira cai na regra seguinte
    const trecho = texto.slice(i, fim + 1);
    saida += doMotor(trecho) ? `(${TRECHO})` : trecho;
    i = fim + 1;
  }
  return saida;
}

function textoParaATela(recebido) {
  const texto = recebido.replace(/\n\s*(?:Stack:|at )[\s\S]*$/, ''); // o rastro no fim da frase
  if (!doMotor(texto)) return texto;
  const limpo = semParentesesDoMotor(texto);
  if (!doMotor(limpo)) return limpo;
  const inicio = /^((?:Erro|Falha|N[ãa]o|As?|Os?)\s[^:]+):\s/.exec(limpo);
  if (inicio && !doMotor(inicio[1])) return `${inicio[1]}. ${TENTE}`;
  return deLock(texto) ? MSG_OCUPADO : MSG_FALHA;
}

function corpoParaATela(valor, chave) {
  if (typeof valor === 'string') return chave === 'code' && valor === 'SQLITE_BUSY' ? valor : textoParaATela(valor);
  if (valor instanceof Error) return textoParaATela(String(valor.message || '')) || MSG_FALHA;
  if (Array.isArray(valor)) return valor.map((v) => corpoParaATela(v));
  if (!valor || typeof valor !== 'object' || typeof valor.toJSON === 'function' || Buffer.isBuffer(valor)) return valor;
  return Object.fromEntries(Object.entries(valor).filter(([k]) => k !== 'stack' && k !== 'sql').map(([k, v]) => [k, corpoParaATela(v, k)]));
}

function respostaSemErroDoMotor(req, res, next) {
  const json = res.json; const send = res.send;
  let conferido = false; // `res.json` termina em `res.send` com o texto ja pronto
  const limpar = (original) => {
    const corpo = corpoParaATela(original);
    const antes = original instanceof Error ? original.stack : typeof original === 'string' ? original : JSON.stringify(original);
    if ((typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) !== antes) {
      console.error(`[${res.statusCode}] ${req.method} ${String(req.originalUrl || '').split('?')[0]} — erro original: ${antes}`);
    }
    return corpo;
  };
  res.json = function jsonSemMotor(corpo) {
    if (res.statusCode < 500 || conferido) return json.call(this, corpo);
    const limpo = limpar(corpo);
    conferido = true;
    return json.call(this, limpo);
  };
  res.send = function sendSemMotor(corpo) {
    if (res.statusCode < 500 || conferido || typeof corpo !== 'string') return send.call(this, corpo);
    const limpo = limpar(corpo);
    conferido = true;
    return send.call(this, limpo);
  };
  next();
}

module.exports = { respostaSemErroDoMotor, textoParaATela, corpoParaATela, MSG_FALHA, MSG_OCUPADO, TRECHO, TENTE };
