/**
 * O token do login: um lugar so para assinar e para conferir. So HS256, que e o que o sistema assina.
 *
 * TROCAR A SENHA ENCERRA AS SESSOES ABERTAS: `usuarios.senha_versao` conta as trocas e o token leva o numero em `sv`. O token com o numero
 * antigo nao vale mais. E um contador, e nao a data da troca contra o `iat` do token, porque o `iat` e em segundos inteiros: o token novo
 * e o velho emitidos no mesmo segundo da troca ficariam iguais. Coluna vazia ou inexistente e token sem `sv` (o emitido antes desta regra)
 * contam como 0: quem estava logado continua logado ate trocar a senha.
 */
const jwt = require('jsonwebtoken');

const ALGORITMOS = ['HS256'];
const CODIGO_SENHA_TROCADA = 'SENHA_TROCADA';
const LITERAL_SENHA_TROCADA = 'A senha desta conta foi trocada. Entre de novo.';

/** O conteudo do token se a assinatura e o prazo conferem; senao null. */
function conferirToken(token, segredo) {
  try { return jwt.verify(token, segredo, { algorithms: ALGORITMOS }); } catch (_) { return null; }
}

function emitirToken(user, segredo) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, is_superadmin: user.is_superadmin || 0, sv: Number(user.senha_versao) || 0 },
    segredo,
    { algorithm: 'HS256', expiresIn: '24h' }
  );
}

/** O token e da senha de hoje? `linha` = a linha de `usuarios`. */
function tokenDaSenhaAtual(payload, linha) {
  return (Number(payload && payload.sv) || 0) === (Number(linha && linha.senha_versao) || 0);
}

module.exports = { ALGORITMOS, CODIGO_SENHA_TROCADA, LITERAL_SENHA_TROCADA, conferirToken, emitirToken, tokenDaSenhaAtual };
