/**
 * Posicao de estoque POR CLIENTE (Etapa 8, Task 8).
 *
 * Os numeros saem do LIVRO DE MOVIMENTACOES (movimentacoes_almoxarifado), nao de colunas
 * acumuladoras. A ilha aposentada tinha quantidade_recebida/quantidade_consumida/quantidade_saldo
 * como colunas que so ela atualizava — coluna acumuladora que diverge em silencio ja custou caro
 * neste projeto mais de uma vez. Aqui, recebido/consumido/devolvido sao SOMAS do livro, e `saldo`
 * vem da linha do material (quantidade_atual), que e a fonte de verdade do motor; `saldo_disponivel`
 * repete a conta de stockService.getSaldoDisponivel (atual - reservada - bloqueada - em_inspecao).
 *
 * `cancelado = 0` em toda soma: a linha cancelada continua no livro (e imutavel), mas nao pode
 * contar como consumo — senao o cliente ve baixa que foi estornada.
 */
const { dbAll, dbGet } = require('./db');
const { disponivelSql } = require('./availabilitySql');
const movementTypes = require('./movementTypes');
const lotService = require('./lotService'); // Etapa 242 (RN-242.01): o livre na regua da lista de lotes

/**
 * ── ISTO ERA UM ESPELHO COPIADO, E O ESPELHO FICOU PARA TRAS DUAS VEZES (corrigido na 8c) ──
 *
 * Estas listas eram literais escritos a mao, "espelhando" os `tiposEntrada`/`tiposSaida` do motor.
 * O espelho nao acompanhou o motor:
 *   - a 8b criou PERDA_TERCEIRO/CONSUMO_TERCEIRO e nao os acrescentou aqui;
 *   - a 8c (Task 4) criou RETORNO_TRANSFORMACAO e tambem nao.
 *
 * O resultado nao era erro, era MENTIRA ARITMETICA na tela do cliente: a peca creditada por
 * transformacao aparecia com SALDO e `recebido = 0`, e a chapa consumida no terceiro sumia do saldo
 * sem aparecer em `consumido`. A conta que o cliente faz de cabeca — recebido - consumido -
 * devolvido = saldo — nao fechava, e nao havia coluna nenhuma onde procurar a diferenca.
 *
 * Agora DERIVAM de `movementTypes`, que e a fonte do motor. Nao volte a escrever a lista aqui.
 *
 * ── A UNICA subtracao, e por que ela e legitima ──
 *
 * `DEVOLUCAO_CLIENTE` fica FORA de TIPOS_CONSUMO — nao porque nao conte, mas porque tem coluna
 * PROPRIA (`devolvido`). O cliente precisa separar "quanto virou peca" de "quanto voltou pra mim"
 * para conferir a remessa dele. Foi esse o criterio aplicado a PERDA_TERCEIRO/CONSUMO_TERCEIRO na
 * 8c, e ele os coloca DENTRO: eles nao tem coluna propria, entao deixa-los de fora nao os separa —
 * os torna invisiveis, com o saldo caindo sem contrapartida em lugar nenhum da tela. Perda no
 * galvanizador e material que o cliente nao recebe de volta: ele tem de ver isso.
 */
const TIPOS_ENTRADA = movementTypes.TIPOS_ENTRADA;
/*
 * Etapa 45: `DEVOLUCAO_FORNECEDOR` FICA nesta conta — e eu tinha decidido o contrario, com a
 * decisao escrita no plano da etapa. Dois testes desta base a derrubaram, e eles estavam certos.
 *
 * O raciocinio que eu tinha: devolver ao fornecedor nao e consumo, e rotula-lo como consumo diz ao
 * cliente que a GMP consumiu a chapa dele — leitura ruim numa tela cuja unica funcao e prestar
 * contas de material de terceiro. Continua verdade, e mesmo assim a conclusao estava errada.
 *
 * Por que: o comentario logo acima ja tinha resolvido este caso para PERDA_TERCEIRO/CONSUMO_TERCEIRO
 * — "eles nao tem coluna propria, entao deixa-los de fora nao os separa: os torna INVISIVEIS, com o
 * saldo caindo sem contrapartida em lugar nenhum da tela". Perda no galvanizador tambem nao e
 * consumo da GMP, e esta aqui pela mesma razao. Tirar `DEVOLUCAO_FORNECEDOR` quebrava a equacao
 * `recebido - consumido - devolvido = saldo` (teste [EQUACAO]) e sumia com o material da tela.
 *
 * E a coluna `devolvido` NAO serve: ela e a devolucao AO DONO, e o cliente RECEBE o material de
 * volta. Devolver ao fornecedor e material que o cliente NAO recebe de volta — do ponto de vista
 * da prestacao de contas, o mesmo grupo de perda no terceiro.
 *
 * Rotulo impreciso e visivel vale mais que rotulo exato e invisivel. O conserto limpo e uma coluna
 * PROPRIA na tela de posicao por cliente, que e escopo de outra etapa — registrado na letra B.
 */
const TIPOS_CONSUMO = movementTypes.TIPOS_SAIDA.filter((t) => t !== 'DEVOLUCAO_CLIENTE');

const listaSql = (arr) => arr.map(() => '?').join(',');

/** Clientes que TEM material cadastrado no almoxarifado. Cliente sem material nao aparece. */
async function listarClientesComMaterial(db) {
  return dbAll(db, `
    SELECT c.id AS cliente_id, c.razao_social AS cliente_nome,
           COUNT(m.id) AS materiais,
           COALESCE(SUM(m.quantidade_atual), 0) AS saldo_total
      FROM materiais_almoxarifado m
      JOIN clientes c ON c.id = m.proprietario_cliente_id
     WHERE m.proprietario_cliente_id IS NOT NULL AND m.ativo = 1
     GROUP BY c.id, c.razao_social
     ORDER BY c.razao_social`);
}

async function posicaoPorCliente(db, { cliente_id } = {}) {
  if (!cliente_id) {
    throw Object.assign(new Error('Cliente: campo obrigatório') /* Etapa 386 (RN-386.01): citava a coluna */, { status: 400 });
  }
  const cliente = await dbGet(db, 'SELECT id, razao_social, nome_fantasia FROM clientes WHERE id = ?', [cliente_id]);
  if (!cliente) throw Object.assign(new Error('Cliente nao encontrado'), { status: 404 });

  const itens = await dbAll(db, `
    SELECT m.id AS material_id, m.codigo, m.nome, m.unidade,
           -- Etapa 235 (B1536): a janela de devolucao precisa saber se o item pede serie (lista as series) e lote
           COALESCE(m.controle_serie, 0) AS controle_serie, COALESCE(m.controle_lote, 0) AS controle_lote,
           m.quantidade_atual AS saldo,
           -- Etapa 237 (C543, B1542): a janela de devolucao avisa antes de confirmar que a padrao bloqueada faz o motor recusar
           loc.codigo AS localizacao_padrao_codigo, COALESCE(loc.bloqueada, 0) AS localizacao_padrao_bloqueada,
           -- Etapa 239 (RN-239.06, Fase 5 achado 2): com saldo negativo permitido o motor continua conferindo a padrao mesmo com lote
           COALESCE(m.permite_saldo_negativo, 0) AS permite_saldo_negativo,
           ${disponivelSql('m')} AS saldo_disponivel,
           COALESCE((SELECT SUM(mv.quantidade) FROM movimentacoes_almoxarifado mv
                      WHERE mv.material_id = m.id AND COALESCE(mv.cancelado, 0) = 0
                        AND mv.tipo IN (${listaSql(TIPOS_ENTRADA)})), 0) AS recebido,
           COALESCE((SELECT SUM(mv.quantidade) FROM movimentacoes_almoxarifado mv
                      WHERE mv.material_id = m.id AND COALESCE(mv.cancelado, 0) = 0
                        AND mv.tipo IN (${listaSql(TIPOS_CONSUMO)})), 0) AS consumido,
           COALESCE((SELECT SUM(mv.quantidade) FROM movimentacoes_almoxarifado mv
                      WHERE mv.material_id = m.id AND COALESCE(mv.cancelado, 0) = 0
                        AND mv.tipo = 'DEVOLUCAO_CLIENTE'), 0) AS devolvido
      FROM materiais_almoxarifado m
      LEFT JOIN localizacoes_almoxarifado loc ON loc.id = m.localizacao_padrao_id
     WHERE m.proprietario_cliente_id = ? AND m.ativo = 1
     ORDER BY m.codigo`,
  [...TIPOS_ENTRADA, ...TIPOS_CONSUMO, cliente_id]);

  // Onde cada material foi aplicado. Sem os_id nem projeto_id a linha nao entra: a guarda do dono
  // (Task 3) impede saida de material de cliente sem um dos dois, entao consumo sem vinculo aqui
  // so pode ser lancamento anterior a esta etapa — e mostra-lo como "aplicado em nada" mentiria.
  const aplicacoes = await dbAll(db, `
    SELECT mv.material_id, m.codigo, m.nome,
           mv.os_id, os.numero_os, mv.projeto_id, p.nome AS projeto_nome,
           SUM(mv.quantidade) AS quantidade
      FROM movimentacoes_almoxarifado mv
      JOIN materiais_almoxarifado m ON m.id = mv.material_id
      LEFT JOIN ordens_servico os ON os.id = mv.os_id
      LEFT JOIN projetos p ON p.id = mv.projeto_id
     WHERE m.proprietario_cliente_id = ? AND COALESCE(mv.cancelado, 0) = 0
       AND mv.tipo IN (${listaSql(TIPOS_CONSUMO)})
       AND (mv.os_id IS NOT NULL OR mv.projeto_id IS NOT NULL)
     GROUP BY mv.material_id, mv.os_id, mv.projeto_id
     ORDER BY m.codigo, os.numero_os, p.nome`,
  [cliente_id, ...TIPOS_CONSUMO]);

  for (const i of itens) i.localizacao_padrao_bloqueada = Number(i.localizacao_padrao_bloqueada) === 1;
  // Etapa 239: o efetivo, a mesma regua do motor (o do material ou a configuracao global `permite_saldo_negativo_global`)
  const negativoGlobal = ((await dbGet(db, "SELECT valor FROM configuracoes_almoxarifado WHERE chave = 'permite_saldo_negativo_global'")) || {}).valor === '1';
  for (const i of itens) i.permite_saldo_negativo = negativoGlobal || Number(i.permite_saldo_negativo) === 1;

  // Etapa 242 (C541, RN-242.01): a janela "Devolver ao cliente" avisa antes de o motor recusar. `livre` e o mesmo numero que a lista de
  // lotes chama de `livre_do_material` (a regua do motor: livreDeCaixaSql, negativo efetivo — os achados da Fase 5 da 241 valem aqui);
  // `reservas` diz PARA QUAL OS esta preso: as ATIVAS somadas pelo numero da OS cadastrada, senao pelo texto digitado, senao null.
  // Fase 5 (achado 2): a reserva de PROJETO sem OS sai com o nome do projeto (`projeto`), nao somada ao "sem OS"; com OS, a OS vence.
  const osDaReserva = "COALESCE(os.numero_os, NULLIF(TRIM(rs.os_referencia), ''))";
  const projetoDaReserva = `CASE WHEN ${osDaReserva} IS NULL THEN pj.nome END`;
  const reservas = itens.length ? await dbAll(db, `
    SELECT rs.material_id, ${osDaReserva} AS os, ${projetoDaReserva} AS projeto,
           ROUND(SUM(rs.quantidade - COALESCE(rs.quantidade_utilizada, 0)), 6) AS quantidade
      FROM reservas_material_almoxarifado rs
      JOIN materiais_almoxarifado m ON m.id = rs.material_id
      LEFT JOIN ordens_servico os ON os.id = rs.os_id
      LEFT JOIN projetos pj ON pj.id = rs.projeto_id
     WHERE m.proprietario_cliente_id = ? AND m.ativo = 1 AND rs.status = 'ATIVA'
     GROUP BY rs.material_id, ${osDaReserva}, ${projetoDaReserva}
    HAVING SUM(rs.quantidade - COALESCE(rs.quantidade_utilizada, 0)) > 1e-6
     ORDER BY (${osDaReserva} IS NULL), os, (${projetoDaReserva} IS NULL), projeto`, [cliente_id]) : [];
  for (const i of itens) {
    i.livre = (await lotService.livreDoMaterialParaSaida(db, i.material_id)).livreDoMaterial;
    i.reservas = reservas.filter((r) => r.material_id === i.material_id).map((r) => ({
      os: r.os == null ? null : String(r.os), projeto: r.projeto == null ? null : String(r.projeto), quantidade: Number(r.quantidade),
    }));
  }
  return { cliente, itens, aplicacoes };
}

module.exports = { listarClientesComMaterial, posicaoPorCliente, TIPOS_ENTRADA, TIPOS_CONSUMO };
