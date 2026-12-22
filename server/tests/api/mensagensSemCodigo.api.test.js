/**
 * Etapa 379 (RN-379.09, B1909/B1910) — as recusas falam a lingua de quem usa: a situacao aparece como a tela mostra ("Em manutenção",
 * nao EM_MANUTENCAO), a requisicao que nao pode mudar diz de onde para onde, e o 500 do banco nao leva o texto do banco para a tela.
 *
 * Executar: cd server && node tests/api/mensagensSemCodigo.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { rotuloDoStatus } = require('../../services/rotuloDeStatus');
const { validarTransicao } = require('../../services/almoxarifado/requisitionStateMachine');
const { respondDbError } = require('../../services/sqliteConcurrency');

let passed = 0; let failed = 0;
function test(nome, fn) {
  try { fn(); passed += 1; console.log('  ✓', nome); } catch (e) { failed += 1; console.error('  ✗', nome, '\n', e.message); }
}

test('[RN-379.09] a situacao como a tela mostra; codigo fora do mapa vira texto legivel; vazio vira Desconhecida', () => {
  assert.deepStrictEqual(['EM_MANUTENCAO', 'DISPONIVEL', 'CONCLUIDO', 'TOTALMENTE_RESERVADA', 'rejeitado', 'ALGO_NOVO', null, ' '].map(rotuloDoStatus),
    ['Em manutenção', 'Disponível', 'Concluída', 'Totalmente reservada', 'Rejeitada', 'Algo novo', 'Desconhecida', 'Desconhecida']);
});

test('[RN-379.09] a requisicao que nao pode mudar diz de onde para onde, sem codigo', () => {
  assert.deepStrictEqual(validarTransicao('CANCELADO', 'APROVADO'),
    { ok: false, erro: 'A requisição está "Cancelada" e não pode passar para "Aprovada". Atualize a tela.' });
  assert.deepStrictEqual(validarTransicao('PENDENTE', 'APROVADO'), { ok: true });
});

test('[RN-379.09] o 500 do banco responde a frase simples e guarda o original no log; o banco ocupado continua 503', () => {
  const resposta = () => ({ status(c) { this.c = c; return this; }, json(b) { this.b = b; return this; } });
  const logs = []; const original = console.error; console.error = (...a) => logs.push(a.join(' '));
  let r;
  try { r = respondDbError(resposta(), new Error('no such column: senha_hash'), 'teste'); } finally { console.error = original; }
  assert.deepStrictEqual([r.c, r.b], [500, { error: 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.' }]);
  assert.ok(logs.some((l) => l.includes('no such column: senha_hash')), 'o original nao foi para o log');
  const ocupado = respondDbError(resposta(), Object.assign(new Error('x'), { code: 'SQLITE_BUSY' }), 'teste');
  assert.deepStrictEqual([ocupado.c, ocupado.b.code], [503, 'SQLITE_BUSY']);
});

// Varredura: nenhuma recusa das rotas e servicos do Almoxarifado e do Compras monta frase com o codigo da situacao.
const RAIZ = path.join(__dirname, '..', '..');
const MOLDES = [/status atual: \$\{/, /Transição inválida: \$\{/, /no status atual \(\$\{/, /`cotação \$\{status\}/];
function arquivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []));
}
const ALVOS = ['routes/almoxarifado.js', 'routes/almoxarifado', 'routes/compras.js', 'routes/compras', 'services/almoxarifado', 'services/compras']
  .map((p) => path.join(RAIZ, p)).flatMap((p) => (fs.statSync(p).isDirectory() ? arquivos(p) : [p]));
const comCodigo = (texto) => MOLDES.some((m) => m.test(texto));

test('[RN-379.09] varredura: a regua acha o molde antigo (controle positivo) e o alvo nao esta vazio', () => {
  assert.ok(comCodigo('throw new Error(`Ferramenta não está disponível (status atual: ${atual.status})`)'));
  assert.ok(comCodigo('erro: `Transição inválida: ${a} → ${b}`'));
  assert.ok(ALVOS.length > 50, `so ${ALVOS.length} arquivos varridos`);
});

test('[RN-379.09] varredura: nenhum arquivo das rotas e servicos do Almoxarifado e do Compras usa o molde antigo', () => {
  const achados = ALVOS.filter((f) => comCodigo(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(RAIZ, f));
  assert.deepStrictEqual(achados, []);
});

console.log(`\n${passed} passaram, ${failed} falharam`);
process.exit(failed ? 1 : 0);
