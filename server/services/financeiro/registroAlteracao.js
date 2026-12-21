/** O registro das alteracoes do Financeiro na aba *Logs* (B1830). O que grava mora em services/registroAlteracao.js. */
const { registroDoModulo, reais, dia } = require('../registroAlteracao');

module.exports = { registrarAlteracao: registroDoModulo('financeiro'), reais, dia };
