/**
 * Validação de entrada das rotas do almoxarifado (padrão decidido em 2026-08-03).
 *
 * Uso:
 *   const { z } = require('zod');
 *   const { validate } = require('../services/almoxarifado/validation');
 *   app.post('/api/almoxarifado/exemplo', validate(ExemploSchema), handler);
 *
 * Em caso de payload inválido responde 400 no formato da casa ({ error }), citando cada campo pelo
 * nome que a tela mostra (ex.: "Dados inválidos — Quantidade (item 1): ..."; o rótulo vem de
 * `services/rotuloDeCampo.js`). Em caso válido, substitui req.body pelo resultado parseado (aplica
 * defaults/coerções do schema). Mensagens por campo podem ser customizadas no próprio schema:
 *   z.number().gt(0, 'quantidade deve ser maior que zero')
 *
 * Continuacao 2 (Etapa 380, item 1): ate aqui a recusa dizia o caminho interno ("itens.0.quantidade") e, quando o schema nao
 * trazia frase propria, a frase do Zod em ingles ("Invalid input: expected number, received string"). As frases padrao do Zod
 * agora sao traduzidas pelo `issue.code`; a frase propria do schema (em portugues) passa inteira.
 */
const { rotuloDoCampo, rotuloDoValor } = require('../rotuloDeCampo');

const TIPOS = Object.freeze({
  number: 'um número', int: 'um número inteiro', string: 'um texto', boolean: 'sim ou não', array: 'uma lista',
  object: 'um conjunto de dados', date: 'uma data', bigint: 'um número inteiro',
});

// Frase padrao do Zod (ingles). A frase escrita no schema (portugues) nunca casa e passa intacta.
const FRASE_PADRAO_DO_ZOD = /^(Invalid|Too small|Too big|Unrecognized key|Expected|Required)/;

function numeroBr(n) {
  return String(n).replace('.', ',');
}

function fraseDoZod(issue) {
  switch (issue.code) {
    case 'invalid_type':
      if (/received undefined$/.test(issue.message)) return 'campo obrigatório';
      if (/received null$/.test(issue.message)) return 'campo obrigatório';
      return `valor inválido (deve ser ${TIPOS[issue.expected] || 'outro tipo de valor'})`;
    case 'too_small': {
      const m = numeroBr(issue.minimum);
      if (issue.origin === 'string') return Number(issue.minimum) <= 1 ? 'não pode ficar em branco' : `deve ter pelo menos ${m} caracteres`;
      if (issue.origin === 'array' || issue.origin === 'set') return Number(issue.minimum) <= 1 ? 'inclua pelo menos um' : `inclua pelo menos ${m}`;
      return issue.inclusive === false ? `deve ser maior que ${m}` : `deve ser no mínimo ${m}`;
    }
    case 'too_big': {
      const m = numeroBr(issue.maximum);
      if (issue.origin === 'string') return `deve ter no máximo ${m} caracteres`;
      if (issue.origin === 'array' || issue.origin === 'set') return `inclua no máximo ${m}`;
      return issue.inclusive === false ? `deve ser menor que ${m}` : `deve ser no máximo ${m}`;
    }
    case 'invalid_value':
      return Array.isArray(issue.values) && issue.values.length > 1
        ? `valor inválido (use ${issue.values.map(rotuloDoValor).join(', ')})` // Continuacao 3 (B1917): a opcao legivel, nao o codigo
        : 'valor inválido';
    case 'invalid_format':
      if (issue.format === 'email') return 'e-mail inválido';
      return 'formato inválido';
    case 'not_multiple_of':
      return `deve ser múltiplo de ${numeroBr(issue.divisor)}`;
    case 'unrecognized_keys':
      return `campo não reconhecido (${(issue.keys || []).join(', ')})`;
    default:
      return 'valor inválido';
  }
}

function formatZodError(error) {
  return error.issues.map((issue) => {
    const rotulo = rotuloDoCampo(issue.path);
    const frase = FRASE_PADRAO_DO_ZOD.test(String(issue.message || '')) ? fraseDoZod(issue) : issue.message;
    return rotulo ? `${rotulo}: ${frase}` : frase;
  }).join('; ');
}

function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: `Dados inválidos — ${formatZodError(parsed.error)}` });
    }
    req.body = parsed.data;
    next();
  };
}

module.exports = { validate, formatZodError };
