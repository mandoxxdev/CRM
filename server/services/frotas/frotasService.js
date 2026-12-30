/**
 * Serviços do módulo Frotas — GMP Industriais
 */

const { dbRun, dbGet, dbAll } = require('./db');
const { hojeLocalISO, modificadorDoFuso, instanteDoBancoNoFuso, dataDoBancoBR } = require('../diaLocal');
const { naFilaDeViagens } = require('./filaDeViagens');
// Etapa 210 (RN-210.05): as buscas das listas acham a letra acentuada em qualquer caixa
const { condicaoDeBusca } = require('../buscaSemCaixa');

const VEICULO_JOIN = `SELECT v.*, t.nome as tipo_nome, t.categoria as tipo_categoria,
  mot.nome as motorista_nome
  FROM frotas_veiculos v
  LEFT JOIN frotas_tipos_veiculo t ON v.tipo_id = t.id
  LEFT JOIN frotas_motoristas mot ON v.motorista_id = mot.id`;

function normalizePlaca(placa) {
  return String(placa || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Etapa 164 (RN-164.05, B1047, C409): os dias de `data` (coluna so de data, 'AAAA-MM-DD') ate o `hoje` de Brasilia, em dias de
 * calendario — independente do TZ do processo. A conta antiga (`new Date('AAAA-MM-DD')` = meia-noite UTC, com `setHours(0)` LOCAL) dava
 * um dia a menos o dia inteiro em TZ=America/Sao_Paulo (o de producao): o vencimento de hoje saia "Vencido ha 1 dia(s)" e critico.
 * Texto que nao comeca por 'AAAA-MM-DD' (legado) cai na conta antiga, com o mesmo resultado de antes.
 */
function diasAte(dateStr, hoje = hojeLocalISO()) {
  if (!dateStr) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr));
  const h = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(hoje));
  if (m && h) {
    // `setUTCFullYear` (nao `Date.UTC`, que le os anos 0-99 como 1900+): o ano 0026 que o navegador grava quando se digita "26" e a data
    // impossivel (2026-02-30 -> 02/03) rolam como o `new Date` da conta antiga rolava (Fase 5 r1: a versao anterior devolvia nulo, e o
    // alerta que o SQL inclui saia sem dias e sem a cor critica). Instante com hora/fuso usa o prefixo AAAA-MM-DD (o mesmo dia do `date()`).
    const dia = (x) => new Date(0).setUTCFullYear(Number(x[1]), Number(x[2]) - 1, Number(x[3]));
    return Math.round((dia(m) - dia(h)) / 86400000);
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d - today) / (1000 * 60 * 60 * 24));
}

/**
 * Etapa 210 (RN-210.05): pela regua sem caixa da 159 — o texto novo e gravado em maiusculas com acento ("SÃO JOÃO") e o `LIKE` do
 * SQLite so ignora a caixa da letra sem acento; o termo vai como veio, em MAIUSCULAS e em minusculas. Sem termo (ou so espacos), nada.
 */
function buildSearchWhere(fields, search) {
  if (!search) return { clause: '', params: [] };
  const busca = condicaoDeBusca(fields, String(search));
  if (!busca.sql) return { clause: '', params: [] };
  return { clause: ` AND ${busca.sql}`, params: busca.params };
}

/**
 * Frota Etapa 3 (RN-F3.08): sobe a leitura do veiculo para a maior num comando so. Antes era ler e depois gravar (dois comandos):
 * dois lancamentos em paralelo liam o mesmo valor e o de leitura MENOR podia gravar por ultimo (o veiculo descia).
 */
async function updateKmVeiculoSeMaior(db, veiculoId, km) {
  if (km == null || Number.isNaN(Number(km))) return;
  await dbRun(db, `UPDATE frotas_veiculos SET km_atual = MAX(COALESCE(km_atual, 0), ?), updated_at = CURRENT_TIMESTAMP
    WHERE id = ?`, [Number(km), veiculoId]);
}

/** Frota Etapa 3 (A10, RN-F3.04/08): o horimetro da maquina — ate aqui sem chamador. */
async function updateHorimetroVeiculoSeMaior(db, veiculoId, horimetro) {
  if (horimetro == null || Number.isNaN(Number(horimetro))) return;
  await dbRun(db, `UPDATE frotas_veiculos SET horimetro_atual = MAX(COALESCE(horimetro_atual, 0), ?), updated_at = CURRENT_TIMESTAMP
    WHERE id = ?`, [Number(horimetro), veiculoId]);
}

/**
 * Frota Etapa 3: horimetro opcional vindo do formulario do gestor ('' / null / ausente -> null). Fase5-R1/R2: texto que nao e numero
 * ("130,5", "abc") virava NaN e gravava NULL — no PUT apagava a leitura gravada; negativo gravava. Agora 400.
 */
function numeroOpcional(v) {
  if (v == null || v === '') return null;
  const textoTorto = typeof v === 'string' && !/^\d+(\.\d+)?$/.test(v.trim()); // a mesma regua do portal (lerKm)
  const n = typeof v === 'boolean' || textoTorto ? NaN : Number(v);
  if (!Number.isFinite(n) || n < 0) {
    const err = new Error('Horímetro inválido');
    err.status = 400;
    throw err;
  }
  return n;
}

const MSG_KM_INVALIDO = 'KM inválido';
const MSG_HORIMETRO_INVALIDO = 'Horímetro inválido';

/**
 * Frota Etapa 12 (E11, RN-F12.01): o km das telas do gestor pela regua do portal e do horimetro — numero finito >= 0 ou texto so com
 * digitos e ponto decimal. Ausente, null e '' -> null (nao informado). O resto -> 400 'KM inválido' (antes "130,5" e "abc" viravam NaN e
 * gravavam NULL; no cadastro do veiculo apagavam o km; negativo gravava). `msg` deixa o cadastro usar a mesma regua no horimetro.
 */
function lerKmDoGestor(v, msg = MSG_KM_INVALIDO) {
  if (v === undefined || v === null || v === '') return null;
  const textoTorto = typeof v === 'string' && !/^\d+(\.\d+)?$/.test(v.trim());
  const n = typeof v === 'boolean' || textoTorto || (typeof v !== 'number' && typeof v !== 'string') ? NaN : Number(v);
  if (!Number.isFinite(n) || n < 0) {
    const err = new Error(msg);
    err.status = 400;
    throw err;
  }
  return n;
}

/**
 * RN-F12.03/04: o km de um PUT. Nao informado -> `undefined` (quem chama decide: manter ou apagar). Igual ao gravado (nao nulo) -> o
 * gravado, sem conferencia: o formulario manda de volta o que leu, e um numero gravado antes da regua (negativo) nao trava a edicao.
 */
function kmDoPut(v, gravado, msg = MSG_KM_INVALIDO) {
  if (v === undefined || v === null || v === '') return undefined;
  if (gravado != null && typeof v !== 'boolean' && typeof v !== 'object' && String(v).trim() !== ''
    && Number(v) === Number(gravado)) return gravado;
  return lerKmDoGestor(v, msg);
}

/**
 * Frota Etapa 8 (RN-F8.15, ajuste 9): marca 0/1 vinda da tela (checkbox manda true/false; select manda '1'/'0'; JSON manda 1/0).
 * `true`, `'1'` e `1` viram 1; qualquer outra coisa, 0. `undefined` e tratado por quem chama (no PUT, ausente mantem).
 */
function bit01(v) {
  return v === true || v === 1 || v === '1' ? 1 : 0;
}

const MSG_CONDUTOR_LONGO = 'Condutor: no máximo 120 caracteres';

/**
 * Frota Etapa 8 (RN-F8.18/20): o condutor (funcionario que dirige o carro liberado) e texto livre, aparado, ate 120. Nao-string, vazio
 * ou so espacos -> null (ausente); quem exige (a saida em carro liberado) decide o 400 'Informe quem vai dirigir (condutor)'.
 */
function lerCondutor(v) {
  if (typeof v !== 'string') return null;
  // Fase 5 (rev. A, achado 5): controle e largura zero fora, espacos internos colapsados (como o nome do destino) — um U+200B sozinho
  // cumpria o "condutor obrigatorio", e uma quebra de linha ia para a planilha. Sem nenhuma letra ou digito = ausente.
  const t = v.replace(/[\u0000-\u001F\u007F​-‍⁠﻿]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || !/[\p{L}\p{N}]/u.test(t)) return null;
  if (t.length > 120) throw erro(400, MSG_CONDUTOR_LONGO);
  return t;
}

// Fase5-R4: ate 6 casas — com 2, um atual de 1800,004 aparecia como 1.800 e contradizia a leitura 1800 recusada
const formatoBR = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 6 });

/** RN-F3.06 / RN-F3.15: retorno de maquina por horimetro abaixo da saida — dura, como a RN-F1.07 do km (portal e gestor). */
function conferirHorimetroDoRetorno(horimetroSaida, horimetroRetorno) {
  if (horimetroSaida != null && horimetroRetorno != null && Number(horimetroRetorno) < Number(horimetroSaida)) {
    const err = new Error(`Horímetro do retorno (${formatoBR.format(Number(horimetroRetorno))} h) menor que o da saída (${
      formatoBR.format(Number(horimetroSaida))} h). Confira o painel.`);
    err.status = 400;
    throw err;
  }
}

// ── Escopo do motorista (Frotas Etapa 1, A6) ─────────────────────────────────

const MSG_NAO_VINCULADO = 'Seu usuário não está ligado a um motorista. Peça ao gestor da frota para fazer o vínculo.';
const MSG_SO_OS_SEUS = 'Você só pode alterar os seus próprios registros';

function erroNaoVinculado() {
  const err = new Error(MSG_NAO_VINCULADO);
  err.status = 409;
  err.code = 'MOTORISTA_NAO_VINCULADO';
  return err;
}

function erroSoOsSeus() {
  const err = new Error(MSG_SO_OS_SEUS);
  err.status = 403;
  return err;
}

/** RN-F1.12: o motorista (ativo) ligado ao usuario, ou null. */
async function motoristaDoUsuario(db, user) {
  if (!user?.id) return null;
  return dbGet(db, 'SELECT * FROM frotas_motoristas WHERE usuario_id = ? AND ativo = 1 ORDER BY id LIMIT 1', [user.id]);
}

/**
 * RN-F1.14/15/19: `null` quando o usuario e ADMIN_FROTA ou CONSULTA (desde a Fase5-1 da Etapa 2; antes: "nao e MOTORISTA") (ve e altera tudo — ou nao ha usuario, chamada interna);
 * senao `{ motoristaId, usuarioId }` (motoristaId nulo = sem vinculo). Antes, o motorista logado listava tudo de todos — inclusive
 * CPF/CNH dos colegas (A6).
 */
async function escopoDoUsuario(db, user) {
  if (!user) return null;
  const { getPerfilFromUser, PERFIS } = require('./permissions');
  // Frotas Etapa 2 (Fase5-1): escopo FECHADO — so ADMIN_FROTA e CONSULTA leem tudo. Antes era "so o MOTORISTA e restrito", e uma
  // linha com valor fora da lista (ex.: 'consulta' minusculo gravado por SQL, como a C2 ensinava) lia CPF/CNH de todos e os
  // documentos com valor, sem poder agir em nada.
  const perfil = getPerfilFromUser(user);
  if (perfil === PERFIS.ADMIN_FROTA || perfil === PERFIS.CONSULTA) return null;
  const m = await motoristaDoUsuario(db, user);
  return { motoristaId: m ? m.id : null, usuarioId: user.id };
}

/** RN-F1.19: para MOTORISTA, o motorista_id e sempre o do vinculo (o do corpo e ignorado); sem vinculo -> 409. */
async function forcarMotoristaDoVinculo(db, user, data) {
  const esc = await escopoDoUsuario(db, user);
  if (!esc) return data;
  if (!esc.motoristaId) throw erroNaoVinculado();
  return { ...data, motorista_id: esc.motoristaId };
}

/** RN-F1.15 + RN-F1.19 no PUT: o registro tem de ser do motorista do vinculo. */
async function conferirDonoPorMotorista(db, user, current, data) {
  const esc = await escopoDoUsuario(db, user);
  if (!esc) return data;
  if (!esc.motoristaId) throw erroNaoVinculado();
  if (Number(current.motorista_id) !== Number(esc.motoristaId)) throw erroSoOsSeus();
  return { ...data, motorista_id: esc.motoristaId };
}

/** F2-5: usuario inexistente/inativo -> 400; ligado a outro motorista ativo -> 409 (RN-F1.12). */
async function conferirUsuarioDoVinculo(db, usuarioId, motoristaId = 0) {
  if (usuarioId == null) return;
  const u = await dbGet(db, 'SELECT id FROM usuarios WHERE id = ? AND ativo = 1', [usuarioId]);
  if (!u) {
    const err = new Error('Usuário não encontrado');
    err.status = 400;
    throw err;
  }
  const outro = await dbGet(db, 'SELECT id, nome FROM frotas_motoristas WHERE usuario_id = ? AND ativo = 1 AND id != ? LIMIT 1',
    [usuarioId, motoristaId || 0]);
  if (outro) {
    const err = new Error(`Este usuário já está ligado ao motorista ${outro.nome}`);
    err.status = 409;
    throw err;
  }
}

/**
 * Fase5-9: a corrida que passou pela conferencia bate no indice unico parcial (idx_frotas_motoristas_usuario_ativo) — vira a 409
 * do contrato, com o nome relido de quem ficou com o usuario.
 */
async function traduzirVinculoDuplicado(db, e, usuarioId, motoristaId = 0) {
  if (!e || e.code !== 'SQLITE_CONSTRAINT' || !/usuario_id|idx_frotas_motoristas_usuario_ativo/.test(String(e.message))) return e;
  const outro = await dbGet(db, 'SELECT nome FROM frotas_motoristas WHERE usuario_id = ? AND ativo = 1 AND id != ? ORDER BY id LIMIT 1',
    [usuarioId, motoristaId || 0]);
  if (!outro) return e;
  const err = new Error(`Este usuário já está ligado ao motorista ${outro.nome}`);
  err.status = 409;
  return err;
}

function normalizarUsuarioId(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : v;
}

/**
 * F2-5: todos os usuarios ativos (sem o filtro de setor de /usuarios/por-modulo), com o motorista ja ligado.
 * Fase5-10: tambem o usuario DESATIVADO que segue ligado a um motorista ativo, com `ativo: false` — sem ele o select da tela
 * mostrava "— nenhum —" para um vinculo que existe. Os demais vem com `ativo: true`.
 */
async function listUsuariosVinculaveis(db) {
  // Frotas Etapa 2 (RN-F2.08): + perfil_frota (o efetivo, pela regua unica) para o aviso do cadastro do motorista
  const { classificarPerfilFrota } = require('./permissions');
  const rows = await dbAll(db, `SELECT u.id, u.nome, u.email, u.ativo, u.role, u.is_superadmin, u.admin_modulos,
      p.perfil AS perfil_explicito, m.id AS motorista_id, m.nome AS motorista_nome
    FROM usuarios u
    LEFT JOIN perfil_frota_usuario p ON p.usuario_id = u.id
    LEFT JOIN frotas_motoristas m ON m.usuario_id = u.id AND m.ativo = 1
    WHERE u.ativo = 1 OR m.id IS NOT NULL
    ORDER BY u.nome, u.id, m.id`);
  const vistos = new Set(); // legado com dois motoristas ativos no mesmo usuario: o primeiro
  return rows.filter((r) => (vistos.has(r.id) ? false : vistos.add(r.id))).map((r) => ({
    id: r.id, nome: r.nome, email: r.email, ativo: Number(r.ativo) === 1,
    motorista: r.motorista_id ? { id: r.motorista_id, nome: r.motorista_nome } : null,
    perfil_frota: classificarPerfilFrota(r, r.perfil_explicito).efetivo,
  }));
}

// ── Meta ─────────────────────────────────────────────────────────────────────

async function getMeta(db) {
  const tipos = await dbAll(db, 'SELECT * FROM frotas_tipos_veiculo WHERE ativo = 1 ORDER BY nome');
  const motoristas = await dbAll(db, "SELECT id, nome FROM frotas_motoristas WHERE ativo = 1 AND status = 'ativo' ORDER BY nome");
  const {
    SETORES_GMP, CENTROS_CUSTO_GMP, STATUS_VEICULO, TIPOS_COMBUSTIVEL, TIPOS_MANUTENCAO, TIPOS_DOCUMENTO, TIPOS_MEDICAO, STATUS_VIAGEM,
    ITENS_CHECKLIST, VISTAS_AVARIA, TIPOS_AVARIA, NIVEIS_COMBUSTIVEL, TIPOS_REGISTRO, ORIGEM_PADRAO,
  } = require('./schema');
  return {
    tipos, motoristas, setores: SETORES_GMP, centrosCusto: CENTROS_CUSTO_GMP,
    // Frota Etapa 8 (RN-F8.16): a origem fixa da saida do portal; a tela do gestor preenche a viagem nova com ela
    origemPadrao: ORIGEM_PADRAO,
    // Frota Etapa 9 (RN-F9.21/22, B94): o endereco da GMP (Configuracoes -> Empresa), lido na hora; '' se nao cadastrado
    origemEndereco: await enderecoDaOrigem(db),
    statusVeiculo: STATUS_VEICULO, combustiveis: TIPOS_COMBUSTIVEL,
    tiposManutencao: TIPOS_MANUTENCAO, tiposDocumento: TIPOS_DOCUMENTO,
    tiposMedicao: TIPOS_MEDICAO, statusViagem: STATUS_VIAGEM,
    // Frotas Etapa 1 (RN-F1.01): os 12 itens do papel e as listas do portal
    itensChecklist: ITENS_CHECKLIST, vistasAvaria: VISTAS_AVARIA, tiposAvaria: TIPOS_AVARIA,
    niveisCombustivel: NIVEIS_COMBUSTIVEL, tiposRegistro: TIPOS_REGISTRO,
  };
}

// ── Veículos ─────────────────────────────────────────────────────────────────

async function listVeiculos(db, { search, status } = {}) {
  let sql = `${VEICULO_JOIN} WHERE v.ativo = 1`;
  const params = [];
  const s = buildSearchWhere(['v.placa', 'v.modelo', 'v.marca', 'v.setor_responsavel'], search);
  sql += s.clause;
  params.push(...s.params);
  if (status) {
    sql += ' AND v.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY v.placa';
  return dbAll(db, sql, params);
}

async function getVeiculo(db, id) {
  return dbGet(db, `${VEICULO_JOIN} WHERE v.id = ?`, [id]);
}

/**
 * Etapa 357 (D12, RN-357.07): o consumo esperado da maquina (L/h). Ausente -> `undefined` (o PUT mantem); null/'' -> null (nao informado,
 * e apaga no PUT); numero > 0 (ou texto so com digitos e ponto) -> numero; o resto -> 400. Diferente do `consumo_medio_esperado` (km/L),
 * que no PUT nao apaga (`!= null ? Number : current`).
 */
const MSG_CONSUMO_LH_INVALIDO = 'Consumo esperado (L/h) inválido';
function lerConsumoLhEsperado(v) {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const textoTorto = typeof v === 'string' && !/^\d+(\.\d+)?$/.test(v.trim());
  const n = typeof v === 'boolean' || textoTorto || (typeof v !== 'number' && typeof v !== 'string') ? NaN : Number(v);
  if (!Number.isFinite(n) || n <= 0) throw erro(400, MSG_CONSUMO_LH_INVALIDO);
  return n;
}

async function createVeiculo(db, userOrData, maybeData) {
  const data = maybeData || userOrData;
  const placa = normalizePlaca(data.placa);
  if (!placa) {
    const err = new Error('Placa é obrigatória');
    err.status = 400;
    throw err;
  }
  const exists = await dbGet(db, 'SELECT id FROM frotas_veiculos WHERE placa = ? AND ativo = 1', [placa]);
  if (exists) {
    const err = new Error('Placa já cadastrada');
    err.status = 409;
    throw err;
  }
  const r = await dbRun(db, `INSERT INTO frotas_veiculos
    (placa, modelo, marca, ano, tipo_id, tipo_texto, status, km_atual, horimetro_atual, tipo_medicao,
     combustivel, consumo_medio_esperado, setor_responsavel, centro_custo, motorista_id,
     cor, chassi, renavam, observacoes, uso_funcionarios, consumo_lh_esperado)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    placa, data.modelo || null, data.marca || null, data.ano || null,
    data.tipo_id || null, data.tipo_texto || null, lerStatusDoVeiculo(data.status) ?? 'ativo', // Frota Etapa 13 (RN-F13.07)
    lerKmDoGestor(data.km_atual) ?? 0, lerKmDoGestor(data.horimetro_atual, MSG_HORIMETRO_INVALIDO) ?? 0, data.tipo_medicao || 'km', // Frota Etapa 12 (RN-F12.02): km e horimetro tortos -> 400
    data.combustivel || 'diesel', data.consumo_medio_esperado != null ? Number(data.consumo_medio_esperado) : null,
    data.setor_responsavel || null, data.centro_custo || null, data.motorista_id || null,
    data.cor || null, data.chassi || null, data.renavam || null, data.observacoes || null,
    bit01(data.uso_funcionarios), // Frota Etapa 8 (RN-F8.15): carro liberado para funcionarios
    lerConsumoLhEsperado(data.consumo_lh_esperado) ?? null, // Etapa 357 (D12, RN-357.07)
  ]);
  return getVeiculo(db, r.lastID);
}

// ── Frota Etapa 11 (C15): o cadastro so grava o km/horimetro que o gestor mexeu ──────────────────────────────────────────────
// RN-F11.01..07. `leituras_lidas` = o que o formulario leu ao abrir a edicao. Campo nao mexido (enviado == lido, ou vazio) nao e
// gravado: o numero que o motorista lancou pelo portal com o cadastro aberto fica (antes o formulario o voltava ao numero velho).
// Mexido sobre o mesmo numero grava (o gestor corrige o C16); mexido sobre numero que mudou recusa (409 LEITURA_MUDOU). A conferencia
// vai no proprio UPDATE (RN-F11.06): lancamento que cai entre a leitura do servico e a gravacao nao e apagado.
const MSG_LEITURAS_LIDAS = 'Leituras lidas inválidas';
const LEITURAS_DO_CADASTRO = [
  { campo: 'km_atual', msg: (n) => `O KM atual deste veículo mudou para ${n} km enquanto o cadastro estava aberto. Confira o número e salve de novo.` },
  { campo: 'horimetro_atual', msg: (n) => `O horímetro atual deste veículo mudou para ${n} h enquanto o cadastro estava aberto. Confira o número e salve de novo.` },
];
/** Gancho de teste (RN-F11.06): roda entre a leitura do veiculo e o UPDATE. Nulo em producao. */
const _ganchos = { antesDoUpdateVeiculo: null };

/** null/'' -> 0 (a regua do COALESCE(km_atual, 0) do motor); numero finito ou texto de digitos -> numero; o resto -> 400. */
function numeroDaLeituraLida(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v.trim());
  throw erro(400, MSG_LEITURAS_LIDAS);
}

/** RN-F11.07: undefined (sem a chave) -> null (o de hoje); objeto -> { campo: numero } so das chaves presentes; o resto -> 400. */
function lerLeiturasLidas(bruto) {
  if (bruto === undefined) return null;
  if (bruto === null || typeof bruto !== 'object' || Array.isArray(bruto)) throw erro(400, MSG_LEITURAS_LIDAS);
  const lidas = {};
  for (const { campo } of LEITURAS_DO_CADASTRO) {
    if (Object.prototype.hasOwnProperty.call(bruto, campo)) lidas[campo] = numeroDaLeituraLida(bruto[campo]);
  }
  // Frota Etapa 13 (RN-F13.01): o Status lido e texto; null/'' = ativo (a regua do COALESCE(status, 'ativo') do portal)
  if (Object.prototype.hasOwnProperty.call(bruto, 'status')) {
    const s = bruto.status;
    if (s != null && typeof s !== 'string') throw erro(400, MSG_LEITURAS_LIDAS);
    lidas.status = (s == null ? '' : s.trim()) || 'ativo';
  }
  return lidas;
}

const leituraGravada = (row, campo) => Number(row?.[campo] ?? 0) || 0;

// ── Frota Etapa 13 (C29): o Status do cadastro pelo mesmo caminho do km (RN-F13.01..08) ────────────────────────────────────────
// Antes o PUT gravava `data.status ?? current.status`: a manutencao em andamento lancada com o cadastro aberto (status 'manutencao')
// voltava a 'ativo' quando o gestor salvava so a cor. O Status e texto: comparacao aparada, NULL/'' gravado = 'ativo'.
const MSG_STATUS_INVALIDO = 'Status inválido';
const NOME_DO_STATUS = { ativo: 'Ativo', manutencao: 'Manutenção', inativo: 'Inativo', vendido: 'Vendido' }; // os do filtro da lista
// Fase 5 (2, 3): aparado — um Status antigo gravado com espacos (o servidor aceitava texto livre) nao trava nem repete o 409
const SQL_STATUS_GRAVADO = "COALESCE(NULLIF(TRIM(status), ''), 'ativo')";
const statusGravado = (row) => (row?.status == null ? '' : String(row.status).trim()) || 'ativo';

/** RN-F13.07: vazio -> null (quem chama decide); texto da lista (aparado) -> ele; o resto -> 400 'Status inválido'. */
function lerStatusDoVeiculo(v) {
  if (v === undefined || v === null || v === '') return null;
  const s = typeof v === 'string' ? v.trim() : null;
  if (!s || !require('./schema').STATUS_VEICULO.includes(s)) throw erro(400, MSG_STATUS_INVALIDO);
  return s;
}

/**
 * O Status de um PUT: { set, params, where, whereParams, conferir } como `planoDasLeituras`. Vazio ou igual ao lido -> a coluna fica
 * (RN-F13.02); igual ao gravado passa sem a regua (RN-F13.07: um Status antigo nao trava o resto); com lido, o mexido vai condicional
 * (RN-F13.03..06); sem lido, o de hoje (RN-F13.08).
 */
function planoDoStatus(data, lidas, current) {
  const manter = { set: ['status=status'], params: [], where: [], whereParams: [], conferir: [] };
  const bruto = data.status;
  if (bruto === undefined || bruto === null || (typeof bruto === 'string' && bruto.trim() === '')) return manter; // so espacos = vazio (Fase 5, 2)
  const temLido = !!lidas && Object.prototype.hasOwnProperty.call(lidas, 'status');
  const texto = typeof bruto === 'string' ? bruto.trim() : null;
  if (temLido && texto === lidas.status) return manter;
  const gravado = statusGravado(current);
  const enviado = texto === gravado ? gravado : lerStatusDoVeiculo(bruto);
  if (!temLido) return enviado === gravado ? manter : { ...manter, set: ['status=?'], params: [enviado] };
  return {
    set: ['status=?'], params: [enviado],
    where: [`${SQL_STATUS_GRAVADO} IN (?, ?)`], whereParams: [lidas.status, enviado],
    conferir: [{ campo: 'status', lido: lidas.status, enviado }],
  };
}

const valorGravado = (row, campo) => (campo === 'status' ? statusGravado(row) : leituraGravada(row, campo));

// A ordem da mensagem quando mais de um campo esta em conflito: km, horimetro, Status (um toast so)
const MENSAGENS_DA_LEITURA = [
  ...LEITURAS_DO_CADASTRO.map((l) => ({ campo: l.campo, msg: (row) => l.msg(formatoBR.format(leituraGravada(row, l.campo))) })),
  {
    campo: 'status',
    msg: (row) => `O status deste veículo mudou para ${NOME_DO_STATUS[statusGravado(row)] || statusGravado(row)} enquanto o cadastro estava aberto. Confira e salve de novo.`,
  },
];

function erroLeituraMudou(row, campos) {
  const primeiro = MENSAGENS_DA_LEITURA.find((l) => campos.includes(l.campo));
  return Object.assign(erro(409, primeiro.msg(row), 'LEITURA_MUDOU'), {
    extra: {
      leituras_atuais: {
        km_atual: leituraGravada(row, 'km_atual'), horimetro_atual: leituraGravada(row, 'horimetro_atual'),
        status: statusGravado(row), // Frota Etapa 13 (RN-F13.04)
      },
    },
  });
}

/**
 * Para cada leitura: { set, params, where, whereParams, conferir }. `conferir` = o campo mexido com lido (o 409 se o gravado nao for nem
 * o lido nem o enviado). Sem lido, o de hoje — mas o vazio mantem a COLUNA (antes regravava o valor lido pelo servico).
 */
function planoDasLeituras(data, lidas, current) {
  const set = []; const params = []; const where = []; const whereParams = []; const conferir = [];
  for (const { campo } of LEITURAS_DO_CADASTRO) {
    const bruto = data[campo];
    const vazio = bruto == null || bruto === '';
    if (vazio) { set.push(`${campo}=${campo}`); continue; }
    // Frota Etapa 12, Fase 5 (1): o nao mexido (igual ao LIDO) nao e gravado e nao passa pela regua — um km antigo negativo, com o
    // motorista lancando no meio, dava 400 num campo que o gestor nem tocou (antes da regua: 200, RN-F11.02)
    if (lidas && Object.prototype.hasOwnProperty.call(lidas, campo) && (typeof bruto === 'number' || typeof bruto === 'string')
      && String(bruto).trim() !== '' && Number(bruto) === lidas[campo]) { set.push(`${campo}=${campo}`); continue; }
    // Frota Etapa 12 (RN-F12.02/03): torto -> 400 (antes NaN gravava NULL e apagava a leitura); igual ao gravado passa
    const enviado = kmDoPut(bruto, current?.[campo], campo === 'horimetro_atual' ? MSG_HORIMETRO_INVALIDO : MSG_KM_INVALIDO);
    if (lidas && Object.prototype.hasOwnProperty.call(lidas, campo)) {
      if (enviado === lidas[campo]) { set.push(`${campo}=${campo}`); continue; } // RN-F11.02
      set.push(`${campo}=?`); params.push(enviado); // RN-F11.03/05, condicional
      where.push(`COALESCE(${campo}, 0) IN (?, ?)`); whereParams.push(lidas[campo], enviado);
      conferir.push({ campo, lido: lidas[campo], enviado });
      continue;
    }
    set.push(`${campo}=?`); params.push(enviado); // RN-F11.01: o de hoje
  }
  return { set, params, where, whereParams, conferir };
}

const camposEmConflito = (row, conferir) => conferir
  .filter(({ campo, lido, enviado }) => { const g = valorGravado(row, campo); return g !== lido && g !== enviado; })
  .map(({ campo }) => campo);

async function updateVeiculo(db, id, data) {
  const lidas = lerLeiturasLidas(data?.leituras_lidas); // RN-F11.07: antes de ler o veiculo
  const current = await getVeiculo(db, id);
  if (!current) {
    const err = new Error('Veículo não encontrado');
    err.status = 404;
    throw err;
  }
  const placa = data.placa != null ? normalizePlaca(data.placa) : current.placa;
  if (placa !== current.placa) {
    const exists = await dbGet(db, 'SELECT id FROM frotas_veiculos WHERE placa = ? AND id != ? AND ativo = 1', [placa, id]);
    if (exists) {
      const err = new Error('Placa já cadastrada');
      err.status = 409;
      throw err;
    }
  }
  const consumoLh = lerConsumoLhEsperado(data.consumo_lh_esperado); // Etapa 357 (RN-357.07): 400 antes de gravar
  // Frota Etapa 11 (C15): km e horimetro pela regra das leituras lidas (RN-F11.01..06)
  const leituras = planoDasLeituras(data, lidas, current);
  // Frota Etapa 13 (C29): o Status pela mesma regra (RN-F13.02..08), depois do 400 do km
  const st = planoDoStatus(data, lidas, current);
  leituras.where.push(...st.where); leituras.whereParams.push(...st.whereParams); leituras.conferir.push(...st.conferir);
  const conflito = camposEmConflito(current, leituras.conferir);
  if (conflito.length) throw erroLeituraMudou(current, conflito); // RN-F11.04
  if (_ganchos.antesDoUpdateVeiculo) await _ganchos.antesDoUpdateVeiculo();
  const r = await dbRun(db, `UPDATE frotas_veiculos SET
    placa=?, modelo=?, marca=?, ano=?, tipo_id=?, tipo_texto=?, ${st.set.join(', ')}, ${leituras.set.join(', ')},
    tipo_medicao=?, combustivel=?, consumo_medio_esperado=?, setor_responsavel=?, centro_custo=?,
    motorista_id=?, cor=?, chassi=?, renavam=?, observacoes=?, uso_funcionarios=?, consumo_lh_esperado=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=?${leituras.where.map((w) => ` AND ${w}`).join('')}`, [
    placa, data.modelo ?? current.modelo, data.marca ?? current.marca, data.ano ?? current.ano,
    data.tipo_id ?? current.tipo_id, data.tipo_texto ?? current.tipo_texto,
    ...st.params, ...leituras.params,
    data.tipo_medicao ?? current.tipo_medicao ?? 'km',
    data.combustivel ?? current.combustivel,
    data.consumo_medio_esperado != null ? Number(data.consumo_medio_esperado) : current.consumo_medio_esperado,
    data.setor_responsavel ?? current.setor_responsavel, data.centro_custo ?? current.centro_custo,
    data.motorista_id ?? current.motorista_id,
    data.cor ?? current.cor, data.chassi ?? current.chassi, data.renavam ?? current.renavam,
    data.observacoes ?? current.observacoes,
    // Frota Etapa 8 (RN-F8.15, ponto 5): ausente mantem; a pagina generica manda sempre 0/1
    data.uso_funcionarios === undefined ? bit01(current.uso_funcionarios) : bit01(data.uso_funcionarios),
    consumoLh === undefined ? (current.consumo_lh_esperado ?? null) : consumoLh, // Etapa 357 (RN-357.07): ausente mantem; null apaga
    id, ...leituras.whereParams,
  ]);
  if (!r.changes) {
    // RN-F11.06: um lancamento mudou a leitura entre a conferencia acima e o UPDATE — nada gravado; o 409 com o numero de agora
    const agora = await getVeiculo(db, id);
    if (!agora) throw erro(404, 'Veículo não encontrado');
    // Fase 5 (1): a mensagem do campo que mudou de verdade; so sem nenhum (mudou e voltou), a do primeiro conferido
    const mudaram = camposEmConflito(agora, leituras.conferir);
    throw erroLeituraMudou(agora, mudaram.length ? mudaram : leituras.conferir.map((c) => c.campo));
  }
  return getVeiculo(db, id);
}

async function deleteVeiculo(db, id) {
  await dbRun(db, 'UPDATE frotas_veiculos SET ativo = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
  return { success: true };
}

// ── Motoristas ───────────────────────────────────────────────────────────────

async function listMotoristas(db, { search, status } = {}, user) {
  let sql = 'SELECT * FROM frotas_motoristas WHERE ativo = 1';
  const params = [];
  // RN-F1.14: o MOTORISTA so ve a si mesmo (CPF/CNH dos colegas ficavam abertos — A6); sem vinculo, lista vazia
  const esc = await escopoDoUsuario(db, user);
  if (esc) {
    if (!esc.motoristaId) return [];
    sql += ' AND id = ?';
    params.push(esc.motoristaId);
  }
  const s = buildSearchWhere(['nome', 'cpf', 'cnh_numero', 'setor'], search);
  sql += s.clause;
  params.push(...s.params);
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  sql += ' ORDER BY nome';
  return dbAll(db, sql, params);
}

async function getMotorista(db, id, user) {
  // F2-2: MOTORISTA pedindo outro -> nulo (a rota responde 404 "Não encontrado")
  const esc = await escopoDoUsuario(db, user);
  if (esc && Number(esc.motoristaId) !== Number(id)) return null;
  return dbGet(db, 'SELECT * FROM frotas_motoristas WHERE id = ? AND ativo = 1', [id]);
}

async function createMotorista(db, userOrData, maybeData) {
  const data = maybeData || userOrData;
  if (!data.nome) {
    const err = new Error('Nome é obrigatório');
    err.status = 400;
    throw err;
  }
  const usuarioId = normalizarUsuarioId(data.usuario_id);
  await conferirUsuarioDoVinculo(db, usuarioId); // RN-F1.12
  const r = await dbRun(db, `INSERT INTO frotas_motoristas
    (nome, cpf, usuario_id, cnh_numero, cnh_categoria, cnh_validade, telefone, email, setor, status, observacoes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [
    data.nome, data.cpf || null, usuarioId, data.cnh_numero || null,
    data.cnh_categoria || null, data.cnh_validade || null, data.telefone || null,
    data.email || null, data.setor || null, data.status || 'ativo', data.observacoes || null,
  ]).catch(async (e) => { throw await traduzirVinculoDuplicado(db, e, usuarioId); }); // Fase5-9
  return getMotorista(db, r.lastID);
}

async function updateMotorista(db, id, data) {
  const current = await getMotorista(db, id);
  if (!current) {
    const err = new Error('Motorista não encontrado');
    err.status = 404;
    throw err;
  }
  // F2-4: `'usuario_id' in data` — null DESVINCULA (o `??` antigo ignorava o null e nao havia como desfazer o vinculo)
  const usuarioId = 'usuario_id' in data ? normalizarUsuarioId(data.usuario_id) : current.usuario_id;
  // Fase5-10: manter o MESMO usuario ja gravado passa mesmo se ele foi desativado (antes, todo salvar dava 400 e nao havia como
  // editar o motorista); so a troca valida existencia/ativo e o vinculo com outro motorista.
  const mudou = 'usuario_id' in data && String(usuarioId ?? '') !== String(current.usuario_id ?? '');
  if (mudou) await conferirUsuarioDoVinculo(db, usuarioId, Number(id));
  await dbRun(db, `UPDATE frotas_motoristas SET
    nome=?, cpf=?, usuario_id=?, cnh_numero=?, cnh_categoria=?, cnh_validade=?,
    telefone=?, email=?, setor=?, status=?, observacoes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`, [
    data.nome ?? current.nome, data.cpf ?? current.cpf, usuarioId,
    data.cnh_numero ?? current.cnh_numero, data.cnh_categoria ?? current.cnh_categoria,
    data.cnh_validade ?? current.cnh_validade, data.telefone ?? current.telefone,
    data.email ?? current.email, data.setor ?? current.setor, data.status ?? current.status,
    data.observacoes ?? current.observacoes, id,
  ]).catch(async (e) => { throw await traduzirVinculoDuplicado(db, e, usuarioId, Number(id)); }); // Fase5-9
  return getMotorista(db, id);
}

async function deleteMotorista(db, id) {
  await dbRun(db, 'UPDATE frotas_motoristas SET ativo = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
  return { success: true };
}

// ── Manutenções ──────────────────────────────────────────────────────────────

async function listManutencoes(db, { search, veiculo_id, tipo, data_inicio, data_fim } = {}, user) {
  const f = filtroDoPeriodo('substr(m.data_manutencao, 1, 10)', lerPeriodo({ data_inicio, data_fim })); // Etapa 376 (RN-376.03)
  let sql = `SELECT m.*, v.placa, v.modelo as veiculo_modelo
    FROM frotas_manutencoes m
    JOIN frotas_veiculos v ON m.veiculo_id = v.id
    WHERE 1=1`;
  const params = [];
  // RN-F1.14: manutencao nao tem motorista — o MOTORISTA ve as que ele mesmo lancou
  const esc = await escopoDoUsuario(db, user);
  if (esc) { sql += ' AND m.usuario_id = ?'; params.push(esc.usuarioId); }
  if (veiculo_id) {
    sql += ' AND m.veiculo_id = ?';
    params.push(veiculo_id);
  }
  if (tipo) {
    sql += ' AND m.tipo = ?';
    params.push(tipo);
  }
  sql += f.sql;
  params.push(...f.params);
  const s = buildSearchWhere(['m.descricao', 'm.oficina', 'v.placa'], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY m.data_manutencao DESC, m.id DESC';
  return dbAll(db, sql, params);
}

// ── Frota Etapa 14: a manutencao em andamento poe o veiculo em manutencao e a ultima a sair o libera (RN-F14.01..09) ─────────
// Antes so o criar mexia no veiculo, e sem olhar o Status (um vendido virava 'manutencao'); concluir, voltar para Planejada, excluir ou
// trocar o veiculo nao o liberavam — e o portal recusa a saida de veiculo em manutencao. Cada comando confere tudo no proprio UPDATE.
const MANUTENCAO_EM_ANDAMENTO = 'em_andamento';
const MSG_MANUTENCAO_MUDOU = 'O status desta manutenção mudou enquanto ela estava aberta. Feche, abra de novo e confira.'; // RN-F14.13

// ── Etapa 327 (Frota D21): o status da manutencao conferido ao salvar (RN-327.01..04) ─────────────────────────────────────────
// Antes o POST gravava `data.status || 'concluida'` e o PUT `data.status ?? current.status`: qualquer texto por chamada direta gravava,
// a lista o mostrava cru e ele contava como "nao em andamento" (um ' em_andamento' com espaco nem punha o veiculo em manutencao).
const STATUS_MANUTENCAO = ['agendada', 'em_andamento', 'concluida'];
const MSG_STATUS_MANUTENCAO_INVALIDO = 'Status da manutenção inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída).';

/** RN-327.01: vazio -> null (quem chama decide); texto da lista (aparado) -> ele; o resto -> 400 com os tres aceitos. */
function lerStatusDaManutencao(v) {
  if (v === undefined || v === null || v === '') return null;
  const s = typeof v === 'string' ? v.trim() : null;
  if (!s || !STATUS_MANUTENCAO.includes(s)) throw erro(400, MSG_STATUS_MANUTENCAO_INVALIDO, 'STATUS_MANUTENCAO_INVALIDO');
  return s;
}

/**
 * RN-327.02/03 (B115): o status de um PUT. Vazio -> o gravado fica (antes '' gravava ''); igual ao gravado (aparado) -> o gravado fica,
 * mesmo fora da lista: uma manutencao antiga com outro texto continua editavel sem trocar o status. Trocado -> passa pela regua.
 */
function statusDoPutDaManutencao(enviado, gravado) {
  if (enviado === undefined || enviado === null || enviado === '') return gravado;
  if (typeof enviado === 'string' && gravado != null && enviado.trim() === String(gravado).trim()) return gravado;
  return lerStatusDaManutencao(enviado);
}

/** RN-F14.04/05: so veiculo ativo (a regua da Etapa 13) entra, e so se ESTA manutencao ainda esta em andamento nele. */
async function entrarEmManutencao(db, manutencaoId, veiculoId) {
  const r = await dbRun(db, `UPDATE frotas_veiculos SET status = 'manutencao', updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND ${SQL_STATUS_GRAVADO} = 'ativo'
      AND EXISTS (SELECT 1 FROM frotas_manutencoes WHERE id = ? AND veiculo_id = ? AND status = ?)`,
  [veiculoId, manutencaoId, veiculoId, MANUTENCAO_EM_ANDAMENTO]);
  return r.changes > 0 ? { veiculoId, status: 'manutencao' } : null;
}

/** RN-F14.01/02/03: volta a ativo so o veiculo que ainda esta em manutencao e sem outra manutencao em andamento. */
async function liberarDaManutencao(db, veiculoId) {
  const r = await dbRun(db, `UPDATE frotas_veiculos SET status = 'ativo', updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND TRIM(status) = 'manutencao'
      AND NOT EXISTS (SELECT 1 FROM frotas_manutencoes WHERE veiculo_id = ? AND status = ?)`,
  [veiculoId, veiculoId, MANUTENCAO_EM_ANDAMENTO]);
  if (r.changes > 0) return { veiculoId, status: 'ativo' };
  // RN-F14.12 (Fase 2): nao liberou porque outra manutencao em andamento segura o veiculo -> a tela diz por que (lido depois do comando)
  const segura = await dbGet(db, `SELECT 1 AS sim FROM frotas_veiculos v WHERE v.id = ? AND TRIM(v.status) = 'manutencao'
    AND EXISTS (SELECT 1 FROM frotas_manutencoes WHERE veiculo_id = v.id AND status = ?)`, [veiculoId, MANUTENCAO_EM_ANDAMENTO]);
  return segura ? { veiculoId, mantido: true } : null;
}

/**
 * RN-F14.09/12: { veiculos_alterados: [{ id, placa, status }] dos veiculos que ESTE pedido mudou, veiculos_mantidos: [{ id, placa }] dos
 * que ficaram em manutencao por outra em andamento }. Listas vazias quando nada aconteceu.
 */
async function veiculosDaResposta(db, mudancas) {
  const out = { veiculos_alterados: [], veiculos_mantidos: [] };
  for (const m of mudancas.filter(Boolean)) {
    const v = await dbGet(db, 'SELECT placa FROM frotas_veiculos WHERE id = ?', [m.veiculoId]);
    const placa = v ? v.placa : null;
    if (m.mantido) out.veiculos_mantidos.push({ id: Number(m.veiculoId), placa });
    else out.veiculos_alterados.push({ id: Number(m.veiculoId), placa, status: m.status });
  }
  return out;
}

async function createManutencao(db, user, data, opcoes) {
  if (!data.veiculo_id || !data.descricao) {
    const err = new Error('Veículo e descrição são obrigatórios');
    err.status = 400;
    throw err;
  }
  const statusManutencao = lerStatusDaManutencao(data.status) ?? 'concluida'; // Etapa 327 (RN-327.01): antes gravava qualquer texto
  const kmManutencao = lerKmDoGestor(data.km_manutencao); // Frota Etapa 12 (RN-F12.02)
  const proximaRevisaoKm = lerKmDoGestor(data.proxima_revisao_km);
  // Etapa 357 (B36, RN-357.01): o km da manutencao menor que o do veiculo pergunta ao criar pela tela (a proxima revisao e futura: nao)
  await conferirLeiturasDoGestor(db, opcoes, data.veiculo_id, { km: kmManutencao }, data.confirmar_km_menor);
  const r = await dbRun(db, `INSERT INTO frotas_manutencoes
    (veiculo_id, tipo, descricao, oficina, custo, pecas_descricao, km_manutencao, data_manutencao,
     proxima_revisao_km, proxima_revisao_data, status, usuario_id, usuario_nome, observacoes, requisicao_almox_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    data.veiculo_id, data.tipo || 'preventiva', data.descricao, data.oficina || null,
    Number(data.custo) || 0, data.pecas_descricao || null, kmManutencao,
    data.data_manutencao || hojeLocalISO(), // Etapa 164 (RN-164.06, B1048): o dia de Brasilia, nao o UTC
    proximaRevisaoKm,
    data.proxima_revisao_data || null, statusManutencao,
    user?.id || null, user?.nome || user?.name || null, data.observacoes || null,
    data.requisicao_almox_id || null,
  ]);
  if (kmManutencao != null) {
    await updateKmVeiculoSeMaior(db, data.veiculo_id, kmManutencao);
  }
  const mudancas = [];
  // Frota Etapa 14 (RN-F14.05): antes punha 'manutencao' em qualquer veiculo (vendido e inativo inclusive)
  if (statusManutencao === MANUTENCAO_EM_ANDAMENTO) mudancas.push(await entrarEmManutencao(db, r.lastID, data.veiculo_id));
  const row = await dbGet(db, 'SELECT * FROM frotas_manutencoes WHERE id = ?', [r.lastID]);
  return { ...row, ...(await veiculosDaResposta(db, mudancas)) };
}

async function updateManutencao(db, id, data, user) {
  const current = await dbGet(db, 'SELECT * FROM frotas_manutencoes WHERE id = ?', [id]);
  if (!current) {
    const err = new Error('Manutenção não encontrada');
    err.status = 404;
    throw err;
  }
  const esc = await escopoDoUsuario(db, user); // RN-F1.15: a manutencao do MOTORISTA e a que ele lancou
  if (esc && Number(current.usuario_id) !== Number(esc.usuarioId)) throw erroSoOsSeus();
  // Frota Etapa 12 (RN-F12.02/03/04): torto -> 400; igual ao gravado passa; nao informado mantem (antes '' gravava 0)
  const kmManutencao = kmDoPut(data.km_manutencao, current.km_manutencao) ?? current.km_manutencao;
  const proximaRevisaoKm = kmDoPut(data.proxima_revisao_km, current.proxima_revisao_km) ?? current.proxima_revisao_km;
  const statusManutencao = statusDoPutDaManutencao(data.status, current.status); // Etapa 327 (RN-327.02/03)
  // Frota Etapa 14, Fase 5 (2): grava so se o status e o veiculo ainda sao os lidos — a transicao abaixo e calculada sobre eles. Sem
  // isso, o formulario velho de outra pessoa (status em andamento) regravava em andamento DEPOIS da conclusao que liberou o veiculo:
  // manutencao em andamento com o veiculo ativo (3/10 na sonda). O resto do formulario segue a regra de sempre (o ultimo grava).
  const gravou = await dbRun(db, `UPDATE frotas_manutencoes SET
    veiculo_id=?, tipo=?, descricao=?, oficina=?, custo=?, pecas_descricao=?, km_manutencao=?,
    data_manutencao=?, proxima_revisao_km=?, proxima_revisao_data=?, status=?, observacoes=?,
    requisicao_almox_id=?
    WHERE id=? AND status IS ? AND veiculo_id IS ?`, [
    data.veiculo_id ?? current.veiculo_id, data.tipo ?? current.tipo, data.descricao ?? current.descricao,
    data.oficina ?? current.oficina, data.custo != null ? Number(data.custo) : current.custo,
    data.pecas_descricao ?? current.pecas_descricao,
    kmManutencao,
    data.data_manutencao ?? current.data_manutencao,
    proximaRevisaoKm,
    data.proxima_revisao_data ?? current.proxima_revisao_data, statusManutencao,
    data.observacoes ?? current.observacoes,
    data.requisicao_almox_id ?? current.requisicao_almox_id, id, current.status, current.veiculo_id,
  ]);
  if (gravou.changes === 0) {
    const agora = await dbGet(db, 'SELECT id FROM frotas_manutencoes WHERE id = ?', [id]);
    if (!agora) throw erro(404, 'Manutenção não encontrada');
    throw erro(409, MSG_MANUTENCAO_MUDOU, 'MANUTENCAO_MUDOU'); // RN-F14.13
  }
  // Frota Etapa 14 (RN-F14.01/04/07/08): so a transicao mexe no veiculo — do que estava gravado para o que foi gravado agora
  const row = await dbGet(db, 'SELECT * FROM frotas_manutencoes WHERE id = ?', [id]);
  const antes = { veiculoId: Number(current.veiculo_id), andamento: current.status === MANUTENCAO_EM_ANDAMENTO };
  const depois = { veiculoId: Number(row.veiculo_id), andamento: row.status === MANUTENCAO_EM_ANDAMENTO };
  const trocouDeVeiculo = antes.veiculoId !== depois.veiculoId;
  const mudancas = [];
  // Fase 5 (1), RN-F14.11: so quem altera o cadastro do veiculo (gerenciar_veiculos, o gestor) libera — o motorista conclui a dele, mas
  // o veiculo fica: senao ele desfazia o "manutencao" posto a mao pelo gestor (criar em andamento + concluir) e saia pelo portal
  const { can } = require('./permissions');
  const podeLiberar = can(user, 'gerenciar_veiculos');
  if (podeLiberar && antes.andamento && (!depois.andamento || trocouDeVeiculo)) mudancas.push(await liberarDaManutencao(db, antes.veiculoId));
  if (depois.andamento && (!antes.andamento || trocouDeVeiculo)) mudancas.push(await entrarEmManutencao(db, row.id, depois.veiculoId));
  return { ...row, ...(await veiculosDaResposta(db, mudancas)) };
}

async function deleteManutencao(db, id) {
  const current = await dbGet(db, 'SELECT veiculo_id, status FROM frotas_manutencoes WHERE id = ?', [id]);
  await dbRun(db, 'DELETE FROM frotas_manutencoes WHERE id = ?', [id]);
  const mudancas = [];
  // Frota Etapa 14 (RN-F14.06): excluir a em andamento libera como concluir
  if (current && current.status === MANUTENCAO_EM_ANDAMENTO) mudancas.push(await liberarDaManutencao(db, current.veiculo_id));
  return { success: true, ...(await veiculosDaResposta(db, mudancas)) };
}

// ── Abastecimentos ───────────────────────────────────────────────────────────

async function listAbastecimentos(db, { search, veiculo_id, data_inicio, data_fim } = {}, user) {
  const f = filtroDoPeriodo('substr(a.data_abastecimento, 1, 10)', lerPeriodo({ data_inicio, data_fim })); // Etapa 376 (RN-376.03)
  let sql = `SELECT a.*, v.placa, m.nome as motorista_nome
    FROM frotas_abastecimentos a
    JOIN frotas_veiculos v ON a.veiculo_id = v.id
    LEFT JOIN frotas_motoristas m ON a.motorista_id = m.id
    WHERE 1=1`;
  const params = [];
  const esc = await escopoDoUsuario(db, user); // RN-F1.14
  if (esc) {
    if (!esc.motoristaId) return [];
    sql += ' AND a.motorista_id = ?';
    params.push(esc.motoristaId);
  }
  if (veiculo_id) {
    sql += ' AND a.veiculo_id = ?';
    params.push(veiculo_id);
  }
  sql += f.sql;
  params.push(...f.params);
  const s = buildSearchWhere(['v.placa', 'a.posto'], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY a.data_abastecimento DESC, a.id DESC';
  const rows = await dbAll(db, sql, params);
  return comLitrosPorHora(db, rows); // Frota Etapa 4 (RN-F4.09)
}

/**
 * Frota Etapa 4 (RN-F4.05/06/08): litros por hora da maquina, calculado NA LEITURA (nada gravado — criar, editar e excluir refazem o
 * vizinho por construcao). A regua da RN-F1.11 com horas no lugar do km: o anterior e o abastecimento de horimetro imediatamente
 * menor do mesmo veiculo (ordem `horimetro ASC, id ASC`, so linhas com horimetro); horas = horimetro − o do anterior; L/h = litros
 * DESTE ÷ horas, 2 casas. Sem anterior: horas e L/h nulos; horas ≤ 0: L/h nulo. Olha so o horimetro da linha (B39): uma linha com km
 * e horimetro tem km/L e L/h. O anterior e procurado entre TODAS as linhas do veiculo, fora do filtro de quem pede (periodo, motorista).
 * Devolve Map id -> { horas_desde_anterior, consumo_litros_hora, anterior_depois } das linhas com horimetro dos veiculos pedidos.
 * Etapa 376 (RN-376.07): `anterior_depois` = o anterior pelas horas tem data DEPOIS do proprio (um dos horimetros esta trocado).
 */
async function litrosPorHora(db, veiculoIds) {
  const ids = [...new Set((veiculoIds || []).map(Number).filter(Number.isFinite))];
  const mapa = new Map();
  if (!ids.length) return mapa;
  const linhas = await dbAll(db, `SELECT id, veiculo_id, horimetro_abastecimento AS h, litros, substr(data_abastecimento, 1, 10) AS dia FROM frotas_abastecimentos
    WHERE horimetro_abastecimento IS NOT NULL AND veiculo_id IN (${ids.map(() => '?').join(',')})
    ORDER BY veiculo_id, horimetro_abastecimento ASC, id ASC`, ids);
  let anterior = null;
  for (const l of linhas) {
    let horas = null;
    let lph = null;
    let anteriorDepois = false;
    if (anterior && anterior.veiculo_id === l.veiculo_id) {
      const diff = Number(l.h) - Number(anterior.h);
      horas = Math.round(diff * 1e6) / 1e6;
      anteriorDepois = String(anterior.dia || '') > String(l.dia || '');
      if (horas > 0 && Number(l.litros) > 0) lph = Math.round((Number(l.litros) / horas) * 100) / 100;
    }
    mapa.set(l.id, { horas_desde_anterior: horas, consumo_litros_hora: lph, anterior_depois: anteriorDepois });
    anterior = l;
  }
  return mapa;
}

/** Acrescenta horas_desde_anterior e consumo_litros_hora a linhas de abastecimento (com `id` e `veiculo_id`). */
async function comLitrosPorHora(db, rows) {
  const mapa = await litrosPorHora(db, rows.map((r) => r.veiculo_id));
  return rows.map((r) => {
    const x = mapa.get(r.id);
    return { ...r, horas_desde_anterior: x ? x.horas_desde_anterior : null, consumo_litros_hora: x ? x.consumo_litros_hora : null };
  });
}

/**
 * Frota Etapa 4 (RN-F4.03): filtro de periodo com cada data opcional — a regua da planilha (`substr(col,1,10)`), para a tela e a
 * planilha mostrarem a mesma coisa. `expr` e uma expressao SQL que da o dia 'AAAA-MM-DD'.
 */
// Etapa 377: o leitor do periodo saiu para services/periodo.js (as listas do Almoxarifado usam o mesmo).
const { lerPeriodo } = require('../periodo');

function filtroDoPeriodo(expr, { data_inicio: inicio, data_fim: fim } = {}) {
  const partes = [];
  const params = [];
  if (inicio) { partes.push(`${expr} >= ?`); params.push(String(inicio).slice(0, 10)); }
  if (fim) { partes.push(`${expr} <= ?`); params.push(String(fim).slice(0, 10)); }
  return { sql: partes.length ? ` AND ${partes.join(' AND ')}` : '', params };
}

/**
 * Frota Etapa 4 (RN-F4.01): o dia de uma multa para o periodo — a data da infracao; sem ela (nula ou ''), o dia de Brasilia em que
 * foi lancada (`created_at` e instante UTC). `alias` e o da tabela frotas_multas na consulta. Devolve { sql, params } da expressao.
 */
function diaDaMultaSql(alias = 'mu') {
  return {
    sql: `COALESCE(NULLIF(substr(${alias}.data_infracao, 1, 10), ''), date(${alias}.created_at, ?))`,
    params: [modificadorDoFuso()],
  };
}

/**
 * Etapa 376 (RN-376.04): o dia de uma viagem para o periodo — o da saida; sem ela (a solicitada ainda sem data), o dia de Brasilia em que
 * foi lancada. A mesma regua na lista e na planilha (antes a planilha filtrava so pela saida e a viagem sem saida sumia com periodo).
 */
function diaDaViagemSql(alias = 'vi') {
  return {
    sql: `COALESCE(NULLIF(substr(${alias}.data_saida, 1, 10), ''), date(${alias}.created_at, ?))`,
    params: [modificadorDoFuso()],
  };
}

/**
 * Frotas Etapa 1 (RN-F1.11, A1, A2, F2-8): o km/L de um abastecimento conta do anterior EM KM do mesmo veiculo (ordem `km ASC, id ASC`),
 * nao do de data mais nova. Antes: `ORDER BY data_abastecimento DESC` — um lancamento retroativo virava o "anterior" de si mesmo e o
 * do seguinte nunca era refeito (A1); e o PUT recalculava contra o mais novo, que muitas vezes era ele proprio (kmDiff 0 -> km/L nulo, A2).
 * Linha sem km fica com km/L e km_desde_anterior nulos e nao serve de anterior.
 */
async function anteriorEmKm(db, veiculoId, km, id) {
  return dbGet(db,
    `SELECT id, km_abastecimento FROM frotas_abastecimentos
     WHERE veiculo_id = ? AND km_abastecimento IS NOT NULL AND id != ?
       AND (km_abastecimento < ? OR (km_abastecimento = ? AND id < ?))
     ORDER BY km_abastecimento DESC, id DESC LIMIT 1`,
    [veiculoId, id, km, km, id]);
}

async function seguinteEmKm(db, veiculoId, km, id) {
  if (km == null) return null;
  return dbGet(db,
    `SELECT id FROM frotas_abastecimentos
     WHERE veiculo_id = ? AND km_abastecimento IS NOT NULL AND id != ?
       AND (km_abastecimento > ? OR (km_abastecimento = ? AND id > ?))
     ORDER BY km_abastecimento ASC, id ASC LIMIT 1`,
    [veiculoId, id, km, km, id]);
}

/** Recalcula km_desde_anterior e consumo_medio de UMA linha pela regua da RN-F1.11. */
async function recalcularConsumoDaLinha(db, id) {
  const a = await dbGet(db, 'SELECT id, veiculo_id, km_abastecimento, litros FROM frotas_abastecimentos WHERE id = ?', [id]);
  if (!a) return;
  let kmDesde = null;
  let consumo = null;
  if (a.km_abastecimento != null) {
    const prev = await anteriorEmKm(db, a.veiculo_id, Number(a.km_abastecimento), a.id);
    if (prev) {
      kmDesde = Number(a.km_abastecimento) - Number(prev.km_abastecimento);
      if (kmDesde > 0 && Number(a.litros) > 0) consumo = Math.round((kmDesde / Number(a.litros)) * 100) / 100;
    }
  }
  await dbRun(db, 'UPDATE frotas_abastecimentos SET km_desde_anterior = ?, consumo_medio = ? WHERE id = ?', [kmDesde, consumo, id]);
}

/** Recalcula o seguinte (em km) da posicao (veiculo, km, id) — a posicao pode ser a de uma linha que ja saiu dali ou foi apagada. */
async function recalcularSeguinte(db, veiculoId, km, id) {
  const seg = await seguinteEmKm(db, veiculoId, km, id);
  if (seg) await recalcularConsumoDaLinha(db, seg.id);
}

/**
 * Frota Etapa 4 (Fase5-R2): litros do gestor — numero finito maior que zero (a regua do portal). Antes o PUT aceitava -10 e 0, e os
 * totais do relatorio de consumo (que desde a Etapa 4 somam todas as linhas, B47) mostravam a soma torta.
 */
function lerLitrosDoGestor(v) {
  const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v);
  if (!Number.isFinite(n) || n <= 0) {
    const err = new Error('Informe os litros');
    err.status = 400;
    throw err;
  }
  return n;
}

async function createAbastecimento(db, user, dataBruta, opcoes) {
  const data = await forcarMotoristaDoVinculo(db, user, dataBruta || {}); // RN-F1.19
  if (!data.veiculo_id || !data.litros || !data.data_abastecimento) {
    const err = new Error('Veículo, litros e data são obrigatórios');
    err.status = 400;
    throw err;
  }
  const litros = lerLitrosDoGestor(data.litros);
  const valorTotal = Number(data.valor_total) || 0;
  const valorLitro = data.valor_litro != null ? Number(data.valor_litro) : (litros > 0 ? valorTotal / litros : 0);
  const km = lerKmDoGestor(data.km_abastecimento); // Frota Etapa 12 (RN-F12.01/02): torto -> 400 (antes NaN gravava NULL)
  const horimetro = numeroOpcional(data.horimetro_abastecimento); // Frota Etapa 3 (RN-F3.04/15): fora da regua do km/L
  // Etapa 357 (B36, RN-357.01/05): depois das recusas duras; o portal chama sem `opcoes` (ja perguntou — uma vez so, RN-357.04)
  await conferirLeiturasDoGestor(db, opcoes, data.veiculo_id, { km, horimetro }, data.confirmar_km_menor);
  const r = await dbRun(db, `INSERT INTO frotas_abastecimentos
    (veiculo_id, motorista_id, data_abastecimento, litros, valor_total, valor_litro, posto,
     km_abastecimento, combustivel_tipo, consumo_medio, observacoes, usuario_id, usuario_nome, horimetro_abastecimento)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    data.veiculo_id, data.motorista_id || null, data.data_abastecimento, litros, valorTotal, valorLitro,
    data.posto || null, km,
    data.combustivel_tipo || null, null, data.observacoes || null,
    user?.id || null, user?.nome || user?.name || null, horimetro,
  ]);
  await recalcularConsumoDaLinha(db, r.lastID);
  await recalcularSeguinte(db, data.veiculo_id, km, r.lastID);
  if (km != null) {
    await updateKmVeiculoSeMaior(db, data.veiculo_id, km);
  }
  if (horimetro != null) await updateHorimetroVeiculoSeMaior(db, data.veiculo_id, horimetro);
  return dbGet(db, 'SELECT * FROM frotas_abastecimentos WHERE id = ?', [r.lastID]);
}

async function updateAbastecimento(db, id, dataBruta, user) {
  const current = await dbGet(db, 'SELECT * FROM frotas_abastecimentos WHERE id = ?', [id]);
  if (!current) {
    const err = new Error('Abastecimento não encontrado');
    err.status = 404;
    throw err;
  }
  const data = await conferirDonoPorMotorista(db, user, current, dataBruta); // RN-F1.15 / RN-F1.19
  const litros = data.litros != null ? lerLitrosDoGestor(data.litros) : current.litros;
  const valorTotal = data.valor_total != null ? Number(data.valor_total) : current.valor_total;
  // Fase5-1: litros ou valor_total novos sem valor_litro no corpo -> recalcula (antes ficava o preco antigo: 40L R$200 -> 50L seguia 5/L)
  let valorLitro = current.valor_litro;
  if (data.valor_litro != null && data.valor_litro !== '') valorLitro = Number(data.valor_litro);
  else if ((data.litros != null || data.valor_total != null) && litros > 0) valorLitro = (Number(valorTotal) || 0) / litros;
  const km = 'km_abastecimento' in data
    ? (kmDoPut(data.km_abastecimento, current.km_abastecimento) ?? null) // Frota Etapa 12 (RN-F12.03/04): null e '' apagam (o de hoje)
    : current.km_abastecimento;
  const veiculoId = data.veiculo_id ?? current.veiculo_id;
  // Frota Etapa 3 (RN-F3.15): o gestor corrige a leitura de horas; ausente no corpo mantem, vazio apaga (como o km)
  const horimetro = 'horimetro_abastecimento' in data ? numeroOpcional(data.horimetro_abastecimento) : current.horimetro_abastecimento;
  await dbRun(db, `UPDATE frotas_abastecimentos SET
    veiculo_id=?, motorista_id=?, data_abastecimento=?, litros=?, valor_total=?, valor_litro=?,
    posto=?, km_abastecimento=?, combustivel_tipo=?, observacoes=?, horimetro_abastecimento=? WHERE id=?`, [
    veiculoId, data.motorista_id ?? current.motorista_id, data.data_abastecimento ?? current.data_abastecimento,
    litros, valorTotal, valorLitro, data.posto ?? current.posto, km,
    data.combustivel_tipo ?? current.combustivel_tipo, data.observacoes ?? current.observacoes, horimetro, id,
  ]);
  await recalcularConsumoDaLinha(db, id);
  // F2-8: o seguinte da posicao antiga (no veiculo antigo) e o da nova (no veiculo novo)
  if (current.km_abastecimento != null) await recalcularSeguinte(db, current.veiculo_id, Number(current.km_abastecimento), Number(id));
  await recalcularSeguinte(db, veiculoId, km, Number(id));
  if (km != null) await updateKmVeiculoSeMaior(db, veiculoId, km);
  if (horimetro != null) await updateHorimetroVeiculoSeMaior(db, veiculoId, horimetro);
  return dbGet(db, 'SELECT * FROM frotas_abastecimentos WHERE id = ?', [id]);
}

async function deleteAbastecimento(db, id) {
  const current = await dbGet(db, 'SELECT * FROM frotas_abastecimentos WHERE id = ?', [id]);
  await dbRun(db, 'DELETE FROM frotas_abastecimentos WHERE id = ?', [id]);
  if (current && current.km_abastecimento != null) {
    await recalcularSeguinte(db, current.veiculo_id, Number(current.km_abastecimento), Number(id));
  }
  return { success: true };
}

// ── Multas ───────────────────────────────────────────────────────────────────

async function listMultas(db, { search, veiculo_id, status_pagamento, data_inicio, data_fim } = {}, user) {
  // Etapa 378 (RN-378.02): o dia da multa — a data da infracao; sem ela, o dia de Brasilia do lancamento (a regua do custo e da planilha)
  const dia = diaDaMultaSql('mu');
  const f = filtroDoPeriodo(dia.sql, lerPeriodo({ data_inicio, data_fim }));
  let sql = `SELECT mu.*, v.placa, mot.nome as motorista_nome
    FROM frotas_multas mu
    JOIN frotas_veiculos v ON mu.veiculo_id = v.id
    LEFT JOIN frotas_motoristas mot ON mu.motorista_id = mot.id
    WHERE 1=1`;
  const params = [];
  const esc = await escopoDoUsuario(db, user); // RN-F1.14
  if (esc) {
    if (!esc.motoristaId) return [];
    sql += ' AND mu.motorista_id = ?';
    params.push(esc.motoristaId);
  }
  if (veiculo_id) { sql += ' AND mu.veiculo_id = ?'; params.push(veiculo_id); }
  if (status_pagamento) { sql += ' AND mu.status_pagamento = ?'; params.push(status_pagamento); }
  sql += f.sql;
  params.push(...f.params.flatMap((p) => [...dia.params, p]));
  const s = buildSearchWhere(['mu.descricao', 'v.placa', 'mu.numero_auto'], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY mu.data_infracao DESC';
  return dbAll(db, sql, params);
}

// A rota generica chama `createFn(db, req.user, req.body)` — tres argumentos.
// Estas duas declaravam `(db, data)` e recebiam o USUARIO no lugar do corpo:
// `data.veiculo_id` era sempre indefinido e a criacao respondia 400 "Veiculo e
// obrigatorio" com o veiculo preenchido. Multa e documento nao podiam ser
// criados pela API. Descoberto ao povoar as telas de Frota para medi-las.
/**
 * Frota Etapa 4 (Fase5-R1): o status da multa so pode ser um dos tres da tela. Antes gravava qualquer texto: "Contestado" (maiusculo)
 * ou "contestado " somavam no custo por veiculo (que compara com 'contestado') e a planilha a mostrava como contestada — tela e
 * planilha deixavam de bater (RN-F4.14). Recusa em vez de normalizar (B53). Ausente/nulo/vazio: o padrao (criar) ou o gravado (PUT).
 */
const STATUS_MULTA = ['pendente', 'pago', 'contestado'];
function conferirStatusDaMulta(v) {
  if (v == null || v === '') return;
  if (!STATUS_MULTA.includes(v)) {
    const err = new Error('Status de pagamento inválido');
    err.status = 400;
    throw err;
  }
}

async function createMulta(db, _user, data) {
  if (!data.veiculo_id) {
    const err = new Error('Veículo é obrigatório');
    err.status = 400;
    throw err;
  }
  conferirStatusDaMulta(data.status_pagamento);
  const r = await dbRun(db, `INSERT INTO frotas_multas
    (veiculo_id, motorista_id, data_infracao, descricao, valor, pontos, status_pagamento,
     data_vencimento, data_pagamento, numero_auto, observacoes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [
    data.veiculo_id, data.motorista_id || null, data.data_infracao || null, data.descricao || null,
    Number(data.valor) || 0, Number(data.pontos) || 0, data.status_pagamento || 'pendente',
    data.data_vencimento || null, data.data_pagamento || null, data.numero_auto || null, data.observacoes || null,
  ]);
  return dbGet(db, 'SELECT * FROM frotas_multas WHERE id = ?', [r.lastID]);
}

async function updateMulta(db, id, data) {
  const current = await dbGet(db, 'SELECT * FROM frotas_multas WHERE id = ?', [id]);
  if (!current) {
    const err = new Error('Multa não encontrada');
    err.status = 404;
    throw err;
  }
  conferirStatusDaMulta(data.status_pagamento);
  await dbRun(db, `UPDATE frotas_multas SET
    veiculo_id=?, motorista_id=?, data_infracao=?, descricao=?, valor=?, pontos=?,
    status_pagamento=?, data_vencimento=?, data_pagamento=?, numero_auto=?, observacoes=? WHERE id=?`, [
    data.veiculo_id ?? current.veiculo_id, data.motorista_id ?? current.motorista_id,
    data.data_infracao ?? current.data_infracao, data.descricao ?? current.descricao,
    data.valor != null ? Number(data.valor) : current.valor,
    data.pontos != null ? Number(data.pontos) : current.pontos,
    data.status_pagamento || current.status_pagamento, data.data_vencimento ?? current.data_vencimento,
    data.data_pagamento ?? current.data_pagamento, data.numero_auto ?? current.numero_auto,
    data.observacoes ?? current.observacoes, id,
  ]);
  return dbGet(db, 'SELECT * FROM frotas_multas WHERE id = ?', [id]);
}

async function deleteMulta(db, id) {
  await dbRun(db, 'DELETE FROM frotas_multas WHERE id = ?', [id]);
  return { success: true };
}

// ── Documentos ─────────────────────────────────────────────────────────────

async function listDocumentos(db, { search, veiculo_id, tipo, vencendo } = {}, user) {
  // Frotas Etapa 2 (RN-F2.12, C7): documento e do veiculo e tem valor (IPVA, seguro); o motorista nao tem "os dele" -> lista vazia,
  // como as outras listas dele sem vinculo. O menu ja nao mostrava Documentos; digitando o endereco ele via os de todos.
  if (await escopoDoUsuario(db, user)) return [];
  let sql = `SELECT d.*, v.placa FROM frotas_documentos d
    JOIN frotas_veiculos v ON d.veiculo_id = v.id WHERE 1=1`;
  const params = [];
  if (veiculo_id) { sql += ' AND d.veiculo_id = ?'; params.push(veiculo_id); }
  if (tipo) { sql += ' AND d.tipo = ?'; params.push(tipo); }
  if (vencendo === '1' || vencendo === 'true') {
    // Etapa 164 (RN-164.01, B1046): o teto conta do hoje de Brasilia (parametro, coluna so de data — sem modificador)
    sql += ` AND d.data_vencimento IS NOT NULL
      AND date(d.data_vencimento) <= date(?, '+' || COALESCE(d.alerta_dias_antes, 30) || ' days')`;
    params.push(hojeLocalISO());
  }
  const s = buildSearchWhere(['d.descricao', 'v.placa', 'd.numero_documento'], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY d.data_vencimento ASC';
  return dbAll(db, sql, params);
}

async function createDocumento(db, _user, data) {
  if (!data.veiculo_id || !data.tipo) {
    const err = new Error('Veículo e tipo são obrigatórios');
    err.status = 400;
    throw err;
  }
  const r = await dbRun(db, `INSERT INTO frotas_documentos
    (veiculo_id, tipo, descricao, numero_documento, seguradora, valor, data_emissao,
     data_vencimento, alerta_dias_antes, status, observacoes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [
    data.veiculo_id, data.tipo, data.descricao || null, data.numero_documento || null,
    data.seguradora || null, Number(data.valor) || 0, data.data_emissao || null,
    data.data_vencimento || null, data.alerta_dias_antes != null ? Number(data.alerta_dias_antes) : 30,
    data.status || 'ativo', data.observacoes || null,
  ]);
  return dbGet(db, 'SELECT * FROM frotas_documentos WHERE id = ?', [r.lastID]);
}

async function updateDocumento(db, id, data) {
  const current = await dbGet(db, 'SELECT * FROM frotas_documentos WHERE id = ?', [id]);
  if (!current) {
    const err = new Error('Documento não encontrado');
    err.status = 404;
    throw err;
  }
  await dbRun(db, `UPDATE frotas_documentos SET
    veiculo_id=?, tipo=?, descricao=?, numero_documento=?, seguradora=?, valor=?,
    data_emissao=?, data_vencimento=?, alerta_dias_antes=?, status=?, observacoes=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=?`, [
    data.veiculo_id ?? current.veiculo_id, data.tipo ?? current.tipo, data.descricao ?? current.descricao,
    data.numero_documento ?? current.numero_documento, data.seguradora ?? current.seguradora,
    data.valor != null ? Number(data.valor) : current.valor, data.data_emissao ?? current.data_emissao,
    data.data_vencimento ?? current.data_vencimento,
    data.alerta_dias_antes != null ? Number(data.alerta_dias_antes) : current.alerta_dias_antes,
    data.status ?? current.status, data.observacoes ?? current.observacoes, id,
  ]);
  return dbGet(db, 'SELECT * FROM frotas_documentos WHERE id = ?', [id]);
}

async function deleteDocumento(db, id) {
  await dbRun(db, 'DELETE FROM frotas_documentos WHERE id = ?', [id]);
  return { success: true };
}

// ── Viagens ──────────────────────────────────────────────────────────────────

async function listViagens(db, { search, veiculo_id, status, data_inicio, data_fim } = {}, user) {
  const dia = diaDaViagemSql('vi'); // Etapa 376 (RN-376.03/04)
  const f = filtroDoPeriodo(dia.sql, lerPeriodo({ data_inicio, data_fim }));
  let sql = `SELECT vi.*, v.placa, m.nome as motorista_nome
    FROM frotas_viagens vi
    JOIN frotas_veiculos v ON vi.veiculo_id = v.id
    LEFT JOIN frotas_motoristas m ON vi.motorista_id = m.id
    WHERE 1=1`;
  const params = [];
  const esc = await escopoDoUsuario(db, user); // RN-F1.14
  if (esc) {
    if (!esc.motoristaId) return [];
    sql += ' AND vi.motorista_id = ?';
    params.push(esc.motoristaId);
  }
  if (veiculo_id) { sql += ' AND vi.veiculo_id = ?'; params.push(veiculo_id); }
  if (status) { sql += ' AND vi.status = ?'; params.push(status); }
  sql += f.sql;
  params.push(...f.params.flatMap((p) => [...dia.params, p]));
  // Frota Etapa 8 (ajuste 22): + condutor — o gestor acha a viagem por quem dirigiu
  const s = buildSearchWhere(['vi.destino', 'vi.finalidade', 'v.placa', 'vi.condutor_nome'], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY vi.data_saida DESC, vi.id DESC';
  return dbAll(db, sql, params);
}

const MSG_VEICULO_EM_USO = 'Este veículo já está em uso (saída sem retorno).';
const MSG_MOTORISTA_EM_VIAGEM = 'Você já tem uma saída sem retorno. Registre o retorno primeiro.';

function erro(status, msg, code) {
  const err = new Error(msg);
  err.status = status;
  if (code) err.code = code;
  return err;
}

/**
 * RN-F1.20 (Fase5-8): so quem tem `aprovar_viagens` leva a viagem a aprovada ou cancelada. Antes o motorista aprovava a propria
 * viagem pelo POST/PUT (sem aprovador) e cancelava a que o gestor aprovou. Sem `user` (chamada interna) passa.
 */
function conferirQuemDecideAViagem(user, status) {
  if (!user || !["aprovada", "cancelada"].includes(status)) return;
  const { can } = require('./permissions');
  if (!can(user, 'aprovar_viagens')) throw erro(403, 'Só o gestor da frota pode aprovar ou cancelar viagem');
}

// Fase5-R4: ate 6 casas (o `formatoBR` de cima) — com 2, um atual de 1800,004 aparecia como 1.800 e contradizia a leitura 1800 recusada
const numeroBR = (n) => formatoBR.format(Number(n) || 0);

/**
 * Frota Etapa 3 (A8, RN-F3.01/02/05): leitura MENOR que a atual do veiculo para e pergunta (409 com `code`); confirma-se com
 * `confirmar_km_menor: true` (so o booleano) — lancamento atrasado e legitimo. Roda DEPOIS das recusas duras (RN-F3.03). Morava no
 * portalService; desde a Etapa 357 (B36) mora aqui, para as telas do gestor perguntarem com a mesma frase.
 */
function conferirMenorQueAtual(veiculo, medicao, leitura, confirmar) {
  if (confirmar === true) return;
  if (medicao === 'horimetro') {
    const atual = Number(veiculo.horimetro_atual) || 0;
    if (leitura < atual) {
      throw erro(409, `Horímetro menor que o atual do veículo (${numeroBR(atual)} h). Confira o painel antes de salvar.`,
        'HORIMETRO_MENOR_QUE_ATUAL');
    }
    return;
  }
  const atual = Number(veiculo.km_atual) || 0;
  if (leitura < atual) {
    throw erro(409, `KM menor que o atual do veículo (${numeroBR(atual)} km). Confira o hodômetro antes de salvar.`,
      'KM_MENOR_QUE_ATUAL');
  }
}

/**
 * Etapa 380 (continuacao 2, C16, RN-380.05 a 07, B1915): quanto a leitura pode passar da ultima sem perguntar. Um km digitado a mais
 * (18.000 num carro de 1.800), gravado, virava o km_atual e todo lancamento certo depois perguntava "KM menor que o atual". O Frota nao
 * tem tabela de configuracoes (B1856): os numeros moram so aqui. O que passa do limite pergunta, nunca bloqueia.
 */
const KM_SALTO_QUE_PERGUNTA = 2000;
const HORAS_SALTO_QUE_PERGUNTA = 200;

/**
 * Etapa 380 (RN-380.05/06/07): a leitura MUITO MAIOR que a ultima do veiculo para e pergunta (409 com code proprio), confirmada pelo
 * mesmo `confirmar_km_menor: true` do menor (o nome do campo fica, para nao mudar o contrato do portal). O primeiro lancamento (atual 0)
 * nao pergunta. Roda depois das recusas duras (RN-F3.03). Dizia "So o portal chama (as telas do gestor perguntam so o menor)" — valeu ate
 * a Etapa 388: desde ela as telas do gestor tambem perguntam, por `conferirLeiturasDoGestor` (RN-388.08, B1915).
 */
function conferirMuitoMaiorQueAtual(veiculo, medicao, leitura, confirmar) {
  if (confirmar === true || leitura == null || !Number.isFinite(Number(leitura))) return;
  const horas = medicao === 'horimetro';
  const atual = Number(horas ? veiculo.horimetro_atual : veiculo.km_atual) || 0;
  const salto = Number(leitura) - atual;
  if (atual <= 0 || salto <= (horas ? HORAS_SALTO_QUE_PERGUNTA : KM_SALTO_QUE_PERGUNTA)) return;
  if (horas) {
    throw erro(409, `Horímetro muito maior que o último registrado no veículo: ${numeroBR(leitura)} h digitadas, ${numeroBR(atual)} h `
      + `registradas (${numeroBR(salto)} h a mais). Confira o painel antes de salvar.`, 'HORIMETRO_MUITO_MAIOR_QUE_ATUAL');
  }
  throw erro(409, `KM muito maior que o último registrado no veículo: ${numeroBR(leitura)} km digitados, ${numeroBR(atual)} km `
    + `registrados (${numeroBR(salto)} km a mais). Confira o hodômetro antes de salvar.`, 'KM_MUITO_MAIOR_QUE_ATUAL');
}

/**
 * Etapa 357 (B36/D10, RN-357.01/02/04): a pergunta nas telas do gestor — so ao CRIAR (as rotas passam `opcoes.perguntarLeituraMenor`;
 * o PUT nao pergunta, RN-357.03). Cada leitura contra a dela (o km contra km_atual, depois o horimetro contra horimetro_atual): o
 * formulario do gestor tem os dois campos (B39). Le o veiculo da hora; veiculo inexistente nao pergunta (o resto da rota decide).
 * Etapa 388 (RN-388.08/09, B1915 respondida): a leitura MUITO maior que a ultima tambem pergunta (a mesma funcao do portal), cada
 * campo contra a sua: primeiro o menor, depois o muito maior, do km e depois do horimetro. A mesma confirmacao vale para as duas.
 */
async function conferirLeiturasDoGestor(db, opcoes, veiculoId, { km = null, horimetro = null }, confirmar) {
  if (!opcoes || !opcoes.perguntarLeituraMenor || confirmar === true) return;
  const v = await dbGet(db, 'SELECT km_atual, horimetro_atual FROM frotas_veiculos WHERE id = ?', [veiculoId]);
  if (!v) return;
  for (const [medicao, leitura] of [['km', km], ['horimetro', horimetro]]) {
    if (leitura == null) continue; // eslint-disable-line no-continue
    conferirMenorQueAtual(v, medicao, leitura, confirmar);
    conferirMuitoMaiorQueAtual(v, medicao, leitura, confirmar);
  }
}
/** RN-F1.05 / F2-10: um veiculo e um motorista tem no maximo UMA viagem em andamento. `excetoId` = a propria viagem (PUT). */
async function conferirViagemUnica(db, { veiculoId, motoristaId, excetoId = 0 }) {
  if (veiculoId) {
    const v = await dbGet(db, "SELECT id FROM frotas_viagens WHERE veiculo_id = ? AND status = 'em_andamento' AND id != ? LIMIT 1",
      [veiculoId, excetoId || 0]);
    if (v) throw erro(409, MSG_VEICULO_EM_USO);
  }
  if (motoristaId) {
    const m = await dbGet(db, "SELECT id FROM frotas_viagens WHERE motorista_id = ? AND status = 'em_andamento' AND id != ? LIMIT 1",
      [motoristaId, excetoId || 0]);
    if (m) throw erro(409, MSG_MOTORISTA_EM_VIAGEM);
  }
}

/** Fase5-3: `AAAA-MM-DDTHH:MM`, `AAAA-MM-DD HH:MM[:SS]` ou `AAAA-MM-DD` -> chave comparavel (`AAAA-MM-DD HH:MM` ou so o dia). */
function momentoDaViagem(v) {
  if (v == null || v === '') return null;
  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(String(v));
  if (!m) return null;
  return { dia: m[1], hora: m[2] || null, texto: m[2] ? `${m[1]} ${m[2]}` : m[1] };
}

/** Fase5-3: retorno antes da saida -> 400. So com as duas datas; se uma delas nao tem hora, compara so o dia. */
function conferirDataDoRetorno(dataSaida, dataRetorno) {
  const s = momentoDaViagem(dataSaida);
  const r = momentoDaViagem(dataRetorno);
  if (!s || !r) return;
  const anterior = s.hora && r.hora ? `${r.dia} ${r.hora}` < `${s.dia} ${s.hora}` : r.dia < s.dia;
  if (anterior) throw erro(400, `Data/hora do retorno anterior à saída (${s.texto}).`);
}

/** RN-F1.07 (A5): retorno abaixo da saida e a "VERIFICAR KM" da planilha. */
function conferirKmDoRetorno(kmSaida, kmRetorno) {
  if (kmSaida != null && kmRetorno != null && Number(kmRetorno) < Number(kmSaida)) {
    throw erro(400, `KM do retorno (${Number(kmRetorno)}) menor que o KM da saída (${Number(kmSaida)}). Confira o hodômetro.`);
  }
}

async function createViagem(db, user, dataBruta, opcoes) {
  const data = await forcarMotoristaDoVinculo(db, user, dataBruta || {}); // RN-F1.19
  conferirQuemDecideAViagem(user, data.status); // RN-F1.20
  if (!data.veiculo_id) {
    const err = new Error('Veículo é obrigatório');
    err.status = 400;
    throw err;
  }
  // Frota Etapa 12 (RN-F12.01/02/04): torto -> 400 (antes NaN gravava NULL; '' gravava 0)
  const kmSaida = lerKmDoGestor(data.km_saida);
  const kmRetorno = lerKmDoGestor(data.km_retorno);
  const kmRodadoPedido = lerKmDoGestor(data.km_rodado);
  conferirKmDoRetorno(kmSaida, kmRetorno);
  const horSaida = numeroOpcional(data.horimetro_saida); // Frota Etapa 3 (RN-F3.15)
  const horRetorno = numeroOpcional(data.horimetro_retorno);
  conferirHorimetroDoRetorno(horSaida, horRetorno);
  conferirDataDoRetorno(data.data_saida, data.data_retorno); // Fase5-3
  const condutor = lerCondutor(data.condutor_nome); // Frota Etapa 8 (RN-F8.20): opcional no gestor
  // Frota Etapa 9 (RN-F9.10/11, B89 desfaz a B79): o gestor escolhe o destino da lista. Sem destino_id, o texto como antes (compat).
  const destinoIdPedido = lerDestinoIdDaViagem(data.destino_id);
  const status = data.status || 'solicitada';
  return naFilaDeViagens(async () => {
    // RN-F9.10: resolvido DENTRO da fila (como o portal, RN-F8.31) — desativado no meio -> 400; com id e texto, o id manda
    const dest = destinoIdPedido != null ? await destinoAtivoDaViagem(db, destinoIdPedido) : null;
    if (status === 'em_andamento') {
      await conferirViagemUnica(db, { veiculoId: data.veiculo_id, motoristaId: data.motorista_id });
    }
    // Etapa 357 (B36, RN-357.01): dentro da fila (o veiculo da hora), depois das duras; vale a ULTIMA leitura — o retorno, se veio
    await conferirLeiturasDoGestor(db, opcoes, data.veiculo_id, { km: kmRetorno ?? kmSaida, horimetro: horRetorno ?? horSaida },
      data.confirmar_km_menor);
    const r = await dbRun(db, `INSERT INTO frotas_viagens
      (veiculo_id, motorista_id, data_saida, data_retorno, km_saida, km_retorno, km_rodado,
       destino, finalidade, setor, status, observacoes, solicitante_id, solicitante_nome, origem, horimetro_saida, horimetro_retorno,
       condutor_nome, destino_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      data.veiculo_id, data.motorista_id || null, data.data_saida || null, data.data_retorno || null,
      kmSaida, kmRetorno,
      kmRodadoPedido != null ? kmRodadoPedido : (kmSaida != null && kmRetorno != null ? kmRetorno - kmSaida : null),
      dest ? dest.nome : (data.destino || null), data.finalidade || null,
      data.setor || null, status, data.observacoes || null,
      user?.id || null, user?.nome || user?.name || null, origemDaViagem(data.origem, null), horSaida, horRetorno,
      condutor, dest ? dest.id : null,
    ]);
    if (kmRetorno != null) await updateKmVeiculoSeMaior(db, data.veiculo_id, kmRetorno);
    if (horRetorno != null) await updateHorimetroVeiculoSeMaior(db, data.veiculo_id, horRetorno);
    return dbGet(db, 'SELECT * FROM frotas_viagens WHERE id = ?', [r.lastID]);
  });
}

/**
 * Frota Etapa 9 (RN-F9.24, RN-F9.20): a tela do gestor deixou de mandar `origem` (vira a linha fixa "Saindo de: GMP — <endereco>").
 * Origem que veio (texto nao vazio) vale; senao a gravada; sem nenhuma, o texto GMP (ORIGEM_PADRAO) — no POST e na viagem antiga com
 * origem NULL (o que a tela fazia desde o ajuste 18 da Etapa 8 passa a ser do servidor). Uma origem antiga diferente de GMP fica.
 */
function origemDaViagem(pedida, gravada) {
  const { ORIGEM_PADRAO } = require('./schema');
  if (typeof pedida === 'string' && pedida.trim()) return pedida;
  return gravada || ORIGEM_PADRAO;
}

/**
 * Frota Etapa 9 (RN-F9.12, A3/A5) — o destino no PUT da viagem, chamado DENTRO da fila:
 *  - destino_id ausente/null/'' -> o texto `destino` como antes (ausente mantem); o destino_id gravado fica, salvo quando o texto
 *    mudou (o id deixaria de nomear o destino gravado — a referencia cai);
 *  - destino_id igual ao gravado (comparado depois de Number) -> mantem nome e id, mesmo desativado ou renomeado depois (a viagem
 *    antiga continua editavel e nao e renomeada);
 *  - outro id -> destino ATIVO (grava o nome da hora) ou 400 `Destino não encontrado`.
 */
async function destinoDoPutDaViagem(db, current, data) {
  const pedido = lerDestinoIdDaViagem(data.destino_id);
  if (pedido == null) {
    const destino = data.destino ?? current.destino;
    return { destino, destinoId: destino === current.destino ? current.destino_id : null };
  }
  if (current.destino_id != null && pedido === Number(current.destino_id)) {
    return { destino: current.destino, destinoId: current.destino_id };
  }
  const d = await destinoAtivoDaViagem(db, pedido);
  return { destino: d.nome, destinoId: d.id };
}

async function updateViagem(db, id, dataBruta, user) {
  return naFilaDeViagens(async () => {
    const current = await dbGet(db, 'SELECT * FROM frotas_viagens WHERE id = ?', [id]);
    if (!current) {
      const err = new Error('Viagem não encontrada');
      err.status = 404;
      throw err;
    }
    const data = await conferirDonoPorMotorista(db, user, current, dataBruta); // RN-F1.15 / RN-F1.19
    if (data.status != null && data.status !== current.status) conferirQuemDecideAViagem(user, data.status); // RN-F1.20
    // Frota Etapa 12 (RN-F12.02/03/04): torto -> 400; igual ao gravado passa; nao informado mantem (antes '' gravava 0)
    let kmRodado = kmDoPut(data.km_rodado, current.km_rodado) ?? null;
    const kmSaida = kmDoPut(data.km_saida, current.km_saida) ?? current.km_saida;
    const kmRetorno = kmDoPut(data.km_retorno, current.km_retorno) ?? current.km_retorno;
    conferirKmDoRetorno(kmSaida, kmRetorno);
    // Frota Etapa 3 (RN-F3.15): como o km — null/ausente no corpo mantem o gravado (o formulario manda null em campo vazio)
    const horSaida = numeroOpcional(data.horimetro_saida) ?? current.horimetro_saida;
    const horRetorno = numeroOpcional(data.horimetro_retorno) ?? current.horimetro_retorno;
    conferirHorimetroDoRetorno(horSaida, horRetorno);
    const dataSaida = data.data_saida ?? current.data_saida;
    const dataRetorno = data.data_retorno ?? current.data_retorno;
    conferirDataDoRetorno(dataSaida, dataRetorno); // Fase5-3
    if (kmRodado == null && kmSaida != null && kmRetorno != null) {
      kmRodado = kmRetorno - kmSaida;
    }
    const veiculoId = data.veiculo_id ?? current.veiculo_id;
    const motoristaId = data.motorista_id ?? current.motorista_id;
    const status = data.status ?? current.status;
    // Frota Etapa 8 (RN-F8.20, ajuste 8 / B80): como o km — null, '' ou ausente mantem o gravado (a tela manda null no campo vazio);
    // o condutor nao se apaga pela tela do gestor, corrige-se digitando outro
    const condutor = lerCondutor(data.condutor_nome) ?? current.condutor_nome;
    const { destino, destinoId } = await destinoDoPutDaViagem(db, current, data); // Frota Etapa 9 (RN-F9.10/12, A3/A5)
    if (status === 'em_andamento') {
      await conferirViagemUnica(db, { veiculoId, motoristaId, excetoId: Number(id) });
    }
    await dbRun(db, `UPDATE frotas_viagens SET
      veiculo_id=?, motorista_id=?, data_saida=?, data_retorno=?, km_saida=?, km_retorno=?, km_rodado=?,
      destino=?, finalidade=?, setor=?, status=?, observacoes=?, origem=?, horimetro_saida=?, horimetro_retorno=?, condutor_nome=?,
      destino_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`, [
      veiculoId, motoristaId,
      dataSaida, dataRetorno,
      kmSaida, kmRetorno, kmRodado != null ? kmRodado : current.km_rodado,
      destino, data.finalidade ?? current.finalidade, data.setor ?? current.setor,
      status, data.observacoes ?? current.observacoes, origemDaViagem(data.origem, current.origem), horSaida, horRetorno, condutor,
      destinoId, id,
    ]);
    if (kmRetorno != null) {
      await updateKmVeiculoSeMaior(db, veiculoId, kmRetorno);
    }
    if (horRetorno != null) await updateHorimetroVeiculoSeMaior(db, veiculoId, horRetorno);
    return dbGet(db, 'SELECT * FROM frotas_viagens WHERE id = ?', [id]);
  });
}

async function aprovarViagem(db, id, user) {
  const viagem = await dbGet(db, 'SELECT * FROM frotas_viagens WHERE id = ?', [id]);
  if (!viagem) {
    const err = new Error('Viagem não encontrada');
    err.status = 404;
    throw err;
  }
  // RN-F1.17 (A4): aprovar uma concluida a fazia voltar para "aprovada" (e reabrir no painel). O status vai no WHERE da gravacao.
  const r = await dbRun(db, `UPDATE frotas_viagens SET status='aprovada', aprovador_id=?, aprovador_nome=?,
    data_aprovacao=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status = 'solicitada'`, [
    user?.id || null, user?.nome || user?.name || null, id,
  ]);
  if (!r.changes) throw erro(409, 'Só é possível aprovar viagem solicitada');
  return dbGet(db, 'SELECT * FROM frotas_viagens WHERE id = ?', [id]);
}

// ── Destinos (Frota Etapa 8, RN-F8.27..30; endereco estruturado na Etapa 9, RN-F9.01..08) ─────────

const MSG_DESTINO_NOME = 'Informe o nome do destino';
const MSG_DESTINO_NOME_LONGO = 'Nome do destino: no máximo 120 caracteres';
const MSG_DESTINO_404 = 'Destino não encontrado';
const MSG_DESTINO_DUP = 'Destino já cadastrado';

/** Frota Etapa 9 (RN-F9.04): as 27 siglas. */
const UFS_BRASIL = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ',
  'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
/** RN-F9.07: as 7 chaves do endereco do destino. */
const CHAVES_ENDERECO_DESTINO = ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'];

/** RN-F8.27 (ajuste 9): so string conta (123 / {} nao viram "123" / "[object Object]"); aparado e com os espacos internos colapsados. */
function normalizarNomeDestino(v) {
  if (typeof v !== 'string') throw erro(400, MSG_DESTINO_NOME);
  const nome = v.trim().replace(/\s+/g, ' ');
  if (!nome) throw erro(400, MSG_DESTINO_NOME);
  if (nome.length > 120) throw erro(400, MSG_DESTINO_NOME_LONGO);
  return nome;
}

/** Frota Etapa 9 (RN-F9.05): nao-string = ausente (''); aparado; espacos internos colapsados. */
function textoDoEndereco(v) {
  return typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
}

/** RN-F9.03: so os digitos contam; nenhum digito (ex. "-") = ausente (null); 8 digitos -> `00000-000`; senao 400. */
function normalizarCepDestino(v) {
  const dig = textoDoEndereco(v).replace(/\D/g, '');
  if (!dig) return null;
  if (dig.length !== 8) throw erro(400, 'CEP deve ter 8 dígitos');
  return `${dig.slice(0, 5)}-${dig.slice(5)}`;
}

function campoObrigatorioDoEndereco(v, msgVazio, max, msgLongo) {
  const t = textoDoEndereco(v);
  if (!t) throw erro(400, msgVazio);
  if (t.length > max) throw erro(400, msgLongo);
  return t;
}

/**
 * Frota Etapa 9 (RN-F9.02..05): confere o endereco na ordem do contrato (cep, rua, numero, complemento, bairro, cidade, UF) e devolve
 * as 7 colunas normalizadas (cep/complemento vazios -> null). B91: o servidor nao consulta a ViaCEP nem confere CEP x cidade.
 */
function validarEnderecoDestino(e) {
  const cep = normalizarCepDestino(e.cep);
  const logradouro = campoObrigatorioDoEndereco(e.logradouro, 'Informe a rua (logradouro) do destino', 150,
    'Rua: no máximo 150 caracteres');
  const numero = campoObrigatorioDoEndereco(e.numero, 'Informe o número (ou S/N)', 20, 'Número: no máximo 20 caracteres');
  const complemento = textoDoEndereco(e.complemento) || null;
  if (complemento && complemento.length > 60) throw erro(400, 'Complemento: no máximo 60 caracteres');
  const bairro = campoObrigatorioDoEndereco(e.bairro, 'Informe o bairro do destino', 80, 'Bairro: no máximo 80 caracteres');
  const cidade = campoObrigatorioDoEndereco(e.cidade, 'Informe a cidade do destino', 80, 'Cidade: no máximo 80 caracteres');
  const uf = textoDoEndereco(e.uf).toUpperCase();
  if (!uf) throw erro(400, 'Informe o estado (UF) do destino');
  if (!UFS_BRASIL.includes(uf)) throw erro(400, 'Estado (UF) inválido');
  return { cep, logradouro, numero, complemento, bairro, cidade, uf };
}

/** RN-F9.06: `Logradouro, Número[ - Complemento], Bairro, Cidade/UF[, CEP 00000-000]`. */
function montarEnderecoDestino(e) {
  return `${e.logradouro}, ${e.numero}${e.complemento ? ` - ${e.complemento}` : ''}, ${e.bairro}, ${e.cidade}/${e.uf}`
    + (e.cep ? `, CEP ${e.cep}` : '');
}

async function destinoAtivoDeMesmoNome(db, nome) {
  return dbGet(db, 'SELECT * FROM frotas_destinos WHERE nome = ? COLLATE NOCASE AND ativo = 1 ORDER BY id LIMIT 1', [nome]);
}

/**
 * O 409 do contrato com a linha existente em `extra.destino` (o handleError a espalha no corpo), para a tela selecionar o que ja
 * havia. So o que a tela usa (rev. B, nota 8: nao o criado_por de outra pessoa); Etapa 9 (A4): + cidade e uf.
 */
function erroDestinoDuplicado(existente) {
  const err = erro(409, MSG_DESTINO_DUP, 'DESTINO_DUPLICADO');
  if (existente) {
    err.extra = { destino: {
      id: existente.id, nome: existente.nome, endereco: existente.endereco, cidade: existente.cidade, uf: existente.uf,
      ativo: existente.ativo,
    } };
  }
  return err;
}

/**
 * RN-F8.28 (ajuste T-1, ponto 7): a duplicidade e decidida pelo indice parcial `ux_frotas_destinos_nome_ativo` (UNIQUE nome COLLATE
 * NOCASE WHERE ativo = 1); o SQLITE_CONSTRAINT vira o 409 do contrato. A mensagem do SQLite e `UNIQUE constraint failed:
 * frotas_destinos.nome` (ajuste 17). Desde a Etapa 9 (A8) o POST confere o nome antes do endereco; o indice fica como rede da corrida.
 */
async function traduzirDestinoDuplicado(db, e, nome) {
  if (!e || e.code !== 'SQLITE_CONSTRAINT' || !/frotas_destinos\.nome/.test(String(e.message))) return e;
  // Fase 5 (rev. A, achado 6): o outro foi desativado entre o INSERT e esta releitura — continua 409 (sem a linha), nunca 500 cru
  return erroDestinoDuplicado(await destinoAtivoDeMesmoNome(db, nome));
}

/**
 * RN-F8.29: ativos por nome; `inativos` truthy ('1'/'true'/true) inclui os desativados. Etapa 9 (RN-F9.08, A7): `search` em nome,
 * endereco, cidade, bairro e CEP — o CEP tambem sem o hifen, para "09844100" achar o gravado "09844-100".
 */
async function listDestinos(db, { search, inativos } = {}) {
  const comInativos = inativos === true || inativos === 1 || inativos === '1' || inativos === 'true';
  let sql = 'SELECT * FROM frotas_destinos WHERE 1=1';
  const params = [];
  if (!comInativos) sql += ' AND ativo = 1';
  const s = buildSearchWhere(['nome', 'endereco', 'cidade', 'bairro', 'cep', "REPLACE(cep, '-', '')"], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY nome COLLATE NOCASE, id';
  return dbAll(db, sql, params);
}

/**
 * Frota Etapa 9 (RN-F9.02..06, A8): nome -> nome ja ativo (409 com o existente, mesmo sem endereco: o "+" do motorista seleciona o
 * que ja havia) -> endereco. O `endereco` do corpo e ignorado: e montado aqui.
 */
async function createDestino(db, user, body) {
  const b = body || {};
  const nome = normalizarNomeDestino(b.nome);
  const existente = await destinoAtivoDeMesmoNome(db, nome);
  if (existente) throw erroDestinoDuplicado(existente);
  const e = validarEnderecoDestino(b);
  let r;
  try {
    r = await dbRun(db, `INSERT INTO frotas_destinos
      (nome, endereco, cep, logradouro, numero, complemento, bairro, cidade, uf, ativo, criado_por_id, criado_por_nome)
      VALUES (?,?,?,?,?,?,?,?,?,1,?,?)`,
    [nome, montarEnderecoDestino(e), e.cep, e.logradouro, e.numero, e.complemento, e.bairro, e.cidade, e.uf,
      user?.id || null, user?.nome || user?.name || null]);
  } catch (err) {
    throw await traduzirDestinoDuplicado(db, err, nome);
  }
  return dbGet(db, 'SELECT * FROM frotas_destinos WHERE id = ?', [r.lastID]);
}

/**
 * Frota Etapa 9 (RN-F9.07, A1/A2). Sem nenhuma das 7 chaves (presente = `!== undefined`) o endereco nao muda (devolve null). Com
 * alguma, o endereco final e o corpo por cima do gravado (cep/complemento null ou '' apagam; nos obrigatorios, vazio cai no
 * `Informe...`) e passa pela regua inteira. A2 (B92): destino ANTIGO (gravado sem logradouro) com as chaves presentes todas vazias — o
 * que a tela manda ao so renomear/reativar — fica com o endereco antigo; destino que ja tem endereco estruturado nao pode esvazia-lo.
 */
function enderecoDoPut(current, b) {
  const presentes = CHAVES_ENDERECO_DESTINO.filter((k) => b[k] !== undefined);
  if (!presentes.length) return null;
  const antigo = !textoDoEndereco(current.logradouro);
  const vazia = (k) => (k === 'cep' ? !textoDoEndereco(b[k]).replace(/\D/g, '') : !textoDoEndereco(b[k]));
  if (antigo && presentes.every(vazia)) return null;
  const final = {};
  for (const k of CHAVES_ENDERECO_DESTINO) final[k] = b[k] !== undefined ? b[k] : current[k];
  return validarEnderecoDestino(final);
}

/** RN-F8.30 (ajuste T-7): inexistente -> 404; nome/endereco/ativo opcionais; reativar com o nome ja ativo em outro -> o mesmo 409. */
async function updateDestino(db, id, body) {
  const current = await dbGet(db, 'SELECT * FROM frotas_destinos WHERE id = ?', [id]);
  if (!current) throw erro(404, MSG_DESTINO_404);
  const b = body || {};
  const nome = b.nome === undefined ? current.nome : normalizarNomeDestino(b.nome);
  const novo = enderecoDoPut(current, b); // Frota Etapa 9 (RN-F9.07); o `endereco` do corpo e ignorado (RN-F9.06)
  const e = novo || current;
  const endereco = novo ? montarEnderecoDestino(novo) : current.endereco;
  // Fase 5 (rev. A, achado 4): null/'' (a opcao vazia "Selecione..." do formulario) mantem; fora de 0/1 -> 400. Antes, tudo que nao
  // era 1 desativava o destino em silencio.
  let ativo = bit01(current.ativo);
  if (b.ativo !== undefined && b.ativo !== null && b.ativo !== '') {
    if (![0, 1, '0', '1', true, false].includes(b.ativo)) throw erro(400, 'Status inválido. Use 1 (ativo) ou 0 (desativado).');
    ativo = bit01(b.ativo);
  }
  try {
    await dbRun(db, `UPDATE frotas_destinos SET nome = ?, endereco = ?, cep = ?, logradouro = ?, numero = ?, complemento = ?,
      bairro = ?, cidade = ?, uf = ?, ativo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [nome, endereco, e.cep, e.logradouro, e.numero, e.complemento, e.bairro, e.cidade, e.uf, ativo, id]);
  } catch (err) {
    throw await traduzirDestinoDuplicado(db, err, nome);
  }
  return dbGet(db, 'SELECT * FROM frotas_destinos WHERE id = ?', [id]);
}

/**
 * Frota Etapa 9 (RN-F9.10/12, A3): `destino_id` da viagem do gestor. Ausente/null/'' -> null; numero ou texto so de digitos (como o
 * `resolverDestino` do portal) -> Number; o resto (0, negativo, 1.5, 'abc', objeto) -> 400 `Destino não encontrado`.
 */
function lerDestinoIdDaViagem(v) {
  if (v === undefined || v === null || v === '') return null;
  const id = typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim())) ? Number(v) : NaN;
  if (!Number.isInteger(id) || id <= 0) throw erro(400, MSG_DESTINO_404);
  return id;
}

/** RN-F9.10: destino ATIVO pelo id (chamado DENTRO da fila de viagens: desativado no meio -> 400). */
async function destinoAtivoDaViagem(db, id) {
  const d = await dbGet(db, 'SELECT id, nome FROM frotas_destinos WHERE id = ? AND ativo = 1', [id]);
  if (!d) throw erro(400, MSG_DESTINO_404);
  return d;
}

/**
 * Frota Etapa 9 (RN-F9.21, B94): o endereco da GMP, lido na hora de Configuracoes -> Empresa (o mesmo cadastro que o pedido de compra
 * usa em `compras/opcoesPedido.enderecoDaEmpresa`, com outro formato): `<endereco>, <cidade>/<UF>, CEP <cep>`, partes vazias saem.
 * Tabela ausente (o harness nao cria `configuracoes`) ou qualquer erro de leitura -> '' (a tela so nao mostra a linha), nunca 500.
 */
async function enderecoDaOrigem(db) {
  let rows;
  try {
    rows = await dbAll(db, `SELECT chave, valor FROM configuracoes
      WHERE chave IN ('empresa_endereco', 'empresa_cidade', 'empresa_estado', 'empresa_cep')`);
  } catch (e) {
    return '';
  }
  const c = Object.fromEntries(rows.map((r) => [r.chave, r.valor == null ? '' : String(r.valor).trim()]));
  const cidade = c.empresa_cidade || '';
  const uf = (c.empresa_estado || '').toUpperCase();
  const cidadeUf = cidade && uf ? `${cidade}/${uf}` : (cidade || uf);
  const digCep = (c.empresa_cep || '').replace(/\D/g, '');
  // Frota Etapa 12 (C28, RN-F12.09, B108): CEP sem 8 digitos sai da linha (antes saia cru: "CEP 123")
  const cep = digCep.length === 8 ? `${digCep.slice(0, 5)}-${digCep.slice(5)}` : '';
  return [c.empresa_endereco || '', cidadeUf, cep ? `CEP ${cep}` : ''].filter(Boolean).join(', ');
}

/** RN-F8.30: exclusao logica — a viagem guarda o nome da hora e o historico fica; inexistente -> 404 (ajuste T-7). */
async function deleteDestino(db, id) {
  const current = await dbGet(db, 'SELECT id FROM frotas_destinos WHERE id = ?', [id]);
  if (!current) throw erro(404, MSG_DESTINO_404);
  await dbRun(db, 'UPDATE frotas_destinos SET ativo = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
  return { success: true };
}

async function deleteViagem(db, id) {
  await dbRun(db, 'DELETE FROM frotas_viagens WHERE id = ?', [id]);
  return { success: true };
}

// ── Checklists ───────────────────────────────────────────────────────────────

function lerJson(texto, padrao) {
  if (texto == null || texto === '') return padrao;
  try { return JSON.parse(texto); } catch (e) { return padrao; }
}

/** Frotas Etapa 1: a linha de frotas_checklists com `itens` (objeto) e `avarias` (array) no lugar do JSON cru. */
function registroComItens(row) {
  if (!row) return row;
  const { itens_json: itensJson, avarias_json: avariasJson, ...resto } = row;
  return { ...resto, itens: lerJson(itensJson, null), avarias: lerJson(avariasJson, []) };
}

/** RN-F1.01: chaves e respostas dos 12 itens. Lanca 400 `Item de checklist inválido: <chave>`. */
function validarItens(itens) {
  const { ITENS_CHECKLIST, RESPOSTAS_ITEM } = require('./schema');
  if (itens == null) return {};
  if (typeof itens !== 'object' || Array.isArray(itens)) {
    const err = new Error('Item de checklist inválido: itens');
    err.status = 400;
    throw err;
  }
  const chaves = new Set(ITENS_CHECKLIST.map((i) => i.chave));
  const limpo = {};
  for (const [k, v] of Object.entries(itens)) {
    if (!chaves.has(k) || !RESPOSTAS_ITEM.includes(v)) {
      const err = new Error(`Item de checklist inválido: ${k}`);
      err.status = 400;
      throw err;
    }
    limpo[k] = v;
  }
  return limpo;
}

/** RN-F1.01 / Fase5-6: avarias = lista de {vista, tipo, descricao?} validas; a rota do gestor e o portal usam a mesma. 400 `Avaria inválida`. */
function validarAvarias(v) {
  const { VISTAS_AVARIA, TIPOS_AVARIA } = require('./schema');
  const invalida = () => erro(400, 'Avaria inválida');
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw invalida();
  return v.map((a) => {
    if (!a || typeof a !== 'object' || !VISTAS_AVARIA.includes(a.vista) || !TIPOS_AVARIA.includes(a.tipo)) throw invalida();
    if (a.descricao != null && typeof a.descricao !== 'string') throw invalida();
    const limpa = { vista: a.vista, tipo: a.tipo };
    if (a.descricao) limpa.descricao = a.descricao;
    return limpa;
  });
}

/**
 * Grava uma linha de frotas_checklists — a rota antiga do gestor e o portal (saida/retorno/inspecao) passam por aqui.
 * Com `itens` (os 12): situacao pela RN-F1.02 e os 7 *_ok legados derivados (FALHA -> 0, OK/NA -> 1, ausente -> nulo;
 * extintor e limpeza, que o papel nao tem, -> 1). Sem `itens`: os 7 *_ok como vieram (ausente -> nulo, A3) e situacao pela F2-7.
 * `aprovado` = 1 so se OK.
 */
async function inserirRegistro(db, user, r) {
  const { ITENS_LEGADOS, LEGADO_DE_ITEM, situacaoDoRegistro } = require('./schema');
  const temItens = r.itens != null;
  let legados;
  let situacao;
  if (temItens) {
    legados = Object.fromEntries(ITENS_LEGADOS.map((k) => {
      const chave = LEGADO_DE_ITEM[k];
      if (!chave) return [k, 1];
      const v = r.itens[chave];
      return [k, v === 'FALHA' ? 0 : (v === 'OK' || v === 'NA') ? 1 : null];
    }));
    situacao = situacaoDoRegistro({ itens: r.itens, avarias: r.avarias });
  } else {
    const bool = (v) => (v === 0 || v === false || v === '0' ? 0 : v === 1 || v === true || v === '1' ? 1 : null);
    legados = Object.fromEntries(ITENS_LEGADOS.map((k) => [k, bool(r.legados?.[k])]));
    situacao = situacaoDoRegistro({ legados, avarias: r.avarias });
  }
  const ins = await dbRun(db, `INSERT INTO frotas_checklists
    (veiculo_id, motorista_id, data_checklist, pneus_ok, oleo_ok, luzes_ok, freios_ok,
     extintor_ok, documentos_ok, limpeza_ok, observacoes, aprovado, usuario_id, usuario_nome,
     tipo_registro, km, horario, nivel_combustivel, itens_json, avarias_json, status_geral, viagem_id, horimetro)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    r.veiculo_id, r.motorista_id || null, r.data_checklist,
    ...ITENS_LEGADOS.map((k) => legados[k]), r.observacoes || null, situacao === 'OK' ? 1 : 0,
    user?.id || null, user?.nome || user?.name || null,
    r.tipo_registro || 'inspecao', r.km != null ? Number(r.km) : null, r.horario || null, r.nivel_combustivel || null,
    temItens ? JSON.stringify(r.itens) : null, JSON.stringify(Array.isArray(r.avarias) ? r.avarias : []),
    situacao, r.viagem_id || null, r.horimetro != null ? Number(r.horimetro) : null, // Frota Etapa 3 (RN-F3.04)
  ]);
  return registroComItens(await dbGet(db, 'SELECT * FROM frotas_checklists WHERE id = ?', [ins.lastID]));
}

async function listChecklists(db, { search, veiculo_id, data_inicio, data_fim } = {}, user) {
  const f = filtroDoPeriodo('substr(c.data_checklist, 1, 10)', lerPeriodo({ data_inicio, data_fim })); // Etapa 378 (RN-378.01): a data do checklist
  const esc = await escopoDoUsuario(db, user); // RN-F1.14
  // Frota Etapa 6 (RN-F6.05): a descricao da manutencao ligada ao tratamento (null se nao ha ou se ela foi excluida). Para quem tem
  // escopo (motorista), null: ele so ve as manutencoes que lancou (listManutencoes) — Fase 2, 6 (B63).
  let sql = `SELECT c.*, v.placa, m.nome as motorista_nome, ${esc ? 'NULL' : 'mt.descricao'} AS pendencia_manutencao_descricao
    FROM frotas_checklists c
    JOIN frotas_veiculos v ON c.veiculo_id = v.id
    LEFT JOIN frotas_motoristas m ON c.motorista_id = m.id
    LEFT JOIN frotas_manutencoes mt ON mt.id = c.pendencia_manutencao_id
    WHERE 1=1`;
  const params = [];
  if (esc) {
    if (!esc.motoristaId) return [];
    sql += ' AND c.motorista_id = ?';
    params.push(esc.motoristaId);
  }
  if (veiculo_id) { sql += ' AND c.veiculo_id = ?'; params.push(veiculo_id); }
  sql += f.sql;
  params.push(...f.params);
  const s = buildSearchWhere(['v.placa', 'c.observacoes'], search);
  sql += s.clause;
  params.push(...s.params);
  sql += ' ORDER BY c.data_checklist DESC, c.horario DESC, c.id DESC';
  return (await dbAll(db, sql, params)).map(registroComItens);
}

async function createChecklist(db, user, dataBruta) {
  const data = await forcarMotoristaDoVinculo(db, user, dataBruta || {}); // RN-F1.19
  if (!data.veiculo_id || !data.data_checklist) {
    const err = new Error('Veículo e data são obrigatórios');
    err.status = 400;
    throw err;
  }
  const itens = data.itens != null ? validarItens(data.itens) : null;
  const { ITENS_LEGADOS } = require('./schema');
  return inserirRegistro(db, user, {
    veiculo_id: data.veiculo_id,
    motorista_id: data.motorista_id,
    data_checklist: data.data_checklist,
    observacoes: data.observacoes,
    tipo_registro: 'inspecao',
    km: lerKmDoGestor(data.km), // Frota Etapa 12 (RN-F12.02): torto -> 400 (antes NaN gravava NULL)
    itens,
    avarias: validarAvarias(data.avarias), // Fase5-6: antes gravava qualquer coisa e a planilha saia "undefined: undefined"
    legados: Object.fromEntries(ITENS_LEGADOS.map((k) => [k, data[k]])),
  });
}

async function deleteChecklist(db, id) {
  await dbRun(db, 'DELETE FROM frotas_checklists WHERE id = ?', [id]);
  return { success: true };
}

// ── Dashboard e alertas ──────────────────────────────────────────────────────

/**
 * Etapa 164 (RN-164.01 a .05, B1046, C409): todas as reguas contam do `hoje` de Brasilia, lido UMA vez (o painel passa o dele) e como
 * parametro — as colunas sao so de data (`type="date"`), entao sem modificador de fuso. Antes, `date('now')` = o dia UTC: das 21h a
 * meia-noite, o de amanha.
 */
/** RN-F3.14: a leitura que a revisao compara — horimetro na maquina, km no resto (alias `v` = frotas_veiculos). */
const LEITURA_SQL = "(CASE WHEN v.tipo_medicao = 'horimetro' THEN COALESCE(v.horimetro_atual, 0) ELSE v.km_atual END)";
const FOLGA_SQL = "(CASE WHEN v.tipo_medicao = 'horimetro' THEN 50 ELSE 500 END)";

/**
 * Etapa 356 (C412, RN-356.01/02): a revisao que vale de cada veiculo (alias `m` = frotas_manutencoes) e a mais recente COM proxima
 * revisao — as feitas (status diferente de 'agendada') antes das planejadas, depois a data da manutencao e, no empate, o id. Antes o
 * alerta e o cartao liam todas: registrada a revisao nova, a antiga continuava critica. Uma funcao so (`REVISAO_VIGENTE_SQL`) para os dois.
 */
const REVISAO_VIGENTE_SQL = `m.id = (SELECT m2.id FROM frotas_manutencoes m2
  WHERE m2.veiculo_id = m.veiculo_id AND (m2.proxima_revisao_data IS NOT NULL OR m2.proxima_revisao_km IS NOT NULL)
  ORDER BY CASE WHEN m2.status = 'agendada' THEN 1 ELSE 0 END, substr(COALESCE(m2.data_manutencao, ''), 1, 10) DESC, m2.id DESC
  LIMIT 1)`;

/**
 * Etapa 357 (D12, RN-357.08): a regra do consumo baixo da maquina, NUMA funcao so (trocar o limiar e trocar uma constante). O L/h de um
 * abastecimento abaixo de LIMIAR_CONSUMO_MAQUINA (50%) do esperado alerta; sem o esperado (ou sem L/h calculado), nao. Abaixo, e nao
 * acima: litros por hora muito menores que o normal costumam ser horimetro ou litros digitados errado, ou combustivel que nao foi para
 * a maquina — decisao registrada na B125 da Frota (este comentario dizia B123: estava errado). O ACIMA ganhou regra propria na Etapa 376.
 */
const LIMIAR_CONSUMO_MAQUINA = 0.5;
function consumoMaquinaAbaixoDoEsperado(litrosPorHoraDoAbastecimento, esperado) {
  if (litrosPorHoraDoAbastecimento == null || esperado == null) return false;
  const l = Number(litrosPorHoraDoAbastecimento);
  const e = Number(esperado);
  if (!Number.isFinite(l) || !Number.isFinite(e) || e <= 0) return false;
  return l < e * LIMIAR_CONSUMO_MAQUINA;
}
const duasCasasBR = (n) => Number(n).toFixed(2).replace('.', ',');

/**
 * Etapa 376 (C34, RN-376.07, B1858): o consumo ALTO da maquina — o espelho do baixo: metade A MAIS que o esperado (1,5x), como o baixo e
 * metade a menos. Recebe a linha do litrosPorHora. O intervalo curto nao conta (completar o tanque 1 h depois da 20 L/h sem vazamento
 * nenhum), nem o anterior com data depois do proprio (um dos horimetros foi digitado errado).
 */
const LIMIAR_CONSUMO_ALTO_MAQUINA = 1.5;
const HORAS_MINIMAS_CONSUMO_ALTO = 5;
function consumoMaquinaAcimaDoEsperado(consumo, esperado) {
  if (!consumo || consumo.consumo_litros_hora == null || consumo.anterior_depois) return false;
  const e = Number(esperado);
  if (!Number.isFinite(e) || e <= 0) return false;
  return Number(consumo.horas_desde_anterior) >= HORAS_MINIMAS_CONSUMO_ALTO
    && Number(consumo.consumo_litros_hora) > e * LIMIAR_CONSUMO_ALTO_MAQUINA;
}

/**
 * Etapa 376 (C4, RN-376.01, B1856): ha quantas horas em andamento a viagem vira alerta. O Frota nao tem tabela de configuracoes; o numero
 * mora so aqui (o titulo do alerta sai dele).
 */
const HORAS_VIAGEM_SEM_RETORNO = 24;

/** O relogio de Brasilia de `agora` como 'AAAA-MM-DD HH:MM:SS' — a mesma forma da saida, para comparar como texto. */
const relogioLocal = (agora) => instanteDoBancoNoFuso(agora.toISOString().slice(0, 19).replace('T', ' '));

/**
 * Etapa 376 (RN-376.01): desde quando a viagem esta aberta, no relogio de Brasilia: { momento: 'AAAA-MM-DD HH:MM', hora, lancamento }.
 * A saida digitada ja e hora local. So com o dia, conta do fim dele (pode ter saido a noite: melhor avisar mais tarde que a toa). Sem
 * saida ou com data impossivel, o lancamento (`created_at`, UTC). Nada legivel -> null.
 */
function inicioDaViagem(v) {
  const s = momentoDaViagem(v.data_saida);
  if (s && dataDoBancoBR(s.dia)) return { momento: `${s.dia} ${s.hora || '23:59'}`, hora: s.hora, lancamento: false };
  const c = momentoDaViagem(instanteDoBancoNoFuso(v.created_at));
  return c ? { momento: `${c.dia} ${c.hora || '23:59'}`, hora: c.hora, lancamento: true } : null;
}

const diaEHoraBR = (dia, hora) => `${dia.split('-').reverse().join('/')}${hora ? ` às ${hora}` : ''}`;

/**
 * Etapa 376 (C4, RN-376.01/02): as viagens em andamento ha mais de HORAS_VIAGEM_SEM_RETORNO. Aberta, ela tira o carro da lista da Saida e
 * impede o motorista de sair com outro. Por isso a do veiculo excluido so aparece quando ainda prende um motorista.
 */
async function alertasDeViagemAberta(db, agora) {
  const limite = relogioLocal(new Date(agora.getTime() - HORAS_VIAGEM_SEM_RETORNO * 3600000));
  const abertas = await dbAll(db, `SELECT vi.id, vi.veiculo_id, vi.motorista_id, vi.data_saida, vi.data_retorno, vi.destino, vi.condutor_nome,
      vi.created_at, v.placa, v.ativo AS veiculo_ativo, m.nome AS motorista_nome
    FROM frotas_viagens vi
    JOIN frotas_veiculos v ON vi.veiculo_id = v.id
    LEFT JOIN frotas_motoristas m ON vi.motorista_id = m.id
    WHERE vi.status = 'em_andamento' AND (v.ativo = 1 OR vi.motorista_id IS NOT NULL)`);
  return abertas
    .map((v) => ({ v, inicio: inicioDaViagem(v) }))
    // ha MAIS de 24 h: o minuto da saida, com zero segundos, antes do limite
    .filter(({ inicio }) => inicio && `${inicio.momento}:00` < limite)
    .sort((a, b) => (a.inicio.momento < b.inicio.momento ? -1 : a.inicio.momento > b.inicio.momento ? 1 : a.v.id - b.v.id))
    .map(({ v, inicio }) => {
      const dia = inicio.momento.slice(0, 10);
      const quando = diaEHoraBR(dia, inicio.hora);
      const quem = v.motorista_nome ? `${v.motorista_nome} ` : 'Motorista não informado: ';
      const retorno = momentoDaViagem(v.data_retorno);
      let frase;
      if (inicio.lancamento) frase = `${v.motorista_nome ? `${v.motorista_nome}: ` : quem}viagem lançada em ${quando}, sem a hora da saída, e ainda sem retorno`;
      else if (retorno) frase = `${quem}saiu em ${quando}; retorno em ${diaEHoraBR(retorno.dia, retorno.hora)}, mas a viagem não foi concluída`;
      else frase = `${quem}saiu em ${quando} e ainda não registrou o retorno`;
      const partes = [frase];
      if (v.condutor_nome) partes.push(`Condutor: ${v.condutor_nome}`);
      if (v.destino) partes.push(`Destino: ${v.destino}`);
      return {
        tipo: 'viagem',
        severidade: 'alto',
        titulo: `Viagem aberta há mais de ${HORAS_VIAGEM_SEM_RETORNO} horas — ${v.placa}${v.veiculo_ativo ? '' : ' (veículo excluído)'}`,
        descricao: partes.join(' · '),
        data: dia,
        dias_restantes: null, // nao e vencimento (como o checklist)
        referencia_id: v.id,
        veiculo_id: v.veiculo_id,
        placa: v.placa,
        motorista_nome: v.motorista_nome || null,
      };
    });
}

async function getAlertas(db, hoje = hojeLocalISO(), agora = new Date()) {
  // Etapa 376: primeiro as viagens — entre os alertas de mesma gravidade (a ordenacao final e estavel), a que prende carro e motorista
  const alertas = await alertasDeViagemAberta(db, agora);

  const docs = await dbAll(db, `SELECT d.*, v.placa FROM frotas_documentos d
    JOIN frotas_veiculos v ON d.veiculo_id = v.id
    WHERE d.data_vencimento IS NOT NULL
    AND date(d.data_vencimento) <= date(?, '+' || COALESCE(d.alerta_dias_antes, 30) || ' days')
    AND d.status = 'ativo' ORDER BY d.data_vencimento`, [hoje]);
  docs.forEach((d) => {
    const dias = diasAte(d.data_vencimento, hoje);
    alertas.push({
      tipo: 'documento',
      severidade: dias != null && dias < 0 ? 'critico' : dias != null && dias <= 7 ? 'alto' : 'medio',
      titulo: `${d.tipo.toUpperCase()} — ${d.placa}`,
      descricao: d.descricao || d.numero_documento || 'Documento vencendo',
      data: d.data_vencimento,
      dias_restantes: dias,
      referencia_id: d.id,
      veiculo_id: d.veiculo_id,
    });
  });

  const motoristas = await dbAll(db, `SELECT * FROM frotas_motoristas
    WHERE ativo = 1 AND status = 'ativo' AND cnh_validade IS NOT NULL
    AND date(cnh_validade) <= date(?, '+30 days') ORDER BY cnh_validade`, [hoje]);
  motoristas.forEach((m) => {
    const dias = diasAte(m.cnh_validade, hoje);
    alertas.push({
      tipo: 'cnh',
      severidade: dias != null && dias < 0 ? 'critico' : 'alto',
      titulo: `CNH — ${m.nome}`,
      descricao: `Categoria ${m.cnh_categoria || '-'} vence em ${dataDoBancoBR(String(m.cnh_validade).slice(0, 10)) || m.cnh_validade}`,
      data: m.cnh_validade,
      dias_restantes: dias,
      referencia_id: m.id,
    });
  });

  // Frota Etapa 3 (RN-F3.14): na maquina por horimetro a "proxima revisao" e em horas — compara com o horimetro (folga 50 h, B40)
  const manutencoes = await dbAll(db, `SELECT m.*, v.placa, ${LEITURA_SQL} AS km_atual FROM frotas_manutencoes m
    JOIN frotas_veiculos v ON m.veiculo_id = v.id
    WHERE ((m.proxima_revisao_data IS NOT NULL AND date(m.proxima_revisao_data) <= date(?, '+15 days'))
       OR (m.proxima_revisao_km IS NOT NULL AND ${LEITURA_SQL} >= m.proxima_revisao_km - ${FOLGA_SQL}))
      AND ${REVISAO_VIGENTE_SQL}
    ORDER BY m.proxima_revisao_data`, [hoje]);
  manutencoes.forEach((m) => {
    const dias = diasAte(m.proxima_revisao_data, hoje);
    const kmRestante = m.proxima_revisao_km != null ? m.proxima_revisao_km - (m.km_atual || 0) : null;
    alertas.push({
      tipo: 'manutencao',
      severidade: (dias != null && dias < 0) || (kmRestante != null && kmRestante <= 0) ? 'critico' : 'medio',
      titulo: `Manutenção — ${m.placa}`,
      descricao: m.descricao,
      data: m.proxima_revisao_data,
      dias_restantes: dias,
      km_restante: kmRestante,
      referencia_id: m.id,
      veiculo_id: m.veiculo_id,
    });
  });

  const multas = await dbAll(db, `SELECT mu.*, v.placa FROM frotas_multas mu
    JOIN frotas_veiculos v ON mu.veiculo_id = v.id
    WHERE mu.status_pagamento = 'pendente' AND mu.data_vencimento IS NOT NULL
    AND date(mu.data_vencimento) <= date(?, '+15 days')`, [hoje]);
  multas.forEach((mu) => {
    alertas.push({
      tipo: 'multa',
      severidade: 'alto',
      titulo: `Multa pendente — ${mu.placa}`,
      descricao: mu.descricao || mu.numero_auto,
      data: mu.data_vencimento,
      dias_restantes: diasAte(mu.data_vencimento, hoje),
      referencia_id: mu.id,
      veiculo_id: mu.veiculo_id,
    });
  });

  // Frotas Etapa 1 (RN-F1.10, B3): registro do portal (ou da tela antiga) com PENDENCIA — Falha ou avaria.
  // Frota Etapa 6 (RN-F6.04): so a NAO tratada, e sem a janela de 7 dias — antes o alerta sumia sozinho em 7 dias, consertado ou nao;
  // agora fica ate o gestor tratar (POST /checklists/:id/tratar-pendencia). Veiculo excluido (ativo = 0) nao gera mais o alerta, como no de
  // consumo (Fase 2, 8 — sem a janela, a pendencia dele ficaria para sempre; trata-se pela lista Checklist).
  const { ITENS_CHECKLIST } = require('./schema');
  const pendencias = await dbAll(db, `SELECT c.*, v.placa, m.nome AS motorista_nome FROM frotas_checklists c
    JOIN frotas_veiculos v ON c.veiculo_id = v.id
    LEFT JOIN frotas_motoristas m ON c.motorista_id = m.id
    WHERE c.status_geral = 'PENDENCIA' AND c.pendencia_tratada_em IS NULL AND v.ativo = 1
    ORDER BY c.data_checklist ASC, c.id ASC`); // Fase 5 (Etapa 6): a MAIS ANTIGA primeiro — o painel corta em 15 e, com a mais nova
  // primeiro, a falha mais atrasada era a que sumia do painel (a ordenacao final por severidade e estavel)
  pendencias.forEach((row) => {
    const c = registroComItens(row);
    const falhas = c.itens ? ITENS_CHECKLIST.filter((i) => c.itens[i.chave] === 'FALHA').map((i) => i.rotulo) : [];
    const partes = [];
    if (falhas.length) partes.push(`Falha: ${falhas.join(', ')}`);
    if (c.avarias && c.avarias.length) partes.push(`${c.avarias.length} avaria(s)`);
    if (!partes.length) partes.push('Item marcado como não conforme');
    if (c.motorista_nome) partes.push(c.motorista_nome);
    alertas.push({
      tipo: 'checklist',
      severidade: 'alto',
      titulo: `Checklist com pendência — ${c.placa}`,
      descricao: partes.join(' · '),
      data: c.data_checklist,
      // Fase5-11: nao e vencimento — com dias, o painel mostrava "Vencido há 3 dia(s)" para um registro de 3 dias atras
      dias_restantes: null,
      referencia_id: c.id,
      veiculo_id: c.veiculo_id,
      placa: c.placa, // Frota Etapa 6 (Fase 2, T-3): o titulo da janela Tratar pendencia
    });
  });

  const consumoAnomalo = await dbAll(db, `SELECT v.id as veiculo_id, v.placa, v.consumo_medio_esperado,
    AVG(a.consumo_medio) as consumo_recente
    FROM frotas_abastecimentos a
    JOIN frotas_veiculos v ON a.veiculo_id = v.id
    WHERE a.consumo_medio IS NOT NULL AND v.ativo = 1
    AND a.data_abastecimento >= date(?, '-60 days')
    GROUP BY v.id
    HAVING v.consumo_medio_esperado IS NOT NULL AND consumo_recente < v.consumo_medio_esperado * 0.7`, [hoje]);
  consumoAnomalo.forEach((c) => {
    alertas.push({
      tipo: 'consumo',
      severidade: 'medio',
      titulo: `Consumo baixo — ${c.placa}`,
      descricao: `Média recente ${Number(c.consumo_recente).toFixed(1)} km/L${c.consumo_medio_esperado ? ` (esperado ${c.consumo_medio_esperado} km/L)` : ''}`,
      referencia_id: c.veiculo_id,
      veiculo_id: c.veiculo_id,
    });
  });

  // Etapa 357 (D12, RN-357.08): a maquina com consumo esperado em L/h — um alerta por abastecimento dos ultimos 60 dias (a janela do km/L)
  // com o L/h abaixo do limiar. O L/h e o da lista do gestor (comLitrosPorHora: o anterior entre todas as linhas da maquina).
  const abastecimentosDeMaquina = await dbAll(db, `SELECT a.id, a.veiculo_id, a.data_abastecimento, v.placa, v.consumo_lh_esperado
    FROM frotas_abastecimentos a
    JOIN frotas_veiculos v ON a.veiculo_id = v.id
    WHERE a.horimetro_abastecimento IS NOT NULL AND v.ativo = 1 AND v.consumo_lh_esperado IS NOT NULL
    AND a.data_abastecimento >= date(?, '-60 days')
    ORDER BY a.data_abastecimento DESC, a.id DESC`, [hoje]);
  // Etapa 376 (C34, RN-376.07): e o L/h acima do limiar do consumo alto
  const consumoDaMaquina = await litrosPorHora(db, abastecimentosDeMaquina.map((a) => a.veiculo_id));
  abastecimentosDeMaquina.forEach((a) => {
    const c = consumoDaMaquina.get(a.id);
    const alto = consumoMaquinaAcimaDoEsperado(c, a.consumo_lh_esperado);
    if (!alto && !consumoMaquinaAbaixoDoEsperado(c?.consumo_litros_hora, a.consumo_lh_esperado)) return;
    const dia = String(a.data_abastecimento || '').slice(0, 10).split('-').reverse().join('/');
    alertas.push({
      tipo: 'consumo',
      severidade: 'medio',
      titulo: `Consumo ${alto ? 'alto' : 'baixo'} — ${a.placa}`,
      descricao: `Abastecimento de ${dia}: ${duasCasasBR(c.consumo_litros_hora)} L/h (esperado ${duasCasasBR(a.consumo_lh_esperado)} L/h)${
        alto ? '. Confira se há vazamento ou erro de digitação' : ''}`,
      data: a.data_abastecimento,
      referencia_id: a.veiculo_id,
      veiculo_id: a.veiculo_id,
      abastecimento_id: a.id,
    });
  });

  return alertas.sort((a, b) => {
    const order = { critico: 0, alto: 1, medio: 2 };
    return (order[a.severidade] ?? 3) - (order[b.severidade] ?? 3);
  });
}

async function getDashboard(db) {
  const hoje = hojeLocalISO(); // Etapa 164 (RN-164.04, B1046): um hoje so para os cartoes e os alertas
  const [veiculoStats, custos, counters, manutencoesVencidas, alertas, ultimosAbastecimentos] = await Promise.all([
    dbGet(db, `SELECT
      SUM(CASE WHEN status = 'ativo' THEN 1 ELSE 0 END) as veiculosAtivos,
      SUM(CASE WHEN status = 'manutencao' THEN 1 ELSE 0 END) as veiculosManutencao,
      SUM(CASE WHEN status = 'inativo' THEN 1 ELSE 0 END) as veiculosInativos,
      SUM(CASE WHEN status = 'vendido' THEN 1 ELSE 0 END) as veiculosVendidos,
      COUNT(*) as totalVeiculos
      FROM frotas_veiculos WHERE ativo = 1`),
    dbGet(db, `SELECT
      COALESCE((SELECT SUM(custo) FROM frotas_manutencoes), 0) as manutencao,
      COALESCE((SELECT SUM(valor_total) FROM frotas_abastecimentos), 0) as combustivel,
      COALESCE((SELECT SUM(valor) FROM frotas_multas WHERE status_pagamento != 'contestado'), 0) as multas,
      COALESCE((SELECT SUM(valor) FROM frotas_documentos), 0) as documentos`),
    dbGet(db, `SELECT
      (SELECT COALESCE(SUM(valor_total), 0) FROM frotas_abastecimentos
        WHERE strftime('%Y-%m', data_abastecimento) = ?) as custoCombustivelMes,
      (SELECT COUNT(*) FROM frotas_manutencoes WHERE status IN ('agendada','em_andamento')) as osAbertas,
      (SELECT COUNT(*) FROM frotas_viagens WHERE status IN ('solicitada','aprovada','em_andamento')) as viagensAbertas,
      (SELECT COUNT(*) FROM frotas_checklists WHERE date(data_checklist) = ?) as checklistsHoje`, [hoje.slice(0, 7), hoje]),
    dbGet(db, `SELECT COUNT(DISTINCT m.veiculo_id) as total
      FROM frotas_manutencoes m
      JOIN frotas_veiculos v ON m.veiculo_id = v.id
      WHERE ((m.proxima_revisao_data IS NOT NULL AND date(m.proxima_revisao_data) < ?)
         OR (m.proxima_revisao_km IS NOT NULL AND ${LEITURA_SQL} >= m.proxima_revisao_km))
        AND ${REVISAO_VIGENTE_SQL}`, [hoje]),
    getAlertas(db, hoje),
    dbAll(db, `SELECT a.*, v.placa FROM frotas_abastecimentos a
      JOIN frotas_veiculos v ON a.veiculo_id = v.id ORDER BY a.data_abastecimento DESC LIMIT 5`),
  ]);

  const custoTotal = (custos?.manutencao || 0) + (custos?.combustivel || 0) + (custos?.multas || 0) + (custos?.documentos || 0);

  return {
    veiculosAtivos: veiculoStats?.veiculosAtivos || 0,
    veiculosManutencao: veiculoStats?.veiculosManutencao || 0,
    veiculosInativos: veiculoStats?.veiculosInativos || 0,
    totalVeiculos: veiculoStats?.totalVeiculos || 0,
    custoManutencao: custos?.manutencao || 0,
    custoCombustivel: custos?.combustivel || 0,
    custoMultas: custos?.multas || 0,
    custoDocumentos: custos?.documentos || 0,
    custoTotal,
    custoCombustivelMes: counters?.custoCombustivelMes || 0,
    osAbertas: counters?.osAbertas || 0,
    manutencoesVencidas: manutencoesVencidas?.total || 0,
    alertasCount: alertas.length,
    alertas, // Etapa 376 (C19, RN-376.06): todos — a tela mostra 15 e o "Ver todos"; antes o corte era aqui e o resto so existia no numero
    viagensAbertas: counters?.viagensAbertas || 0,
    checklistsHoje: counters?.checklistsHoje || 0,
    ultimosAbastecimentos,
  };
}

// ── Relatórios ───────────────────────────────────────────────────────────────

async function relatorioCustosPorVeiculo(db, periodoBruto = {}) {
  const periodo = lerPeriodo(periodoBruto); // Frota Etapa 12 (RN-F12.05/06/07): torta ou invertido -> 400
  // Frota Etapa 4: cada data opcional (RN-F4.03); multas pelo dia da infracao/lancamento e sem as contestadas (RN-F4.01/02, A7)
  const fMan = filtroDoPeriodo('substr(data_manutencao, 1, 10)', periodo);
  const fAbs = filtroDoPeriodo('substr(data_abastecimento, 1, 10)', periodo);
  const dia = diaDaMultaSql('mu');
  const fMul = filtroDoPeriodo(dia.sql, periodo);
  const paramsMul = fMul.params.flatMap((p) => [...dia.params, p]);

  const rows = await dbAll(db, `SELECT
      v.id, v.placa, v.modelo, v.marca, v.setor_responsavel, v.km_atual, v.tipo_medicao, v.horimetro_atual,
      COALESCE(man.total, 0) as custo_manutencao,
      COALESCE(abs.total, 0) as custo_combustivel,
      COALESCE(mul.total, 0) as custo_multas
    FROM frotas_veiculos v
    LEFT JOIN (
      SELECT veiculo_id, SUM(custo) as total FROM frotas_manutencoes WHERE 1=1${fMan.sql} GROUP BY veiculo_id
    ) man ON man.veiculo_id = v.id
    LEFT JOIN (
      SELECT veiculo_id, SUM(valor_total) as total FROM frotas_abastecimentos WHERE 1=1${fAbs.sql} GROUP BY veiculo_id
    ) abs ON abs.veiculo_id = v.id
    LEFT JOIN (
      SELECT mu.veiculo_id, SUM(mu.valor) as total FROM frotas_multas mu
      WHERE COALESCE(mu.status_pagamento, '') != 'contestado'${fMul.sql} GROUP BY mu.veiculo_id
    ) mul ON mul.veiculo_id = v.id
    WHERE v.ativo = 1
    ORDER BY v.placa`,
  [...fMan.params, ...fAbs.params, ...paramsMul]);

  return rows.map((r) => ({
    id: r.id,
    placa: r.placa,
    modelo: r.modelo,
    marca: r.marca,
    setor_responsavel: r.setor_responsavel,
    custo_manutencao: r.custo_manutencao || 0,
    custo_combustivel: r.custo_combustivel || 0,
    custo_multas: r.custo_multas || 0,
    custo_total: (r.custo_manutencao || 0) + (r.custo_combustivel || 0) + (r.custo_multas || 0),
    km_atual: r.km_atual,
    tipo_medicao: r.tipo_medicao || 'km',
    horimetro_atual: r.horimetro_atual,
  }));
}

/**
 * Frota Etapa 4 (RN-F4.07/08): uma linha por veiculo com algum abastecimento no periodo (e no `veiculo_id`); km/L = media das linhas
 * com km/L (como antes), L/h = media das linhas com L/h (RN-F4.05, calculado sobre TODAS as linhas do veiculo); totais de todas as
 * linhas do periodo (B47 — antes, so das linhas com km/L). Ordem por placa. So veiculos ativos (RN-F4.14).
 */
async function relatorioConsumo(db, { veiculo_id, data_inicio, data_fim } = {}) {
  const f = filtroDoPeriodo('substr(a.data_abastecimento, 1, 10)', lerPeriodo({ data_inicio, data_fim })); // Frota Etapa 12 (RN-F12.07)
  let sql = `SELECT a.id, a.veiculo_id, a.litros, a.valor_total, a.consumo_medio, v.placa, v.tipo_medicao
    FROM frotas_abastecimentos a
    JOIN frotas_veiculos v ON a.veiculo_id = v.id
    WHERE v.ativo = 1${f.sql}`; // RN-F4.14: so ativos, como o custo por veiculo (B49)
  const params = [...f.params];
  if (veiculo_id) { sql += ' AND a.veiculo_id = ?'; params.push(veiculo_id); }
  const linhas = await comLitrosPorHora(db, await dbAll(db, sql, params));
  const media = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const porVeiculo = new Map();
  for (const l of linhas) {
    if (!porVeiculo.has(l.veiculo_id)) {
      porVeiculo.set(l.veiculo_id, { veiculo_id: l.veiculo_id, placa: l.placa, tipo_medicao: l.tipo_medicao || 'km', kmL: [], lph: [], total_litros: 0, total_gasto: 0, abastecimentos: 0 });
    }
    const g = porVeiculo.get(l.veiculo_id);
    if (l.consumo_medio != null) g.kmL.push(Number(l.consumo_medio));
    if (l.consumo_litros_hora != null) g.lph.push(Number(l.consumo_litros_hora));
    g.total_litros += Number(l.litros) || 0;
    g.total_gasto += Number(l.valor_total) || 0;
    g.abastecimentos += 1;
  }
  return [...porVeiculo.values()]
    .sort((a, b) => String(a.placa).localeCompare(String(b.placa)) || a.veiculo_id - b.veiculo_id)
    .map(({ kmL, lph, ...g }) => ({ ...g, consumo_medio: media(kmL), consumo_litros_hora: media(lph) }));
}

module.exports = {
  validarAvarias,
  conferirDataDoRetorno,
  getMeta,
  listVeiculos, getVeiculo, createVeiculo, updateVeiculo, deleteVeiculo,
  listMotoristas, getMotorista, createMotorista, updateMotorista, deleteMotorista,
  listManutencoes, createManutencao, updateManutencao, deleteManutencao,
  listAbastecimentos, createAbastecimento, updateAbastecimento, deleteAbastecimento,
  listMultas, createMulta, updateMulta, deleteMulta,
  listDocumentos, createDocumento, updateDocumento, deleteDocumento,
  listViagens, createViagem, updateViagem, aprovarViagem, deleteViagem,
  listChecklists, createChecklist, deleteChecklist,
  getDashboard, getAlertas, diasAte, consumoMaquinaAbaixoDoEsperado, LIMIAR_CONSUMO_MAQUINA,
  consumoMaquinaAcimaDoEsperado, LIMIAR_CONSUMO_ALTO_MAQUINA, HORAS_MINIMAS_CONSUMO_ALTO, HORAS_VIAGEM_SEM_RETORNO, diaDaViagemSql, // Etapas 357 e 376
  relatorioCustosPorVeiculo, relatorioConsumo, lerPeriodo, lerKmDoGestor,
  // Frota Etapa 4
  litrosPorHora, comLitrosPorHora, filtroDoPeriodo, diaDaMultaSql,
  // Frotas Etapa 1
  listUsuariosVinculaveis, motoristaDoUsuario, escopoDoUsuario, erroNaoVinculado, registroComItens, inserirRegistro,
  validarItens, conferirViagemUnica, conferirKmDoRetorno, conferirMenorQueAtual, conferirMuitoMaiorQueAtual, KM_SALTO_QUE_PERGUNTA, HORAS_SALTO_QUE_PERGUNTA, conferirLeiturasDoGestor, updateKmVeiculoSeMaior, MSG_VEICULO_EM_USO, MSG_MOTORISTA_EM_VIAGEM,
  // Frota Etapa 3
  updateHorimetroVeiculoSeMaior, conferirHorimetroDoRetorno,
  // Frota Etapa 11
  MSG_LEITURAS_LIDAS, _ganchos,
  // Frota Etapa 8
  listDestinos, createDestino, updateDestino, deleteDestino, lerCondutor, bit01, MSG_CONDUTOR_LONGO, MSG_DESTINO_404,
  // Frota Etapa 9
  enderecoDaOrigem, montarEnderecoDestino, UFS_BRASIL,
};
