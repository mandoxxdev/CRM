/**
 * Etapa 359 (T4, G9 do Compras; RN-359.07, B1777 / B147 do Compras) — a regra de quem configura cada modulo: a tela de Configuracoes segue a do
 * servidor.
 *
 * O `canConfigureModule` do cliente aceita o administrador do sistema (role 'admin') sozinho; o do servidor, nao (so super, admin do modulo e os
 * perfis administradores do almoxarifado e do Frota). A barra de modulos da tela de Configuracoes (`modulosConfiguraveis`, Etapa 36 do Compras)
 * usava a do cliente e mostrava modulos cujas gravacoes o servidor recusa. Agora ela usa `podeConfigurarModulo`, a COPIA do servidor.
 *
 * Cliente e servidor nao compartilham codigo: este teste le `client/src/utils/systemPermissions.js` como TEXTO (sem imports; tira os `export`),
 * avalia num escopo isolado e compara as duas funcoes numa matriz de usuarios x modulos. Falha alto se nao achar a funcao (nunca passa vazio).
 *
 * O `canConfigureModule` do CLIENTE continua aceitando o administrador do sistema DE PROPOSITO (menu lateral, Propostas e as telas do
 * almoxarifado que as Etapas 125/126 deixaram somente leitura — B808/B811): o ultimo cenario prende isso. Se alguem alinhar, ele cai e manda
 * atualizar a B147 do Compras e a B1777.
 *
 * Executar: cd server && node tests/api/configurarModuloClienteServidor.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

let passed = 0; let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
}

const servidor = require('../../services/systemPermissions');
const ARQ_CLIENTE = path.join(__dirname, '..', '..', '..', 'client', 'src', 'utils', 'systemPermissions.js');

function carregarCliente() {
  const src = fs.readFileSync(ARQ_CLIENTE, 'utf8');
  assert.ok(!/^\s*import\s/m.test(src), 'o arquivo do cliente ganhou import — este teste precisa de outro carregador');
  const nomes = [...src.matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
  assert.ok(nomes.includes('podeConfigurarModulo'), 'podeConfigurarModulo nao encontrada no cliente (o teste nao pode passar vazio)');
  assert.ok(nomes.includes('canConfigureModule'), 'canConfigureModule nao encontrada no cliente');
  const corpo = src.replace(/^export /gm, '');
  // eslint-disable-next-line no-new-func
  return new Function(`${corpo}\nreturn { ${nomes.join(', ')} };`)();
}

const USUARIOS = [
  ['nulo', null],
  ['sem nada', { id: 1, role: 'usuario' }],
  ['super (1)', { id: 2, role: 'usuario', is_superadmin: 1 }],
  ['super (true, isSuperAdmin)', { id: 3, role: 'usuario', isSuperAdmin: true }],
  ['super ("1")', { id: 4, role: 'usuario', is_superadmin: '1' }],
  ['administrador do sistema (role admin)', { id: 5, role: 'admin' }],
  ['administrador do sistema (role ADMIN)', { id: 6, role: 'ADMIN' }],
  ['admin do almoxarifado (texto)', { id: 7, role: 'usuario', admin_modulos: '["almoxarifado"]' }],
  ['admin de compras e comercial (lista)', { id: 8, role: 'usuario', admin_modulos: ['compras', 'comercial'] }],
  ['admin_modulos ilegivel', { id: 9, role: 'usuario', admin_modulos: '{nao e json' }],
  ['perfil ADMINISTRADOR do almoxarifado', { id: 10, role: 'usuario', perfil_almoxarifado: 'ADMINISTRADOR' }],
  ['perfil administrador (minusculo)', { id: 11, role: 'usuario', perfil_almoxarifado: 'administrador' }],
  ['perfil GESTOR do almoxarifado', { id: 12, role: 'usuario', perfil_almoxarifado: 'GESTOR' }],
  ['perfil ADMIN_FROTA', { id: 13, role: 'usuario', perfil_frota: 'ADMIN_FROTA' }],
  ['perfil MOTORISTA', { id: 14, role: 'usuario', perfil_frota: 'MOTORISTA' }],
  ['role admin + admin de frota', { id: 15, role: 'admin', admin_modulos: ['frota'] }],
];
const MODULOS = [...servidor.MODULE_ADMIN_KEYS, 'todolist', 'inexistente', '', undefined, null];

(() => {
  console.log('\n═══ Quem configura cada modulo: a tela de Configuracoes x o servidor (Etapa 359, G9) ═══\n');
  let cliente;
  test('o arquivo do cliente carrega e expoe podeConfigurarModulo', () => { cliente = carregarCliente(); });
  if (!cliente) { console.log(`\n${passed} passaram, ${failed} falharam\n`); process.exit(1); }

  test(`[RN-359.07] podeConfigurarModulo (cliente) = canConfigureModule (servidor): ${USUARIOS.length} usuarios x ${MODULOS.length} modulos`, () => {
    const divergencias = [];
    let verdadeiros = 0;
    for (const [rotulo, u] of USUARIOS) {
      for (const m of MODULOS) {
        const s = servidor.canConfigureModule(u, m);
        const c = cliente.podeConfigurarModulo(u, m);
        if (s) verdadeiros += 1;
        if (s !== c) divergencias.push(`${rotulo} / ${String(m)}: servidor ${s}, cliente ${c}`);
      }
    }
    assert.deepStrictEqual(divergencias, []);
    assert.ok(verdadeiros > 20, `a matriz tem casos verdadeiros (${verdadeiros}) — senao a igualdade passaria com as duas sempre falsas`);
  });

  test('[RN-359.07] o administrador do sistema sozinho NAO configura (servidor e copia), o super e o admin do modulo sim', () => {
    const roleAdmin = { id: 5, role: 'admin' };
    assert.strictEqual(cliente.podeConfigurarModulo(roleAdmin, 'almoxarifado'), false);
    assert.strictEqual(cliente.podeConfigurarModulo({ id: 2, is_superadmin: 1 }, 'almoxarifado'), true);
    assert.strictEqual(cliente.podeConfigurarModulo({ id: 7, admin_modulos: '["compras"]' }, 'compras'), true);
  });

  test('[B1777, congelado] o canConfigureModule do CLIENTE continua aceitando o administrador do sistema (menu, Propostas, telas 125/126)', () => {
    assert.strictEqual(cliente.canConfigureModule({ id: 5, role: 'admin' }, 'almoxarifado'), true,
      'alguem alinhou o canConfigureModule do cliente: atualize a B147 do Compras e a B1777 e decida o menu e as telas 125/126');
    assert.strictEqual(servidor.canConfigureModule({ id: 5, role: 'admin' }, 'almoxarifado'), false,
      'alguem alargou o servidor: atualize a B808, a B147 e a B1777');
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})();
