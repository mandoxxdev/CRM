/** O token do login: um lugar so para assinar e para conferir. So HS256, que e o que o sistema assina. */
const jwt = require('jsonwebtoken');

const ALGORITMOS = ['HS256'];

/** O conteudo do token se a assinatura e o prazo conferem; senao null. */
function conferirToken(token, segredo) {
  try { return jwt.verify(token, segredo, { algorithms: ALGORITMOS }); } catch (_) { return null; }
}

module.exports = { ALGORITMOS, conferirToken };
