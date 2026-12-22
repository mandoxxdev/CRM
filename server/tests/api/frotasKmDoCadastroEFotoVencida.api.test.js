/**
 * Frota Etapa 11 — o km do cadastro nao volta (C15) e a foto vencida abre (C17).
 *
 *   RN-F11.01  sem `leituras_lidas`, o PUT de veiculo grava o corpo como antes (chave parcial: so o campo presente ganha a regra)
 *   RN-F11.02  campo nao mexido (enviado == lido, ou vazio) nao e gravado: o km que o motorista lancou fica
 *   RN-F11.03  mexido sobre o mesmo numero grava (inclusive para baixo — a correcao do C16)
 *   RN-F11.04  mexido sobre numero que mudou -> 409 LEITURA_MUDOU, nada gravado
 *   RN-F11.05  mexido igual ao gravado -> 200
 *   RN-F11.06  a conferencia vai no UPDATE: lancamento no meio (gancho) nao e apagado -> 409
 *   RN-F11.07  leituras_lidas torto -> 400
 *   RN-F11.08  nao e autorizacao: Consulta e Motorista continuam 403
 *   RN-F11.10  GET /anexos/:id/url: endereco novo no escopo de quem ve a lista; fora dele 404
 *   Integracao (T5): portal -> cadastro -> 409 -> salva de novo; foto com a URL da lista vencida e a da rota nova
 *
 * Plano: docs/superpowers/plans/2026-11-30-frotas-etapa11-km-do-cadastro-e-foto-vencida.md
 * Executar: cd server && node tests/api/frotasKmDoCadastroEFotoVencida.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA, MOTORISTA2, CONSULTA } = require('../helpers/frotasTestApp');
const { dbGet, dbRun } = require('../../services/frotas/db');
const frotasService = require('../../services/frotas/frotasService');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const MSG_KM = (n) => `O KM atual deste veículo mudou para ${n} km enquanto o cadastro estava aberto. Confira o número e salve de novo.`;
const MSG_HOR = (n) => `O horímetro atual deste veículo mudou para ${n} h enquanto o cadastro estava aberto. Confira o número e salve de novo.`;
const MSG_LIDAS = 'Leituras lidas inválidas';
const SEM_VINCULO = { id: 99, nome: 'Sem Vinculo', role: 'usuario' };

const preencher = (cabeca, n = 64) => Buffer.concat([cabeca, Buffer.alloc(n, 7)]);
const JPEG = preencher(Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46]));

function binario(res, cb) {
  res.setEncoding('binary');
  let d = '';
  res.on('data', (c) => { d += c; });
  res.on('end', () => cb(null, Buffer.from(d, 'binary')));
}

/** Gestor, um carro (km 1800), uma maquina (horimetro 120) e a Ana (MOTORISTA) e o Bruno (MOTORISTA2) ligados. */
async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const ana = ctx.como(MOTORISTA);
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'KMC0001', km_atual: 1800, cor: 'branco' })).body;
  const maq = (await gestor('post', '/api/frotas/veiculos', {
    placa: 'MAQ0011', tipo_medicao: 'horimetro', horimetro_atual: 120, km_atual: 0,
  })).body;
  await gestor('post', '/api/frotas/motoristas', { nome: 'Ana', usuario_id: 2 });
  await gestor('post', '/api/frotas/motoristas', { nome: 'Bruno', usuario_id: 4 });
  const veic = (id) => dbGet(ctx.db, 'SELECT km_atual, horimetro_atual, cor FROM frotas_veiculos WHERE id = ?', [id]);
  // "abrir o cadastro" = a linha da lista, como o FrotasEntityPage faz
  const lerDaLista = async (id) => (await gestor('get', '/api/frotas/veiculos')).body.find((x) => x.id === id);
  // Etapa 380 (RN-380.05): o salto grande (18.000 num carro de 1.800) passou a perguntar no portal; aqui o motorista CONFIRMA, que e
  // justamente o caso do C16 (o numero errado confirmado vira o km do veiculo e o gestor corrige no cadastro).
  const lancarKm = async (km) => {
    const r = await ana('post', '/api/frotas/portal/abastecimentos', { veiculo_id: car.id, km, litros: 30, confirmar_km_menor: true });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  const lancarHoras = async (horimetro) => {
    const r = await ana('post', '/api/frotas/portal/abastecimentos', { veiculo_id: maq.id, horimetro, litros: 30, confirmar_km_menor: true });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  /** O corpo que a tela manda: o formulario inteiro (o lido) + as mudancas + leituras_lidas do que leu. */
  const corpo = (lido, mudancas = {}, comLidas = true) => ({
    ...lido, ...mudancas,
    ...(comLidas ? { leituras_lidas: { km_atual: lido.km_atual, horimetro_atual: lido.horimetro_atual } } : {}),
  });
  return { ctx, gestor, ana, car, maq, veic, lerDaLista, lancarKm, lancarHoras, corpo };
}

// ── C15 ──────────────────────────────────────────────────────────────────────

test('RN-F11.01 sem leituras_lidas: o de hoje (o km do formulario volta por cima do do motorista)', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  await lancarKm(2500);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { cor: 'azul' }, false));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic(car.id)).km_atual, 1800, 'sem a chave nada muda (API antiga)');
});

test('RN-F11.02 campo nao mexido nao e gravado: motorista lanca 2500 com o cadastro aberto, salvar a cor mantem 2500', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  await lancarKm(2500);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { cor: 'azul' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const v = await veic(car.id);
  assert.strictEqual(v.km_atual, 2500, 'o km do motorista fica');
  assert.strictEqual(v.cor, 'azul', 'o resto do cadastro grava');
  assert.strictEqual(r.body.km_atual, 2500, 'a resposta traz o gravado');
});

test('RN-F11.02 o mesmo para o horimetro da maquina; e o lido como texto ("120") compara como numero', async () => {
  const { gestor, maq, veic, lerDaLista, lancarHoras } = await montar();
  const lido = await lerDaLista(maq.id);
  await lancarHoras(131.5);
  const r = await gestor('put', `/api/frotas/veiculos/${maq.id}`, {
    ...lido, horimetro_atual: '120', cor: 'amarelo', leituras_lidas: { km_atual: '0', horimetro_atual: '120' },
  });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic(maq.id)).horimetro_atual, 131.5);
});

test('RN-F11.02 campo vazio ou ausente no corpo tambem nao grava (o de hoje)', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm } = await montar();
  const lido = await lerDaLista(car.id);
  await lancarKm(2500);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, { ...lido, km_atual: null, leituras_lidas: { km_atual: 1800 } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic(car.id)).km_atual, 2500);
});

test('RN-F11.03 mexido sobre o mesmo numero grava, inclusive para baixo (a correcao do C16)', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm, corpo } = await montar();
  await lancarKm(18000); // o numero errado para cima (C16)
  const lido = await lerDaLista(car.id);
  assert.strictEqual(lido.km_atual, 18000);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: '1800' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic(car.id)).km_atual, 1800);
});

test('RN-F11.04 mexido sobre numero que mudou -> 409 literal com leituras_atuais, nada gravado (nem a cor)', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  await lancarKm(2500);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: 1900, cor: 'azul' }));
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.deepStrictEqual(r.body, {
    error: MSG_KM('2.500'), code: 'LEITURA_MUDOU', leituras_atuais: { km_atual: 2500, horimetro_atual: 0, status: 'ativo' }, // Frota Etapa 13 (RN-F13.04): + status
  });
  const v = await veic(car.id);
  assert.strictEqual(v.km_atual, 2500);
  assert.strictEqual(v.cor, 'branco', 'nada gravado');
});

test('RN-F11.04 horimetro: mensagem em horas com virgula; os dois mudados -> a do km', async () => {
  const { gestor, ctx, maq, veic, lerDaLista, lancarHoras, corpo } = await montar();
  const lido = await lerDaLista(maq.id);
  await lancarHoras(1234.5);
  const r = await gestor('put', `/api/frotas/veiculos/${maq.id}`, corpo(lido, { horimetro_atual: 125 }));
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, MSG_HOR('1.234,5'));
  assert.strictEqual(r.body.code, 'LEITURA_MUDOU');
  assert.strictEqual((await veic(maq.id)).horimetro_atual, 1234.5);
  // os dois mudados por fora e os dois mexidos
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET km_atual = 50 WHERE id = ?', [maq.id]);
  const r2 = await gestor('put', `/api/frotas/veiculos/${maq.id}`, corpo(lido, { horimetro_atual: 125, km_atual: 10 }));
  assert.strictEqual(r2.status, 409);
  assert.strictEqual(r2.body.error, MSG_KM('50'));
  assert.deepStrictEqual(r2.body.leituras_atuais, { km_atual: 50, horimetro_atual: 1234.5, status: 'ativo' }); // Frota Etapa 13: + status
});

test('RN-F11.04 depois do 409, salvar de novo com o lido novo (leituras_atuais) grava o numero do gestor', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  await lancarKm(2500);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: 1900 }));
  assert.strictEqual(r.status, 409);
  const de2 = await gestor('put', `/api/frotas/veiculos/${car.id}`, {
    ...lido, km_atual: 1900, leituras_lidas: r.body.leituras_atuais,
  });
  assert.strictEqual(de2.status, 200, JSON.stringify(de2.body));
  assert.strictEqual((await veic(car.id)).km_atual, 1900, 'o gestor conferiu e quis 1900');
});

test('RN-F11.05 mexido igual ao gravado (o gestor digitou o mesmo que o motorista) -> 200', async () => {
  const { gestor, car, veic, lerDaLista, lancarKm, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  await lancarKm(2500);
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: '2500', cor: 'azul' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const v = await veic(car.id);
  assert.strictEqual(v.km_atual, 2500);
  assert.strictEqual(v.cor, 'azul');
});

test('RN-F11.01 chave parcial: so o campo presente em leituras_lidas ganha a regra', async () => {
  const { gestor, ctx, maq, veic, lerDaLista, lancarHoras } = await montar();
  const lido = await lerDaLista(maq.id);
  await lancarHoras(200);
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET km_atual = 77 WHERE id = ?', [maq.id]);
  // so o horimetro no lido: o km (0 no formulario) segue o de hoje e grava; o horimetro nao mexido fica
  const r = await gestor('put', `/api/frotas/veiculos/${maq.id}`, { ...lido, leituras_lidas: { horimetro_atual: 120 } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const v = await veic(maq.id);
  assert.strictEqual(v.horimetro_atual, 200);
  assert.strictEqual(v.km_atual, 0, 'km sem lido: o de hoje');
});

test('RN-F11.06 lancamento entre a leitura do servico e o UPDATE nao e apagado: 409, o km do motorista fica', async () => {
  const { gestor, ctx, car, veic, lerDaLista, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  frotasService._ganchos.antesDoUpdateVeiculo = async () => {
    frotasService._ganchos.antesDoUpdateVeiculo = null;
    await frotasService.updateKmVeiculoSeMaior(ctx.db, car.id, 2600);
  };
  try {
    const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: 1900, cor: 'azul' }));
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, MSG_KM('2.600'));
    const v = await veic(car.id);
    assert.strictEqual(v.km_atual, 2600);
    assert.strictEqual(v.cor, 'branco', 'nada gravado');
  } finally { frotasService._ganchos.antesDoUpdateVeiculo = null; }
});

test('RN-F11.06 campo nao mexido com lancamento no meio: 200 e o km do meio fica (a coluna nao e reescrita)', async () => {
  const { gestor, ctx, car, veic, lerDaLista, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  frotasService._ganchos.antesDoUpdateVeiculo = async () => {
    frotasService._ganchos.antesDoUpdateVeiculo = null;
    await frotasService.updateKmVeiculoSeMaior(ctx.db, car.id, 2600);
  };
  try {
    const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { cor: 'azul' }));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const v = await veic(car.id);
    assert.strictEqual(v.km_atual, 2600);
    assert.strictEqual(v.cor, 'azul');
  } finally { frotasService._ganchos.antesDoUpdateVeiculo = null; }
});

test('RN-F11.07 leituras_lidas torto -> 400 literal, nada gravado; chave desconhecida ignorada', async () => {
  const { gestor, car, veic, lerDaLista } = await montar();
  const lido = await lerDaLista(car.id);
  for (const torto of [[1800], 'x', 5, null, { km_atual: 'abc' }, { horimetro_atual: {} }]) {
    const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, { ...lido, cor: 'azul', leituras_lidas: torto });
    assert.strictEqual(r.status, 400, `${JSON.stringify(torto)} -> ${r.status}`);
    assert.strictEqual(r.body.error, MSG_LIDAS);
  }
  assert.strictEqual((await veic(car.id)).cor, 'branco');
  const ok = await gestor('put', `/api/frotas/veiculos/${car.id}`, { ...lido, cor: 'azul', leituras_lidas: { outra: 1, km_atual: '' } });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
});

test('RN-F11.08 nao e autorizacao: Consulta e Motorista continuam 403 com leituras_lidas', async () => {
  const { ctx, car, veic, lerDaLista, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  for (const quem of [CONSULTA, MOTORISTA]) {
    const r = await ctx.como(quem)('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: 1, cor: 'x' }));
    assert.strictEqual(r.status, 403, JSON.stringify(r.body));
  }
  assert.strictEqual((await veic(car.id)).km_atual, 1800);
});

// ── C17 ──────────────────────────────────────────────────────────────────────

async function montarFotos() {
  const m = await montar();
  const itens = Object.fromEntries((await m.gestor('get', '/api/frotas/portal/inicio')).body.itens.map((i) => [i.chave, 'OK']));
  const insp = async (quem) => {
    const r = await m.ctx.como(quem)('post', '/api/frotas/portal/registros', { tipo: 'inspecao', veiculo_id: m.car.id, km: 1800, itens });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.registro;
  };
  const regAna = await insp(MOTORISTA);
  const regBruno = await insp(MOTORISTA2);
  const foto = async (quem, entidade, id) => {
    const r = await m.ctx.como(quem)('post', '/api/frotas/anexos').field('entidade', entidade).field('entidade_id', String(id))
      .attach('foto', JPEG, { filename: 'f.jpg', contentType: 'image/jpeg' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const fAna = await foto(MOTORISTA, 'registro', regAna.id);
  const fBruno = await foto(MOTORISTA2, 'registro', regBruno.id);
  const baixar = (url) => m.ctx.como(null)('get', url).buffer(true).parse(binario);
  return { ...m, regAna, regBruno, fAna, fBruno, foto, baixar };
}

const URL_ASSINADA = /^\/api\/uploads\/frotas-anexos\/frota-[0-9a-f]{24}\.jpg\?exp=\d+&sig=[0-9a-f]{32}$/;

test('RN-F11.10 gestor e Consulta pedem o endereco novo de qualquer foto; a Ana, da dela', async () => {
  const { ctx, fAna, fBruno, baixar } = await montarFotos();
  for (const [quem, f] of [[ADMIN, fAna], [ADMIN, fBruno], [CONSULTA, fBruno], [MOTORISTA, fAna]]) {
    const r = await ctx.como(quem)('get', `/api/frotas/anexos/${f.id}/url`);
    assert.strictEqual(r.status, 200, `${quem.nome} foto ${f.id}: ${JSON.stringify(r.body)}`);
    assert.deepStrictEqual(Object.keys(r.body).sort(), ['id', 'url']);
    assert.strictEqual(r.body.id, f.id);
    assert.match(r.body.url, URL_ASSINADA);
    assert.strictEqual(r.body.url.split('?')[0], f.url.split('?')[0], 'o mesmo arquivo');
    const b = await baixar(r.body.url);
    assert.strictEqual(b.status, 200);
    assert.ok(Buffer.compare(b.body, JPEG) === 0, 'os mesmos bytes');
  }
});

test('RN-F11.10 fora do escopo ou torto -> 404 "Foto nao encontrada" (nunca 403 nem 500)', async () => {
  const { ctx, gestor, fBruno, fAna, regAna } = await montarFotos();
  const casos = [
    [MOTORISTA, fBruno.id, 'foto do Bruno para a Ana'],
    [MOTORISTA2, fAna.id, 'foto da Ana para o Bruno'],
    [SEM_VINCULO, fAna.id, 'motorista sem vinculo'],
    [ADMIN, 999999, 'inexistente'],
    [ADMIN, 'abc', 'id torto'],
    [ADMIN, '1e3', 'id em notacao'],
    [ADMIN, '-1', 'negativo'],
  ];
  for (const [quem, id, rotulo] of casos) {
    const r = await ctx.como(quem)('get', `/api/frotas/anexos/${id}/url`);
    assert.strictEqual(r.status, 404, `${rotulo}: ${r.status} ${JSON.stringify(r.body)}`);
    assert.deepStrictEqual(r.body, { error: 'Foto não encontrada' }, rotulo);
  }
  // lancamento sumido por baixo (a linha da foto ficou orfa): 404
  await dbRun(ctx.db, 'DELETE FROM frotas_checklists WHERE id = ?', [regAna.id]);
  const orfa = await gestor('get', `/api/frotas/anexos/${fAna.id}/url`);
  assert.strictEqual(orfa.status, 404);
  // sem login: 401
  assert.strictEqual((await ctx.como(null)('get', `/api/frotas/anexos/${fAna.id}/url`)).status, 401);
});

test('RN-F11.10 abastecimento: a foto do cupom segue o mesmo escopo', async () => {
  const { ctx, car, foto } = await montarFotos();
  const ab = await ctx.como(MOTORISTA)('post', '/api/frotas/portal/abastecimentos', { veiculo_id: car.id, km: 1900, litros: 20 });
  const f = await foto(MOTORISTA, 'abastecimento', ab.body.id);
  assert.strictEqual((await ctx.como(MOTORISTA)('get', `/api/frotas/anexos/${f.id}/url`)).status, 200);
  assert.strictEqual((await ctx.como(MOTORISTA2)('get', `/api/frotas/anexos/${f.id}/url`)).status, 404);
});

// ── T5: integracao ───────────────────────────────────────────────────────────

test('T5(a) pela rota: gestor le, motorista lanca saida pelo portal, gestor salva -> 200 com o km do motorista; o portal le o mesmo', async () => {
  const { gestor, ana, car, veic, lerDaLista, corpo } = await montar();
  const lido = await lerDaLista(car.id);
  const itens = Object.fromEntries((await gestor('get', '/api/frotas/portal/inicio')).body.itens.map((i) => [i.chave, 'OK']));
  const s = await ana('post', '/api/frotas/portal/registros', { tipo: 'saida', veiculo_id: car.id, km: 2100, itens, destino: 'Obra' });
  assert.strictEqual(s.status, 201, JSON.stringify(s.body));
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { cor: 'azul' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic(car.id)).km_atual, 2100);
  const inicio = (await ana('get', '/api/frotas/portal/inicio')).body;
  assert.strictEqual(inicio.veiculos.find((v) => v.id === car.id).km_atual, 2100, 'o "ultimo registrado" do portal');
  // mexeu sobre o numero velho -> 409; com o lido novo -> 200
  const m = await gestor('put', `/api/frotas/veiculos/${car.id}`, corpo(lido, { km_atual: 2000 }));
  assert.strictEqual(m.status, 409);
  assert.strictEqual(m.body.error, MSG_KM('2.100'));
  const ok = await gestor('put', `/api/frotas/veiculos/${car.id}`, { ...lido, km_atual: 2000, leituras_lidas: m.body.leituras_atuais });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual((await veic(car.id)).km_atual, 2000);
});

test('T5(b) foto: a URL da lista vencida (3 h depois) da 404; a da rota nova abre os mesmos bytes', async () => {
  const { ctx, gestor, baixar } = await montarFotos();
  const lista = (await gestor('get', '/api/frotas/checklists')).body;
  const daLista = lista.flatMap((l) => l.anexos || [])[0];
  assert.ok(daLista && daLista.url, 'a lista traz a foto');
  assert.strictEqual((await baixar(daLista.url)).status, 200, 'controle: abre agora');
  const agora = Date.now;
  Date.now = () => agora() + 3 * 60 * 60 * 1000;
  try {
    assert.strictEqual((await baixar(daLista.url)).status, 404, 'a URL da lista venceu (C17)');
    const nova = await gestor('get', `/api/frotas/anexos/${daLista.id}/url`);
    assert.strictEqual(nova.status, 200);
    const b = await baixar(nova.body.url);
    assert.strictEqual(b.status, 200);
    assert.ok(Buffer.compare(b.body, JPEG) === 0);
  } finally { Date.now = agora; }
});

(async () => {
  console.log('\nFrota Etapa 11 — km do cadastro (C15) e foto vencida (C17)\n');
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.stack || e.message}`); }
  }
  console.log(`\nResultado: ${passed} passou, ${failed} falhou\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
