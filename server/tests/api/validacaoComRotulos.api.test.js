/**
 * Continuacao 2 (Etapa 380, item 1, RN-380.01/02) — as recusas do `validate(schema)` (Almoxarifado e Compras) dizem o campo como a
 * tela mostra e em portugues.
 *
 * Antes: "Dados inválidos — Quantidade (item 1): ..." e, sem frase propria no schema, a do Zod em ingles ("Invalid input: expected
 * number, received string"). Agora: "Dados inválidos — Quantidade (item 1): ..." e "valor inválido (deve ser um número)".
 *
 * Os textos esperados estao ESCRITOS aqui, nunca montados com o proprio `rotuloDoCampo` (licao da T6 da Etapa 379: o teste que
 * monta o esperado com o mesmo mapa passa com o mapa sabotado).
 *
 * Executar: cd server && node tests/api/validacaoComRotulos.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { z } = require('zod');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const { formatZodError } = require('../../services/almoxarifado/validation');

let passed = 0; let failed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ')}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 380', role: 'admin', is_superadmin: 1, email: 'a380@t.com' };
const erroDe = (schema, corpo) => formatZodError(schema.safeParse(corpo).error);

(async () => {
  console.log('\n=== Etapa 380 (item 1): recusas de validacao com o nome do campo ===\n');

  // ── RN-380.01 — o campo pelo nome da tela ──────────────────────────────────────────────────────────────────────────────
  await test('[RN-380.01] itens.0.quantidade -> "Quantidade (item 1)"; a frase do schema passa inteira', () => {
    const S = z.object({ itens: z.array(z.object({ quantidade: z.number().gt(0, 'quantidade deve ser maior que zero') })) });
    assert.strictEqual(erroDe(S, { itens: [{ quantidade: 1 }, { quantidade: 0 }] }),
      'Quantidade (item 2): quantidade deve ser maior que zero');
  });
  await test('[RN-380.01] fornecedor_id -> "Fornecedor"; data_cotacao -> "Data da cotação"; status -> "Situação"', () => {
    const S = z.object({
      fornecedor_id: z.number({ error: 'fornecedor obrigatório' }),
      data_cotacao: z.string().regex(/^\d{4}$/, 'data inválida'),
      status: z.enum(['A', 'B'], { error: 'situação inválida' }),
    });
    assert.strictEqual(erroDe(S, { data_cotacao: 'x', status: 'C' }),
      'Fornecedor: fornecedor obrigatório; Data da cotação: data inválida; Situação: situação inválida');
  });
  await test('[RN-380.01] campo fora do mapa: sem "_id", sem sublinhado, com acento -> "Localização origem"', () => {
    const S = z.object({ localizacao_origem_xyz_id: z.number({ error: 'obrigatória' }), observacoes: z.string({ error: 'texto' }) });
    assert.strictEqual(erroDe(S, { observacoes: 1 }), 'Localização origem xyz: obrigatória; Observações: texto');
  });
  await test('[RN-380.01] a posição inteira e a lista dentro da lista: "Item 1" e "Número (série 3, item 1)"', () => {
    const S = z.object({ itens: z.array(z.object({ series: z.array(z.object({ numero: z.string({ error: 'falta' }) })) }, { error: 'item ruim' })) });
    assert.strictEqual(erroDe(S, { itens: ['x'] }), 'Item 1: item ruim');
    assert.strictEqual(erroDe(S, { itens: [{ series: [{ numero: 'a' }, { numero: 'b' }, {}] }] }), 'Número (série 3, item 1): falta');
  });
  await test('[RN-380.01] erro do objeto inteiro (caminho vazio) -> só a frase', () => {
    const S = z.object({ a: z.number().optional() }).refine(() => false, 'preencha um dos dois');
    assert.strictEqual(erroDe(S, {}), 'preencha um dos dois');
  });

  // ── RN-380.02 — a frase padrão do Zod em português ──────────────────────────────────────────────────────────────────────
  await test('[RN-380.02] frases padrão do Zod traduzidas pelo código (tipo, obrigatório, mínimo, máximo, opção, inteiro)', () => {
    const S = z.object({
      a: z.number(), b: z.number().int().positive(), c: z.string().min(1), d: z.enum(['NOTA', 'PEDIDO']),
      e: z.array(z.number()).min(1), f: z.number().min(0).max(100), g: z.string().max(3), h: z.string(),
    });
    assert.strictEqual(erroDe(S, { a: '1', b: 1.5, c: '', d: 'X', e: [], f: 200, g: 'abcd' }), [
      'A: valor inválido (deve ser um número)',
      'B: valor inválido (deve ser um número inteiro)',
      'C: não pode ficar em branco',
      'D: valor inválido (use Nota, Pedido)',
      'E: inclua pelo menos um',
      'F: deve ser no máximo 100',
      'G: deve ter no máximo 3 caracteres',
      'H: campo obrigatório',
    ].join('; '));
    assert.strictEqual(erroDe(z.object({ q: z.number().positive() }), { q: 0 }), 'Q: deve ser maior que 0');
    assert.strictEqual(erroDe(z.object({ q: z.number().min(0.5) }), { q: 0 }), 'Q: deve ser no mínimo 0,5');
  });

  // ── Continuacao 3 (Etapa 381, item 2, B1917) — as opcoes pelo nome, e o lote de dois jeitos ───────────────────────────
  await test('[RN-381.03] a lista de opções do Zod sai legível: sem sublinhado, com acento, sigla de uma letra intacta', () => {
    const S = z.object({ t: z.enum(['ORDEM_PRODUCAO', 'INSTALACAO_EXTERNA', 'ASSISTENCIA_TECNICA', 'MANUTENCAO']), c: z.enum(['A', 'B', 'C']), p: z.enum(['PECA', 'SOBRA']) });
    assert.strictEqual(erroDe(S, { t: 'X', c: 'D', p: 'Y' }), [
      'T: valor inválido (use Ordem produção, Instalação externa, Assistência técnica, Manutenção)',
      'C: valor inválido (use A, B, C)',
      'P: valor inválido (use Peça, Sobra)',
    ].join('; '));
  });
  await test('[RN-381.04] o número do lote e o lote escolhido não saem os dois "Lote": lote -> "Código do lote", lote_id -> "Lote"', () => {
    const S = z.object({ lote: z.string().optional(), lote_id: z.number().int().positive().optional() });
    assert.strictEqual(erroDe(S, { lote: 5, lote_id: 'x' }), 'Código do lote: valor inválido (deve ser um texto); Lote: valor inválido (deve ser um número)');
  });
  await test('[RN-381.03] as frases próprias do Almoxarifado e do Compras dizem as opções como a tela', () => {
    const SA = require('../../services/almoxarifado/schemas');
    const SC = require('../../services/compras/schemas');
    assert.strictEqual(SA.TIPO_RECEBIMENTO_INVALIDO, 'forma de recebimento inválida (use Somente pela Nota Fiscal ou Por Pedido de Compra)');
    assert.strictEqual(SC.STATUS_PEDIDO_INVALIDO, 'situação do pedido inválida (use Pendente, Aprovado, Rejeitado, Em Análise, Enviado, Recebido ou Cancelado)');
    assert.strictEqual(SC.STATUS_FORNECEDOR_INVALIDO, 'situação do fornecedor inválida (use Ativo ou Inativo)');
    assert.strictEqual(SC.STATUS_COTACAO_INVALIDO, 'situação da cotação inválida (use Em Análise, Aprovado, Rejeitado ou Cancelado)');
  });

  // ── Pela rota real (o `validate` montado nas rotas) ─────────────────────────────────────────────────────────────────────
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const m = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
    VALUES ('V380', 'V380', 'UN', 5, 1)`)).lastID;
  await test('[RN-380.01/02] POST /api/almoxarifado/movimentacoes com lote_id "12" -> 400 "Lote: valor inválido (deve ser um número)"', async () => {
    const r = await request(app).post('/api/almoxarifado/movimentacoes')
      .send({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo: 'x', lote_id: '12' });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Dados inválidos — Lote: valor inválido (deve ser um número)');
  });

  await test('[RN-381.03] situação do lote fora da lista: as opções como a tela de Lotes (o perfil: perfisUsuario.api.test.js)', async () => {
    const lotService = require('../../services/almoxarifado/lotService');
    await assert.rejects(() => lotService.mudarStatusLote(db, ADMIN, 1, 'VENCIDO', 'x'),
      (e) => { assert.strictEqual(e.message, 'Situação do lote inválida. Use Ativo, Bloqueado ou Reprovado.'); return true; });
  });

  // ── Etapa 382 (B1919) — as recusas que citavam o nome de uma coluna ─────────────────────────────────────────────────────
  await test('[RN-382.01] requisição: material do item 1 vazio -> "Material (item 1): campo obrigatório" (era "material_id é obrigatório")', () => {
    const { ItemRequisicaoSchema } = require('../../services/almoxarifado/schemas');
    assert.strictEqual(erroDe(z.object({ itens: z.array(ItemRequisicaoSchema) }), { itens: [{ material_id: 0, quantidade: 1 }] }),
      'Material (item 1): campo obrigatório');
  });
  await test('[RN-382.01] calibração com as datas em branco -> "Data da calibração" e "Data de validade": campo obrigatório', () => {
    const { CalibracaoSchema } = require('../../services/almoxarifado/schemas');
    assert.strictEqual(erroDe(CalibracaoSchema, { data_calibracao: '', data_validade: '' }),
      'Data da calibração: campo obrigatório; Data de validade: campo obrigatório');
  });
  await test('[RN-382.01] pedido de compra: desconto, frete, peso, NCM e IPI sem o nome da coluna na frase', () => {
    const { PedidoCompraCreateSchema } = require('../../services/compras/schemas');
    const item = { material_id: 1, quantidade: 1, valor_unitario: 1 };
    assert.strictEqual(erroDe(PedidoCompraCreateSchema, { fornecedor_id: 1, itens: [item], total_desconto: -1, valor_frete: -2 }),
      'Valor do frete: não pode ser negativo; Desconto: não pode ser negativo');
    assert.strictEqual(erroDe(PedidoCompraCreateSchema, { fornecedor_id: 1, itens: [{ ...item, peso_unitario: -1, ncm: '12345678901', ipi_percentual: 101 }] }),
      'Percentual de IPI (item 1): deve estar entre 0 e 100; NCM (item 1): deve ter no máximo 10 caracteres; Peso unitário (item 1): não pode ser negativo');
  });
  await test('[RN-382.01] lote criado pela entrada sem material ou sem código: o campo como a tela', async () => {
    const lotService = require('../../services/almoxarifado/lotService');
    await assert.rejects(() => lotService.criarOuObterLote(db, ADMIN, { codigo: 'L1' }),
      (e) => { assert.strictEqual(e.message, 'Material: campo obrigatório para criar o lote'); return true; });
    await assert.rejects(() => lotService.criarOuObterLote(db, ADMIN, { material_id: 1, codigo: '  ' }),
      (e) => { assert.strictEqual(e.message, 'Código do lote: campo obrigatório'); return true; });
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
