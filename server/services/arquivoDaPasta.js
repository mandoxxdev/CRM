/**
 * Nome de arquivo que veio do banco ou do pedido -> caminho dentro da pasta de uploads. Um lugar so para a regra.
 *
 * As colunas de foto e logo guardam o NOME SIMPLES do arquivo que o upload gravou (`cliente_7_<ms>_logo.png`). Regra: so se
 * segue nome simples, e so arquivo comum que esteja diretamente na pasta. Vale tambem para o valor JA gravado: o que nao e nome simples e
 * tratado como "sem arquivo".
 */
const fs = require('fs');
const path = require('path');

/** O proprio nome se ele e simples (sem barra, sem dois-pontos, sem caractere de controle, diferente de `.` e `..`); senao null. */
function nomeSimples(valor) {
  if (typeof valor !== 'string' || !valor || valor === '.' || valor === '..') return null;
  // eslint-disable-next-line no-control-regex
  return /[\\/:\u0000-\u001f]/.test(valor) ? null : valor;
}

/** Caminho do arquivo comum `nome` que existe diretamente em `dir`, ou null. */
function arquivoNaPasta(dir, nome) {
  const simples = nomeSimples(nome);
  if (!simples) return null;
  const alvo = path.join(dir, simples);
  if (path.dirname(alvo) !== path.resolve(dir)) return null;
  try { return fs.statSync(alvo).isFile() ? alvo : null; } catch (_) { return null; }
}

/** Apaga o arquivo, se ele existe diretamente na pasta. Erro do disco sobe para quem chamou, como antes. */
function apagarDaPasta(dir, nome) {
  const alvo = arquivoNaPasta(dir, nome);
  if (!alvo) return false;
  fs.unlinkSync(alvo);
  return true;
}

/**
 * O que a coluna de imagem aceita do corpo do pedido: vazio (sem imagem), nome simples ou endereco http(s) — as telas mostram os dois —
 * e, com `aceitaData`, imagem embutida (`data:image/`), que a lista de produtos tambem mostra.
 */
function referenciaDeImagemValida(valor, { aceitaData = false } = {}) {
  if (valor === undefined || valor === null || valor === '' || valor === false || valor === 0) return true;
  if (typeof valor !== 'string') return false;
  if (/^https?:\/\//i.test(valor)) return true;
  if (aceitaData && /^data:image\//i.test(valor)) return true;
  return nomeSimples(valor) !== null;
}

/**
 * O que gravar na coluna de imagem a partir do corpo do pedido: `{ valor }`, ou `{ invalido: true }` (a rota responde 400).
 *   - o endereco do proprio sistema (`/api/uploads/<pasta>/x.png`, o que a tela usa para mostrar) vira o nome simples;
 *   - o valor IGUAL ao que ja esta gravado fica como esta, mesmo fora da regra: a tela reenvia o objeto inteiro ao salvar, e outro campo nao
 *     pode ficar sem salvar por causa dele (quem le a coluna trata o valor fora da regra como "sem arquivo").
 */
function imagemParaGravar(valor, { pasta, gravado, aceitaData = false }) {
  const prefixo = `/api/uploads/${pasta}/`;
  const v = typeof valor === 'string' && valor.startsWith(prefixo) && nomeSimples(valor.slice(prefixo.length)) ? valor.slice(prefixo.length) : valor;
  if (referenciaDeImagemValida(v, { aceitaData })) return { valor: v || null };
  return typeof gravado === 'string' && v === gravado ? { valor: gravado } : { invalido: true };
}

/** O id da URL como pedaco de nome de arquivo: so letra, numero, `_` e `-`. */
function idParaNome(id) {
  return String(id == null ? '' : id).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);
}

module.exports = { nomeSimples, arquivoNaPasta, apagarDaPasta, referenciaDeImagemValida, imagemParaGravar, idParaNome };
