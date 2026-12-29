/** Schemas Zod compartilhados do almoxarifado (padrão da fundação — ver validation.js). */
const { z } = require('zod');
const { TIPOS_REQUISICAO, TIPOS_MOVIMENTO, TIPOS_RETENCAO, TIPOS_DEDICADOS, TIPOS_RESULTADO, STATUS_SOBRA, TIPOS_RECEBIMENTO } = require('./schema');
// Etapa 9, Task 6: o enum dos destinos finais do sucateamento tem FONTE UNICA na maquina de
// estados (ver o comentario de SucateamentoDestinoSchema no fim do arquivo). O modulo e puro —
// nao requer nada — entao nao ha ciclo aqui.
const { DESTINOS_FINAIS } = require('./scrapDisposalStateMachine');
const { COLUNAS_CAMPOS_LIDOS } = require('./camposLidos');
const { osIdOpcional } = require('../compras/schemas'); // Etapa 172 (RN-172.03): uma regua so para a OS

const CentroCustoSchema = z.object({
  codigo: z.string().min(1, 'codigo é obrigatório'),
  nome: z.string().min(1, 'nome é obrigatório'),
  ativo: z.union([z.literal(0), z.literal(1)]).optional(),
});

const AlmoxarifadoSchema = z.object({
  codigo: z.string().min(1, 'codigo é obrigatório'),
  nome: z.string().min(1, 'nome é obrigatório'),
  // Fix pós-review (Critical): ConfiguracoesAlmoxarifado.js handleSalvar manda
  // `descricao: form.descricao.trim() || null` — criar/editar almoxarifado sem descrição
  // manda `null` explícito, não string vazia. Sem `.nullable()`, z.string().optional() só
  // aceita string ou "ausente" e rejeita `null` com 400 em QUALQUER submit sem descrição.
  descricao: z.string().nullable().optional(),
  ativo: z.union([z.literal(0), z.literal(1)]).optional(),
});

/**
 * Tipos que a ROTA genérica de movimentação (POST /movimentacoes/v2) aceita.
 *
 * É TIPOS_MOVIMENTO menos ESTORNO e menos TIPOS_RETENCAO. O porquê de cada exclusão:
 *  - ESTORNO: linha de estorno só nasce dentro de cancelarMovimentacao, nunca de um POST
 *    (já era recusado pelo motor; aqui a recusa passa a acontecer antes, na validação).
 *  - TIPOS_RETENCAO: cada um tem um serviço dono com o gate de permissão certo e um registro
 *    paralelo que dá lastro ao número (reserva, item de recebimento, inspeção — ver schema.js).
 *    A v2 tem gate `movimentar`, o mais amplo do módulo: aceitar retenção aqui tornava DECORATIVO
 *    o gate das rotas específicas (um ALMOXARIFE que toma 403 em POST /materiais/:id/bloquear,
 *    gate `ajustar_estoque`, conseguia o mesmo efeito mandando {tipo:'BLOQUEIO'} para a v2) e
 *    permitia soltar quarentena com {tipo:'LIBERACAO_INSPECAO'} sem permissão `inspecionar`, sem
 *    registro de inspeção e sem baixar o retido do item — que ficava indecidível para sempre.
 *  - TIPOS_DEDICADOS (Etapa 8): mesmo raciocínio dos de retenção, motivo diferente.
 *    `DEVOLUCAO_CLIENTE` exige documento de devolução e material com dono, exigências que só
 *    existem na rota dedicada (`POST /materiais-cliente/devolucoes`, `DevolucaoClienteSchema`).
 *    Aceitá-lo aqui tornaria decorativas as duas: `documento_vinculado` é opcional no
 *    `MovimentacaoSchema`, então sairia material de cliente sem documento nenhum.
 *
 * O que SOBRA é o conjunto operacional: os cinco tipos do formulário (TIPOS_FORM em
 * MovimentacoesAlmoxarifado.js: ENTRADA, SAIDA, TRANSFERENCIA, AJUSTE e PERDA — SUCATA saiu do
 * formulário E desta rota na Etapa 9 Task 5, mesmo raciocínio de TIPOS_DEDICADOS acima; DEVOLUCAO
 * saiu só do formulário na Etapa 7, mas continua passando por aqui porque o livro antigo tem
 * lançamentos desse tipo), as variantes prefixadas `ENTRADA_`, `SAIDA_` e `AJUSTE_` usadas por
 * outras telas e relatórios, e RETRABALHO — todos mexem no físico e o gate `movimentar` é
 * exatamente o que se espera deles.
 *
 * ATENÇÃO: esta lista é da ROTA, não do motor. Os serviços internos (returnService,
 * receiptService, requisitionService, inspectionService, criarReserva/liberarReserva) chamam
 * stockService.registrarMovimentacao DIRETO e continuam podendo criar os tipos de retenção —
 * é lá que mora o gate correto.
 */
const TIPOS_MOVIMENTO_ROTA = TIPOS_MOVIMENTO.filter(
  (t) => t !== 'ESTORNO' && !TIPOS_RETENCAO.includes(t) && !TIPOS_DEDICADOS.includes(t),
);

/**
 * Etapa 9, fix wave final (decisão 8 do design): a recusa da v2 para tipo DEDICADO tem de
 * ENSINAR o caminho do processo dono do tipo. A mensagem genérica antiga mandava quem enviasse
 * `{tipo:'SUCATA'}` para "as telas de Reservas e Inspeções" — telas que não têm nada a ver com
 * sucatear. Este mapa aponta a tela dona de cada tipo dedicado; retenções, ESTORNO e tipos
 * desconhecidos continuam com a mensagem genérica, que para eles está certa.
 *
 * O manual do sistema (seção 6.3) cita estas mensagens LITERALMENTE — mudou aqui, mude lá.
 */
const CAMINHO_TIPO_DEDICADO = {
  SUCATA: 'sucatear é um processo com dupla aprovação — use Almoxarifado → Sobras e Retalhos → aba Sucateamentos',
  ENTRADA_RETALHO: 'retalho nasce pelo botão Gerar retalho, em Almoxarifado → Sobras e Retalhos',
  DEVOLUCAO_CLIENTE: 'a devolução ao dono sai pela tela Materiais de Clientes, que exige o documento de devolução',
  PERDA_TERCEIRO: 'perda em poder de terceiro é registrada no encerramento da remessa, em Remessas a Terceiros',
  CONSUMO_TERCEIRO: 'consumo em poder de terceiro é registrado na transformação ou no encerramento da remessa, em Remessas a Terceiros',
  RETORNO_TRANSFORMACAO: 'o retorno transformado é registrado pela transformação da remessa, em Remessas a Terceiros',
  AJUSTE_INVENTARIO: 'a tela de Inventário (conclua uma conferência com ajustes aplicados)',
  DEVOLUCAO_FORNECEDOR: 'a devolução ao fornecedor é registrada no documento que a decidiu — use Almoxarifado → Não Conformidades e registre a execução',
};

const MSG_TIPO_NAO_PERMITIDO_GENERICA = 'tipo de movimentação não permitido nesta rota '
  + '(tipos de reserva, bloqueio e inspeção só podem ser criados pelas telas de Reservas e Inspeções)';

const MovimentacaoSchema = z.object({
  material_id: z.number().int().positive(),
  tipo: z.string().min(1).superRefine((t, ctx) => {
    if (TIPOS_MOVIMENTO_ROTA.includes(t)) return;
    const caminho = CAMINHO_TIPO_DEDICADO[t];
    ctx.addIssue({
      code: 'custom',
      message: caminho
        ? `tipo de movimentação não permitido nesta rota — ${caminho}`
        : MSG_TIPO_NAO_PERMITIDO_GENERICA,
    });
  }),
  quantidade: z.number().min(0, 'quantidade deve ser maior que zero'),
  motivo: z.string().optional(),
  referencia: z.string().optional(),
  observacoes: z.string().optional(),
  justificativa: z.string().optional(),
  lote: z.string().optional(),
  // Sem declarar aqui, o z.object descarta a chave em silencio e o motor nunca ve o lote_id
  // vindo da v2 — foi exatamente o que aconteceu com reserva_id na Etapa 4.
  lote_id: z.number().int().positive().optional(),
  localizacao_origem_id: z.number().int().optional(),
  localizacao_destino_id: z.number().int().optional(),
  projeto_id: z.number().int().optional(),
  os_id: z.number().int().optional(),
  cliente_id: z.number().int().optional(),
  centro_custo_id: z.number().int().optional(),
  // Consumo contra reserva (Etapa 4). Sem declarar aqui o Zod removia o campo em silêncio
  // (z.object descarta chaves desconhecidas), então o motor nunca via o reserva_id vindo da
  // v2 e tratava a saída como consumo do disponível geral.
  reserva_id: z.number().int().positive().optional(),
  documento_vinculado: z.string().optional(),
  custo_unitario: z.number().gt(0).optional(),
  emergencial: z.boolean().optional(),
  // Etapa 6b: chave nao declarada e descartada pelo validate() — series/serie_ids
  // precisam estar aqui para chegarem ao motor.
  series: z.array(z.string().trim().min(1)).max(1000).optional(),
  serie_ids: z.array(z.coerce.number().int().positive()).max(1000).optional(),
  // Etapa 56: declarados (senao o z.object descarta) mas SEM tipo aqui — quem valida e o motor, que
  // tambem recebe o body cru de /transferencias; assim as duas rotas dao a MESMA mensagem.
  codigo_lido_origem: z.unknown().optional(),
  codigo_lido_destino: z.unknown().optional(),
  // Etapa 66: o motivo do cadastro. Mesma regua dos `codigo_lido_*` acima — declarado (senao o
  // z.object o descarta e a feature morre na v2 com os testes de servico verdes) mas SEM tipo: o
  // formato e julgado no motor (motivoMovimentacao.resolverMotivoDoCadastro), que tambem recebe o
  // body cru de /transferencias, para as duas rotas darem a MESMA mensagem.
  motivo_id: z.unknown().optional(),
  // Etapa 190 (C450, B1270): a validade do lote na Entrada manual. Sem declarar aqui o z.object a descartava em silencio — a v2
  // respondia 201 e o lote nascia sem validade (fim do FEFO, nunca vencido). Mesma regua dos `codigo_lido_*`/`motivo_id`: SEM tipo,
  // quem julga e o motor (lotService.validarDataValidade), que tambem recebe o body cru de /transferencias — a mesma mensagem.
  data_validade: z.unknown().optional(),
}).superRefine((d, ctx) => {
  // quantidade 0 só é aceita para AJUSTE com localização (zera aquela localização
  // e propaga o total do material — ver stockService.registrarMovimentacao). Para
  // qualquer outro caso quantidade continua exigindo > 0.
  const zeraLocalizacao = d.tipo === 'AJUSTE' && !!d.localizacao_destino_id;
  if (d.quantidade === 0 && !zeraLocalizacao) {
    ctx.addIssue({ code: 'custom', path: ['quantidade'], message: 'quantidade deve ser maior que zero' });
  }
});

// Etapa 202 (B1351): a rota antiga (v1, POST /movimentacoes) julga a FORMA de `lote`/`lote_id` pela mesma regua da v2 — so estas
// duas chaves. `MovimentacaoSchema.pick()` lanca (o objeto tem superRefine, zod 4), entao o par sai do `.shape`. O schema inteiro na
// v1 mudaria as recusas de quantidade/material/tipo que o modal e os testes da v1 conhecem; `data_validade` fica fora (na v2 ela e
// z.unknown(): quem julga e o motor).
const LoteDaMovimentacaoV1Schema = z.object({
  lote: MovimentacaoSchema.shape.lote,
  lote_id: MovimentacaoSchema.shape.lote_id,
});

const RegularizacaoSchema = z.object({
  os_id: z.number().int().optional(),
  projeto_id: z.number().int().optional(),
  centro_custo_id: z.number().int().optional(),
}).refine((d) => d.os_id || d.projeto_id || d.centro_custo_id, {
  message: 'Informe OS, projeto ou centro de custo para regularizar',
});

// Etapa 344 (B1729, RN-344.04): o estorno aceita o motivo do cadastro — `{ motivo_id, justificativa? }` ou `{ motivo }`, o contrato da v2
// (Etapa 66). `motivo_id` e `justificativa` declarados SEM tipo (senao o z.object os descarta): quem julga e
// motivoMovimentacao.resolverMotivoDoEstorno, com as literais da Etapa 66. Sem `motivo_id`, o texto continua obrigatorio.
const CancelamentoSchema = z.object({
  motivo: z.string().optional(),
  motivo_id: z.unknown().optional(),
  justificativa: z.unknown().optional(),
}).superRefine((d, ctx) => {
  if (d.motivo_id !== undefined && d.motivo_id !== null) return;
  if (typeof d.motivo !== 'string' || d.motivo.length < 1) {
    ctx.addIssue({ code: 'custom', path: ['motivo'], message: 'motivo é obrigatório' });
  }
});

/**
 * Devolução ao cliente (Etapa 8, Task 6, decisão 9).
 *
 * NÃO é a devolução da Etapa 7 (`POST /devolucoes`, `returnService`), onde o material **volta**
 * para o estoque. Aqui o material **sai** do prédio de volta para quem é dele — direções opostas,
 * nomes parecidos.
 *
 * `documento_devolucao` é obrigatório **aqui e só aqui**, e é a razão de esta rota existir
 * separada da v2 genérica: exigi-lo no `MovimentacaoSchema` obrigaria documento em toda
 * movimentação do módulo.
 *
 * ATENÇÃO ao mexer: `validate()` troca `req.body` pelo objeto parseado, e `z.object` descarta
 * chave não declarada **em silêncio** (já mordeu duas vezes: `reserva_id` na Etapa 4, `lote_id`
 * na Etapa 6). Todo campo que a rota lê de `req.body` precisa estar declarado abaixo — inclusive
 * `documento_devolucao`, que sem declaração sumiria e a rota recusaria toda devolução como se
 * faltasse documento.
 */
const DevolucaoClienteSchema = z.object({
  material_id: z.number().int().positive(),
  quantidade: z.number().gt(0, 'quantidade deve ser maior que zero'),
  documento_devolucao: z.string().trim().min(1, 'informe o numero do documento de devolucao'),
  lote_id: z.number().int().positive().optional(),
  serie_ids: z.array(z.coerce.number().int().positive()).max(1000).optional(),
  localizacao_origem_id: z.number().int().optional(),
  observacoes: z.string().optional(),
});

// Booleano tolerante: aceita 0/1 (como persistido no SQLite) ou true/false (como o front pode
// mandar em checkboxes). Usado nas flags de controle do material.
const FlagSchema = z.union([z.boolean(), z.literal(0), z.literal(1)]).optional();

// Coerção tolerante para campos numéricos vindos de formulário HTML (fix pós-review — Critical):
// MaterialAlmoxarifadoForm.js espalha `form` inteiro no submit; inputs de texto/número guardam
// STRING no state (`onChange={e => set('campo', e.target.value)}`), nunca number. Um campo nunca
// tocado pelo usuário chega como `''`; um campo preenchido chega como `'10'`. Sem coerção,
// `z.number()` rejeita os dois casos e QUALQUER submit do formulário real (criar ou editar
// material) quebra com 400.
//
// Regras, na ordem (a distinção entre `''` e `null` é proposital e não pode ser perdida):
//   '' ou undefined  -> undefined (chave "ausente" para efeitos de validação — no PUT isso é o
//                        que aciona o preserve-when-omitted da rota; um <select> vazio e um
//                        campo nunca editado têm que se comportar como "não mandei nada")
//   null             -> permanece null (limpa explicitamente um campo nullable — ex.:
//                        subfamilia_id: null — não pode colapsar para "ausente"/preservar)
//   string não vazia -> Number(string) (aceita '10'; 'abc' vira NaN e o z.number() a jusante
//                        rejeita normalmente — mantém o contrato de shape inválido -> 400)
//   já é number       -> passa direto
function numFromForm(schema) {
  return z.preprocess((v) => {
    if (v === '' || v === undefined) return undefined;
    if (v === null) return null;
    return typeof v === 'string' ? Number(v) : v;
  }, schema);
}

// Fatores de conversão (Etapa 2, Task 4): quando a unidade de compra/consumo é informada, o
// fator correspondente é obrigatório e deve ser > 0 — sem isso não dá para converter a
// quantidade da unidade de compra/consumo para a unidade padrão do material. Compartilhada
// entre MaterialSchema (POST, shape completo) e MaterialUpdateSchema (PUT, shape parcial) —
// olha só os campos que estão presentes no payload, nunca o valor atual em banco (o merge
// com o valor atual acontece depois, na rota — ver preserve-when-omitted no PUT).
function refineUnidadesFator(d, ctx) {
  if (d.unidade_compra) {
    if (!(typeof d.fator_conversao_compra === 'number' && d.fator_conversao_compra > 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['fator_conversao_compra'],
        // Etapa 382 (B1919): o validate() ja poe "Fator de conversão de compra:" na frente; a frase nao repete o campo nem cita coluna.
        message: 'é obrigatório e deve ser maior que zero quando a unidade de compra é informada',
      });
    }
  }
  if (d.unidade_consumo) {
    if (!(typeof d.fator_conversao_consumo === 'number' && d.fator_conversao_consumo > 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['fator_conversao_consumo'],
        message: 'é obrigatório e deve ser maior que zero quando a unidade de consumo é informada',
      });
    }
  }
}

// Etapa 323 (RN-323.02): a literal da recusa do IPI do cadastro do material (fora de 0 a 100, mais de 2 casas ou nao numero).
const IPI_DO_MATERIAL_INVALIDO = 'IPI deve estar entre 0 e 100, com até 2 casas decimais';
// Etapa 361 (RN-361.01, B1783): os dias de uso do EPI no cadastro.
const DIAS_DE_USO_DO_EPI_INVALIDO = 'Dias de uso do EPI deve ser um número inteiro entre 1 e 3650';

const MaterialShape = z.object({
  codigo: z.string().min(1, 'codigo é obrigatório'),
  // Etapa 8c, decisão 6: quando verdadeiro, `codigo` é SUGESTÃO — colisão UNIQUE faz
  // materialService.createMaterial regerar pelo proximoCodigo da família e tentar de novo. Existe
  // porque a 8c cria N materiais-peça de uma vez a partir da MESMA sugestão, e o gerador de código
  // (que só LÊ) devolve o mesmo número para as N chamadas concorrentes.
  // SEM DECLARAR AQUI o z.object descarta a chave EM SILÊNCIO e o retry nunca liga: o lote falharia
  // com 'Código já existe' e ninguém saberia por quê. Quarta vez que esta armadilha aparece nesta
  // base (reserva_id, lote_id, justificativa do cancelamento, material_id do retorno).
  // No PUT é inerte: o UPDATE é montado a partir de MATERIAL_UPDATE_COLUMNS, lista fixa.
  codigo_auto: FlagSchema,
  nome: z.string().min(1, 'nome é obrigatório'),
  familia_id: numFromForm(z.number().int().positive()),
  subfamilia_id: numFromForm(z.number().int().positive().nullable().optional()),
  descricao: z.string().nullable().optional(),
  categoria: z.string().optional(),
  unidade: z.string().optional(),
  quantidade_atual: numFromForm(z.number().nonnegative().optional()),
  quantidade_minima: numFromForm(z.number().nonnegative().optional()),
  quantidade_maxima: numFromForm(z.number().nonnegative().optional()),
  custo_unitario: numFromForm(z.number().nonnegative().optional()),
  fornecedor_principal: z.string().nullable().optional(),
  codigo_fornecedor: z.string().nullable().optional(),
  ncm: z.string().nullable().optional(),
  especificacoes: z.string().nullable().optional(),
  observacoes: z.string().nullable().optional(),
  ativo: FlagSchema,
  descricao_tecnica: z.string().nullable().optional(),
  categoria_id: numFromForm(z.number().int().nullable().optional()),
  subcategoria_id: numFromForm(z.number().int().nullable().optional()),
  localizacao_padrao_id: numFromForm(z.number().int().nullable().optional()),
  fornecedor_id: numFromForm(z.number().int().nullable().optional()),
  // Etapa 8: sem declarar aqui, o z.object descarta a chave em SILENCIO (validation.js troca
  // req.body pelo parsed) e o dono do material nunca chega a rota. Mesma familia de bug do
  // reserva_id na Etapa 4 e do lote_id na Etapa 6.
  // `null` explicito e o unico valor que significa "material nosso" e precisa ATRAVESSAR o
  // numFromForm (que preserva null e colapsa '' para undefined/ausente) — senao escolher
  // "GMP (estoque proprio)" num material que ja tinha dono preservaria o dono antigo no PUT.
  proprietario_cliente_id: numFromForm(z.number().int().positive().nullable().optional()),
  tipo_material: z.string().nullable().optional(),
  material_critico: FlagSchema,
  controle_lote: FlagSchema,
  controle_certificado: FlagSchema,

  // ── Cadastro completo (Etapa 2, Task 4) ──
  fabricante: z.string().nullable().optional(),
  codigo_fabricante: z.string().nullable().optional(),
  peso_unitario: numFromForm(z.number().nonnegative().nullable().optional()),
  dimensoes: z.string().nullable().optional(),
  material_construtivo: z.string().nullable().optional(),
  norma: z.string().nullable().optional(),
  marca: z.string().nullable().optional(),
  modelo: z.string().nullable().optional(),
  aplicacao: z.string().nullable().optional(),
  ponto_reposicao: numFromForm(z.number().nonnegative().nullable().optional()),
  lote_economico: numFromForm(z.number().nonnegative().nullable().optional()),
  controle_serie: FlagSchema,
  controle_validade: FlagSchema,
  controle_corrida: FlagSchema,
  requer_inspecao: FlagSchema,
  requer_foto: FlagSchema,
  // Fix pós-review (Critical): '' (default do <select> no form quando o material ainda não
  // tem classe) não é um valor válido do enum nem `null` — sem o preprocess, z.enum rejeita
  // '' com 400 e QUALQUER submit real do formulário (criar sem escolher classe, ou editar um
  // material existente sem classe) quebra. Mesma família de bug do numFromForm (linha ~77):
  // '' vira undefined (ausente — preserva no PUT), só null explícito limpa o campo. Defesa em
  // profundidade: o cliente já manda null explícito quando o select fica em branco, mas este
  // preprocess protege qualquer outro caller que mande ''.
  classe_abc: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['A', 'B', 'C']).nullable().optional()),
  unidade_compra: z.string().nullable().optional(),
  fator_conversao_compra: numFromForm(z.number().nullable().optional()),
  unidade_consumo: z.string().nullable().optional(),
  fator_conversao_consumo: numFromForm(z.number().nullable().optional()),
  // Etapa 178 (RN-178.01, I4): o CA do EPI. Sem declarar aqui o z.object descarta a chave calado (a armadilha da reserva_id).
  // Texto cru: a regua da validade (AAAA-MM-DD ou vazio, 'Validade do CA inválida') mora em materialService, com a literal.
  ca_numero: z.union([z.string(), z.number()]).nullable().optional(),
  ca_validade: z.string().nullable().optional(),
  // Etapa 323 (RN-323.02): a aliquota de IPI do cadastro (0 a 100, ate 2 casas). Vazio ('') = ausente (preserva no PUT); null limpa.
  ipi_percentual: numFromForm(z.number({ error: IPI_DO_MATERIAL_INVALIDO }).min(0, IPI_DO_MATERIAL_INVALIDO).max(100, IPI_DO_MATERIAL_INVALIDO)
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, IPI_DO_MATERIAL_INVALIDO).nullable().optional()),
  // Etapa 361 (RN-361.01, B1783): os dias de uso do EPI (inteiro 1..3650). Vazio ('') = ausente (preserva no PUT); null limpa. A entrega
  // copia o valor do momento (epiService.registrarEntrega) — mudar aqui nao muda a ficha de quem ja recebeu.
  epi_dias_uso: numFromForm(z.number({ error: DIAS_DE_USO_DO_EPI_INVALIDO }).int(DIAS_DE_USO_DO_EPI_INVALIDO)
    .min(1, DIAS_DE_USO_DO_EPI_INVALIDO).max(3650, DIAS_DE_USO_DO_EPI_INVALIDO).nullable().optional()),
});

// POST — shape completo (familia_id obrigatório) + invariantes de fator de conversão.
const MaterialSchema = MaterialShape.superRefine(refineUnidadesFator);

// PUT — shape parcial (preserve-when-omitted é resolvido na rota, não aqui; ver
// routes/almoxarifado.js). .partial() precisa ser aplicado ANTES do superRefine — Zod não
// permite .partial() em cima de um schema que já carrega refinamentos (ZodEffects).
//
// Etapa 116 (C233, RN-03): `controles_lidos` — os controles que o formulario mostrava ao abrir. So no PUT; SEM DECLARAR
// AQUI o z.object descarta a chave em silencio e a conferencia nunca liga (a armadilha da reserva_id/lote_id/codigo_auto).
// Nao entra no UPDATE (a lista e MATERIAL_UPDATE_COLUMNS).
//
// Etapa 124 (D (123), B800): `familia_lida` — a familia e a subfamilia que o formulario mostrava ao abrir. O mesmo molde
// (e a mesma armadilha) de `controles_lidos`. `numFromForm` deixa `null` atravessar (subfamilia lida vazia) e colapsa `''`
// para ausente (a coluna nao e comparada).
//
// Etapa 125 (D (124), B805): `campos_lidos` — os outros campos que o formulario mostrava ao abrir (a lista congelada em
// camposLidos.js). O mesmo molde e a mesma armadilha. UM tipo so para todas as chaves (Fase 2, M1): o lido vem CRU do GET, e
// tipar pela coluna (FlagSchema, numFromForm, o enum da classe ABC) daria 400 em todo salvar de um material com legado esquisito.
// Chave fora da lista: descartada pelo z.object.
const ValorLidoSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]).optional();
const MaterialUpdateSchema = MaterialShape.partial().extend({
  controles_lidos: z.object({ controle_lote: FlagSchema, controle_serie: FlagSchema }).optional(),
  familia_lida: z.object({
    familia_id: numFromForm(z.number().int().positive().nullable().optional()),
    subfamilia_id: numFromForm(z.number().int().positive().nullable().optional()),
  }).optional(),
  campos_lidos: z.object(Object.fromEntries(COLUNAS_CAMPOS_LIDOS.map((c) => [c, ValorLidoSchema]))).optional(),
}).superRefine(refineUnidadesFator);

// ── Requisições (Etapa 3, Task 1) ──────────────────────────────────────────────
// Schema único usado pelas DUAS rotas de criação (/api/almoxarifado/requisicoes e
// /api/requisicoes-material) via requisitionCreateService.createRequisicao — fecha o bug
// conhecido de quantidade <= 0 (nenhuma das duas rotas validava isso antes desta etapa).
const ItemRequisicaoSchema = z.object({
  material_id: numFromForm(z.number().int().positive('campo obrigatório')), // Etapa 382 (B1919): era 'material_id é obrigatório'
  // numFromForm — lição E2-T4: RequisicaoForm.js manda quantidade como string do form.
  quantidade: numFromForm(z.number().gt(0, 'quantidade deve ser maior que zero')),
  observacoes: z.string().nullable().optional(),
});

const RequisicaoSchema = z.object({
  departamento: z.string().nullable().optional(),
  setor: z.string().nullable().optional(),
  os_referencia: z.string().nullable().optional(),
  // Etapa 172 (RN-172.03): a OS cadastrada, opcional, com a MESMA regua do pedido de compra da 171 (ausente/null/'' =
  // sem; inteiro positivo como numero ou string de digitos; o resto -> `OS inválida`). Antes o `z.object` descartava a
  // chave calado. Existencia e o preenchimento do texto (C2) moram no servico (a copia o chama sem passar por aqui).
  os_id: osIdOpcional,
  urgencia: z.string().nullable().optional(),
  observacoes: z.string().nullable().optional(),
  justificativa_urgencia: z.string().nullable().optional(),
  modulo_origem: z.string().nullable().optional(),
  // '' (select em branco no form) vira "ausente" -> default CONSUMO; mesma família de fix do
  // classe_abc em MaterialShape acima.
  tipo_requisicao: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.enum(TIPOS_REQUISICAO).default('CONSUMO'),
  ),
  centro_custo_id: numFromForm(z.number().int().positive().nullable().optional()),
  local_entrega: z.string().nullable().optional(),
  projeto_id: numFromForm(z.number().int().positive().nullable().optional()),
  cliente_id: numFromForm(z.number().int().positive().nullable().optional()),
  equipamento: z.string().nullable().optional(),
  prioridade: z.string().nullable().optional(),
  data_necessidade: z.string().nullable().optional(),
  justificativa: z.string().nullable().optional(),
  salvar_rascunho: FlagSchema,
  itens: z.array(ItemRequisicaoSchema).min(1, 'Inclua ao menos um item'),
}).superRefine((d, ctx) => {
  // Requisição emergencial exige justificativa na criação (design, seção "Dados") —
  // vale tanto para envio direto quanto para rascunho (o campo nasce junto com o tipo).
  if (d.tipo_requisicao === 'EMERGENCIAL' && !d.justificativa?.trim()) {
    ctx.addIssue({ code: 'custom', path: ['justificativa'], message: 'Requisição emergencial exige justificativa' });
  }
});

// ── Remessa para terceiros (Etapa 8b, Task 8) ──────────────────────────────────
/**
 * TODO campo que o serviço usa precisa estar declarado aqui: `validate()` troca `req.body` pelo
 * resultado do parse, e `z.object` DESCARTA chave não declarada EM SILÊNCIO — o serviço
 * simplesmente nunca vê o campo, sem erro nenhum, e a regra de negócio correspondente nunca
 * dispara. Já custou caro TRÊS vezes nesta base: `reserva_id` na Etapa 4, `lote_id` na Etapa 6 e
 * `justificativa`/`motivo` do cancelamento na Etapa 8. `peso` e `observacoes` do item são os
 * candidatos óbvios a serem esquecidos aqui — `remessaTerceiroRotas.api.test.js` relê cada um do
 * banco depois do POST justamente por isso.
 */
const ItemRemessaTerceiroSchema = z.object({
  material_id: z.number().int().positive(),
  quantidade: z.number().gt(0, 'quantidade do item deve ser maior que zero'),
  lote_id: z.number().int().positive().optional(),
  peso: z.number().nonnegative().optional(),
  observacoes: z.string().optional(),
});

/**
 * `fornecedor_id` OU `fornecedor_nome`: o terceiro pode não estar cadastrado em Compras, e travar a
 * remessa por isso pararia o galpão. Quem valida a existência do id é `thirdPartyService`
 * (`resolverFornecedor`), que também protege a consulta com `sqlite_master` — `fornecedores` é
 * criada em `server/index.js`, não pelo `initSchema` do almoxarifado, e pode não existir.
 */
const RemessaTerceiroSchema = z.object({
  fornecedor_id: z.number().int().positive().optional(),
  fornecedor_nome: z.string().min(1).optional(),
  tipo_servico: z.string().optional(),
  os_id: z.number().int().positive().optional(),
  projeto_id: z.number().int().positive().optional(),
  pedido_compra_id: z.number().int().positive().optional(),
  prazo_previsto: z.string().optional(),
  observacoes: z.string().optional(),
  itens: z.array(ItemRemessaTerceiroSchema).min(1, 'a remessa precisa de ao menos um item'),
}).refine((d) => d.fornecedor_id || (d.fornecedor_nome && d.fornecedor_nome.trim()), {
  message: 'Informe o fornecedor (terceiro) da remessa',
});

/**
 * Retorno: LISTA DE RESULTADOS, não um escalar (decisão 7 do design). `material_id` é opcional e,
 * na 8b, só pode ser igual ao material do item enviado — o serviço recusa diferente apontando a
 * Etapa 8c. Ele está declarado aqui DE PROPÓSITO: sem a chave, o campo chegaria como `undefined`
 * ao serviço, a recusa da 8c nunca dispararia (o operador acharia que a transformação funcionou),
 * e a 8c ainda teria de mexer no schema para destravá-la.
 */
const RetornoRemessaSchema = z.object({
  nota_fiscal: z.string().optional(),
  itens: z.array(z.object({
    item_remessa_id: z.number().int().positive(),
    quantidade: z.number().gt(0, 'quantidade do retorno deve ser maior que zero'),
    material_id: z.number().int().positive().optional(),
    lote_id: z.number().int().positive().optional(),
    observacoes: z.string().optional(),
  })).min(1, 'informe ao menos um item retornado'),
});

// ── Transformacao no terceiro (Etapa 8c) ───────────────────────────────────────
/**
 * UMA linha de resultado de uma transformacao: a peca cortada, ou a sobra.
 *
 * `tipo_resultado` e OBRIGATORIO e NAO tem default. Um default 'PECA' pareceria conveniente e seria
 * a pior escolha possivel: a sobra viraria peca por omissao e entraria carregando rateio — que e
 * exatamente o que a decisao 4 do design existe para impedir (a sobra e UMA linha e uma FATIA
 * GRANDE, e e ela que envenena a media).
 *
 * O enum le de schema.TIPOS_RESULTADO, e nao de uma lista literal aqui: duas listas divergem na
 * primeira mudanca, e o servico recusaria um valor que o schema aceitou (ou o contrario).
 *
 * TODO campo que o servico usa precisa estar declarado: `validate()` troca req.body pelo parsed e
 * z.object DESCARTA chave nao declarada EM SILENCIO — `lote_id` e `observacoes` sao os candidatos
 * obvios a serem esquecidos aqui, e o teste `[schema] ... PRESERVA os cinco campos declarados`
 * existe por causa disso.
 */
const ResultadoTransformacaoSchema = z.object({
  material_id: z.number().int().positive(),
  quantidade: z.number().gt(0, 'quantidade do resultado deve ser maior que zero'),
  tipo_resultado: z.enum(TIPOS_RESULTADO),
  lote_id: z.number().int().positive().optional(),
  observacoes: z.string().optional(),
});

/**
 * Transformacao: a chapa deixa de existir e as pecas entram (Etapa 8c).
 *
 * OS DOIS NUMEROS SEPARADOS (decisao 1 do design) sao a razao de existir deste schema em vez de um
 * modo do RetornoRemessaSchema:
 *  - `quantidade_consumida` esta SEMPRE na unidade do ENVIADO e e a unica coisa que conta no teto
 *    do item — o teto da 8b continua valendo, intacto e comparavel;
 *  - `resultados[]` tem cada um o SEU material, a SUA quantidade e a SUA unidade, e NENHUM deles
 *    encosta no teto. Comparar 40 pecas (UN) com uma chapa de 100 (KG) seria somar laranja com maca.
 *
 * `custo_servico` e o valor TOTAL da nota do terceiro para AQUELA linha de transformacao — e ali
 * que a nota chega. Opcional: se em branco, nao entra no rateio. Sem estimativa, sem default.
 *
 * TODO campo que o servico usa precisa estar declarado: `validate()` troca req.body pelo parsed e
 * z.object DESCARTA chave nao declarada EM SILENCIO. `custo_servico` e `lote_id` sao os candidatos
 * obvios a serem esquecidos — o arquivo de teste rele cada um do banco depois do POST por isso.
 * E a outra ponta da mesma armadilha e boa: `custo_unitario_aplicado` NAO esta declarado, entao o
 * cliente nao consegue ditar o custo da peca pela API. Quem manda e o rateio.
 */
const TransformacaoRemessaSchema = z.object({
  nota_fiscal: z.string().optional(),
  itens: z.array(z.object({
    item_remessa_id: z.number().int().positive(),
    quantidade_consumida: z.number().gt(0, 'quantidade consumida da chapa deve ser maior que zero'),
    custo_servico: z.number().nonnegative().optional(),
    lote_id: z.number().int().positive().optional(),
    observacoes: z.string().optional(),
    resultados: z.array(ResultadoTransformacaoSchema).min(1, 'informe ao menos um resultado (peca ou sobra)'),
  })).min(1, 'informe ao menos um item transformado'),
});

/**
 * Encerramento. `destino` e `justificativa` são opcionais AQUI e obrigatórios NO SERVIÇO quando há
 * pendência — a exigência depende do saldo que sobrou, que o schema não tem como saber (remessa que
 * voltou inteira encerra sozinha, sem destino nenhum, e isso é correto). Deixar a regra só no
 * serviço evita duas fontes da mesma verdade.
 *
 * O `enum` do `destino` fica aqui e a lista canônica é `thirdPartyService.DESTINOS_ENCERRAMENTO`:
 * são as mesmas duas strings, e quem acrescentar um destino tem de mexer nos dois lugares — o
 * serviço recusaria o valor novo mesmo com o schema aceitando.
 */
const EncerramentoRemessaSchema = z.object({
  destino: z.enum(['PERDA_NO_TERCEIRO', 'CONSUMIDO_NO_PROCESSO']).optional(),
  justificativa: z.string().optional(),
});

const CancelamentoRemessaSchema = z.object({
  motivo: z.string().min(1, 'motivo é obrigatório'),
});

/**
 * PUT /sobras/:id (Etapa 9, Task 1). `status` só aceita o enum de STATUS_SOBRA (schema.js) — a
 * ilha antiga aceitava qualquer string, incluindo lixo, direto na coluna. `localizacao_id` é
 * nullable (mover a sobra "para nenhum lugar" precisa poder limpar o endereço); `reutilizavel`
 * não é nullable porque é uma flag booleana, não tem estado "ausente" que faça sentido além de
 * omitir a chave.
 */
const SobraUpdateSchema = z.object({
  status: z.enum(STATUS_SOBRA).optional(),
  localizacao_id: z.number().int().positive().nullable().optional(),
  observacoes: z.string().nullable().optional(),
  reutilizavel: z.boolean().optional(),
});

/**
 * POST /sobras/gerar-retalho (Etapa 9, Task 3) — o evento composto: baixa do material de origem +
 * `ENTRADA_RETALHO` do material-retalho + a linha dimensional da sobra.
 *
 * `baixar_original` e OBRIGATORIO e NAO tem default — mesma disciplina do `tipo_resultado` da 8c,
 * e pelo mesmo motivo: um default aqui escolheria sozinho um dos dois modos do design (decisao 2).
 * Com default `false`, um formulario que perdesse o campo creditaria retalho SEM baixar nada —
 * saldo do nada, em silencio, que e a doenca que esta etapa inteira existe para nao criar. Com
 * default `true`, o retorno de sobra do chao de fabrica (o modo em que a peca JA saiu do estoque)
 * baixaria de novo material que nao esta mais la. Quem chama declara o modo.
 *
 * `quantidade_baixa` e opcional AQUI e obrigatoria quando `baixar_original` — regra no
 * `superRefine` porque ela depende do outro campo, e repetida no servico porque o servico tambem e
 * chamado direto (por teste e, adiante, pela tela de requisicoes), onde o Zod nao passa.
 *
 * `lote_origem_id` fica opcional no schema mesmo sendo OBRIGATORIO quando a origem tem
 * `controle_lote`: a exigencia depende de uma coluna do MATERIAL, que o schema nao tem como ler —
 * mesma divisao de trabalho do EncerramentoRemessaSchema da 8b. Quem recusa e o servico.
 *
 * NAO EXISTE CAMPO DE CUSTO, e a ausencia e a regra (decisao 4): retalho entra a custo zero,
 * sempre. `z.object` DESCARTA chave nao declarada em silencio, entao um `custo_unitario` no body
 * nem chega ao servico — mesma armadilha boa de `custo_unitario_aplicado` no
 * TransformacaoRemessaSchema. A outra ponta da armadilha e ruim e vale o aviso de sempre: TODO
 * campo que o servico usa precisa estar declarado aqui, senao chega `undefined` e some sem erro.
 */
const GerarRetalhoSchema = z.object({
  material_origem_id: z.number().int().positive(),
  material_retalho_id: z.number().int().positive(),
  quantidade_retalho: z.number().gt(0, 'quantidade do retalho deve ser maior que zero').optional(),
  baixar_original: z.boolean(),
  quantidade_baixa: z.number().gt(0, 'quantidade baixada deve ser maior que zero').optional(),
  lote_origem_id: z.number().int().positive().nullable().optional(),
  localizacao_id: z.number().int().positive().nullable().optional(),
  // Vinculo da SAIDA (so tem efeito no modo baixar_original — REGRAS_VINCULO de SAIDA e 'qualquer').
  projeto_id: z.number().int().positive().nullable().optional(),
  os_id: z.number().int().positive().nullable().optional(),
  centro_custo_id: z.number().int().positive().nullable().optional(),
  justificativa: z.string().nullable().optional(),
  // Anexo dimensional (decisao 1): o que o catalogo nao tem onde guardar.
  dimensoes_originais: z.string().nullable().optional(),
  dimensoes_restantes: z.string().nullable().optional(),
  norma: z.string().nullable().optional(),
  espessura: z.number().nonnegative().nullable().optional(),
  diametro: z.number().nonnegative().nullable().optional(),
  largura: z.number().nonnegative().nullable().optional(),
  comprimento: z.number().nonnegative().nullable().optional(),
  peso_aproximado: z.number().nonnegative().nullable().optional(),
  material_descricao: z.string().nullable().optional(),
  observacoes: z.string().nullable().optional(),
  projeto_origem_id: z.number().int().positive().nullable().optional(),
  os_origem_id: z.number().int().positive().nullable().optional(),
}).superRefine((data, ctx) => {
  if (data.baixar_original && !(data.quantidade_baixa > 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['quantidade_baixa'],
      // Etapa 386 (RN-386.01): o validate() ja poe "Quantidade baixada:" na frente; era '... (baixar_original esta ligado)'.
      message: 'campo obrigatório ao baixar o material de origem',
    });
  }
});

/**
 * POST /sucateamentos (Etapa 9, Task 6) — a SOLICITACAO do processo de sucateamento.
 *
 * `justificativa` e OBRIGATORIA aqui, e nao "opcional no schema, exigida no servico" como
 * `quantidade_baixa` acima. A razao e a ordem dos acontecimentos: o motor exige justificativa em
 * `SUCATA` (movementRules.REGRAS_VINCULO), mas a baixa so e emitida na SEGUNDA assinatura — deixar
 * a exigencia para la significaria descobrir o campo vazio depois de duas pessoas ja terem
 * assinado, e a perna assinada nao se desfaz sem compensacao. O campo que o motor vai cobrar nasce
 * cobrado no formulario.
 *
 * `lote_id` fica opcional mesmo sendo OBRIGATORIO quando o material tem `controle_lote`: a
 * exigencia depende de uma coluna do MATERIAL, que o schema nao tem como ler. Mesma divisao de
 * trabalho de `EncerramentoRemessaSchema` (8b) e `GerarRetalhoSchema` (Task 3) — quem recusa e o
 * servico.
 *
 * `projeto_origem_id`/`os_origem_id` sao opcionais pelo mesmo motivo, um degrau acima: para
 * material NOSSO eles sao mesmo opcionais, e para material de CLIENTE a guarda do dono
 * (ownerRules) exige um dos dois E que ele seja do dono — coisa que so se sabe lendo o material e
 * o projeto/OS no banco.
 *
 * NAO EXISTE `status` NEM CAMPO DE APROVACAO AQUI, e a ausencia e a regra: `z.object` DESCARTA
 * chave nao declarada em silencio, entao um `{status:'APROVADO'}` ou um `aprovador_gestao_id` no
 * body nem chega ao servico. Sem isso, o processo inteiro de dupla aprovacao seria contornavel
 * pelo formulario de abertura — a mesma armadilha boa do custo em `GerarRetalhoSchema`.
 */
const SucateamentoCreateSchema = z.object({
  material_id: z.number().int().positive(),
  quantidade: z.number().gt(0, 'quantidade a sucatear deve ser maior que zero'),
  justificativa: z.string().trim().min(1, 'justificativa é obrigatória para sucatear'),
  lote_id: z.number().int().positive().nullable().optional(),
  sobra_id: z.number().int().positive().nullable().optional(),
  // Texto livre com sugestoes no front (aco carbono, inox, aluminio, cobre, cavaco, misto): a
  // taxonomia real e pergunta pendente ao cliente (decisao 9), e enum agora travaria a operacao
  // enquanto a resposta nao vem.
  classificacao: z.string().nullable().optional(),
  peso_estimado: z.number().nonnegative().nullable().optional(),
  projeto_origem_id: z.number().int().positive().nullable().optional(),
  os_origem_id: z.number().int().positive().nullable().optional(),
  observacoes: z.string().nullable().optional(),
});

/**
 * POST /nao-conformidades/:id/solicitar-sucateamento (Etapa 69, RN-04). Material, quantidade e lote
 * NAO existem aqui de proposito: sao DERIVADOS da inspecao da NC (a reprovada inteira — D4). O Zod
 * descarta em silencio o que o cliente mandar a mais (status, aprovadores, material_id, quantidade),
 * como no `SucateamentoCreateSchema`.
 */
const SucateamentoDoReprovadoSchema = z.object({
  justificativa: z.string().trim().min(1, 'justificativa é obrigatória para sucatear'),
  classificacao: z.string().nullable().optional(),
  peso_estimado: z.number().nonnegative().nullable().optional(),
  projeto_origem_id: z.number().int().positive().nullable().optional(),
  os_origem_id: z.number().int().positive().nullable().optional(),
  observacoes: z.string().nullable().optional(),
});

/**
 * PUT /sucateamentos/:id/destino (Etapa 9, Task 6) — o destino final, DEPOIS da baixa.
 *
 * O enum vem de `scrapDisposalStateMachine.DESTINOS_FINAIS`, importado, e nao reescrito aqui.
 * E uma correcao consciente do precedente de `EncerramentoRemessaSchema` logo acima, que repetiu o
 * enum a mao e documentou a duplicacao como armadilha conhecida: listas replicadas divergindo foi
 * o que este modulo passou a Etapa 8c inteira consertando.
 *
 * `valor_venda` obrigatorio SO em VENDIDA — e essa e a unica regra deste schema que depende de
 * outro campo, entao ela mora num `superRefine` (mesmo molde do `quantidade_baixa` de
 * `GerarRetalhoSchema`). Ela e repetida no servico porque o servico tambem e chamado direto (por
 * teste e, adiante, por outras telas), onde o Zod nao passa. Descarte nao exige valor: sucata
 * descartada normalmente nao rende nada, e exigir "0" seria pedir mentira formatada.
 */
const SucateamentoDestinoSchema = z.object({
  destino: z.enum(DESTINOS_FINAIS),
  valor_venda: z.number().positive('valor de venda deve ser maior que zero').nullable().optional(),
  comprovante_arquivo: z.string().nullable().optional(),
}).superRefine((data, ctx) => {
  if (data.destino === 'VENDIDA' && !(data.valor_venda > 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['valor_venda'],
      message: 'informe o valor da venda da sucata (destino VENDIDA)',
    });
  }
});

/**
 * Variante de `SucateamentoDestinoSchema` para a ROTA multipart (Task 7 — POST
 * /sucateamentos/:id/destino leva `comprovante` opcional via multer). O multer entrega TODO
 * campo de formulario como STRING, `valor_venda` incluso — `z.number()` puro rejeitaria com 400
 * QUALQUER submissao que viesse com arquivo anexado, mesmo com o valor certo digitado. `numFromForm`
 * (criado pelo mesmo motivo para `MaterialSchema`/`MaterialUpdateSchema`, ver o comentario dela
 * acima) resolve: `''`/`undefined` viram "ausente", string numerica vira `Number(...)`.
 *
 * `comprovante_arquivo` fica de fora deste schema de proposito: quem preenche esse campo e a
 * ROTA, a partir de `req.file.filename` depois do upload — nunca um valor que veio do corpo do
 * formulario. Aceitar um `comprovante_arquivo` arbitrario do cliente abriria a porta para
 * referenciar (ou sobrescrever a referencia de) um arquivo que o usuario nao enviou.
 */
const SucateamentoDestinoFormSchema = z.object({
  destino: z.enum(DESTINOS_FINAIS),
  valor_venda: numFromForm(z.number().positive('valor de venda deve ser maior que zero').nullable().optional()),
}).superRefine((data, ctx) => {
  if (data.destino === 'VENDIDA' && !(data.valor_venda > 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['valor_venda'],
      message: 'informe o valor da venda da sucata (destino VENDIDA)',
    });
  }
});

// ── Ferramentas (Etapa 9b, Task 2) ─────────────────────────────────────────────
const FerramentaCreateSchema = z.object({
  codigo_patrimonio: z.string().min(1),
  nome: z.string().min(1),
  tipo: z.string().nullable().optional(),
  setor_responsavel: z.string().nullable().optional(),
  material_id: z.number().int().positive().nullable().optional(),
  numero_serie: z.string().nullable().optional(),
  localizacao_id: z.number().int().positive().nullable().optional(),
  // aceita true/false E 0/1: o GET devolve a linha do SQLite (0/1) e o front repopula o form
  // com ela — um PUT de volta com 1 nao pode dar 400 (achado 9 da revisao do plano).
  exige_calibracao: z.union([z.boolean(), z.literal(0), z.literal(1)])
    .transform((v) => (v ? 1 : 0)).optional(),
  observacoes: z.string().nullable().optional(),
});
const FerramentaUpdateSchema = FerramentaCreateSchema.partial();

const EmprestimoSchema = z.object({
  colaborador_nome: z.string().min(1),
  colaborador_id: z.number().int().positive().nullable().optional(),
  setor: z.string().nullable().optional(),
  data_prevista_devolucao: z.string().nullable().optional(),
  observacoes: z.string().nullable().optional(),
});

const DevolucaoEmprestimoSchema = z.object({ observacoes: z.string().nullable().optional() });

/**
 * Calibracao (Etapa 9b, Task 3) — POST /ferramentas/:id/calibracoes e multipart (certificado
 * opcional via multer), entao so forma aqui: `data_calibracao`/`data_validade` chegam STRING e
 * ficam string (nao precisam virar Date — a comparacao validade>calibracao e feita no SERVICO,
 * nao aqui, porque o erro de regra de negocio tem mensagem literal do contrato e o erro do Zod
 * sai embrulhado em "Dados invalidos - ..." (validation.js:16-27) — ver o cabecalho do brief).
 */
const CalibracaoSchema = z.object({
  // Etapa 382 (B1919): o rotulo ("Data da calibração:", "Data de validade:") vem do formatZodError; eram 'data_calibracao é obrigatória'.
  data_calibracao: z.string().min(1, 'campo obrigatório'),
  data_validade: z.string().min(1, 'campo obrigatório'),
  observacoes: z.string().nullable().optional(),
});

/**
 * Bloqueio/desbloqueio/reencontro (Etapa 9b, Task 4) — RN-06/RN-10, mesmo schema para os tres:
 * justificativa obrigatoria com minimo 5 caracteres, exatamente como o design pede.
 */
const JustificativaSchema = z.object({
  justificativa: z.string().min(5),
});

// Manutencao (Etapa 9b, Task 4) — RN-07.
const ManutencaoSchema = z.object({
  descricao: z.string().min(1),
});

// Etapa 177 (RN-177.01): a lista fechada de condicao/destino e regra de negocio e mora no servico (literais do contrato),
// como o `tipo` da ocorrencia — aqui so a forma.
const ManutencaoConcluirSchema = z.object({
  observacoes: z.string().nullable().optional(),
  condicao: z.string().nullable().optional(),
  destino: z.string().optional(),
});

/**
 * Ocorrencia (Etapa 9b, Task 5) — POST /ferramentas/:id/ocorrencias e multipart (foto opcional
 * via multer), entao `tipo` fica `z.string().min(1)` aqui: a checagem `AVARIA|PERDA` e regra de
 * negocio (mensagem literal `"Tipo de ocorrência inválido"`) e mora no SERVICO, pelo mesmo motivo
 * de `data_validade > data_calibracao` em CalibracaoSchema — o Zod embrulharia em
 * "Dados invalidos - ...". `responsavel_colaborador_id` usa `numFromForm` (precedente
 * `schemas.js:~641`) porque campo de form chega STRING.
 */
const OcorrenciaSchema = z.object({
  tipo: z.string().min(1),
  descricao: z.string().min(1),
  responsavel_nome: z.string().nullable().optional(),
  responsavel_colaborador_id: numFromForm(z.number().int().positive().nullable().optional()),
});

/**
 * Assinatura de entrega (Etapa 15, Task 1) — POST /requisicoes/:id/assinatura-entrega é
 * multipart (arquivo `assinatura` obrigatório via multer), então aqui só a FORMA do campo de
 * texto: a obrigatoriedade do arquivo (`!req.file`) e o status da requisição são regra de
 * negócio com mensagem literal do contrato C1 — moram na rota e no serviço, pelo mesmo motivo
 * de CalibracaoSchema/OcorrenciaSchema acima (o Zod embrulharia em "Dados inválidos — ...").
 */
const AssinaturaEntregaFormSchema = z.object({
  recebedor_nome: z.string().trim().min(1).max(120),
});

/**
 * Anexo de documento (Etapa 32) — o body chega por multipart, entao TUDO e string:
 * `entidade_id` vem como '12'. `coerce` aqui e o mesmo movimento que `numFromForm` faz nos
 * schemas de formulario do modulo. A validacao da ENTIDADE contra o mapa fechado NAO esta aqui
 * de proposito: ela e regra de negocio com literal propria ("Entidade inválida para anexo") e
 * mora no servico, pelo mesmo motivo de CalibracaoSchema/OcorrenciaSchema — o Zod embrulharia
 * em "Dados inválidos — ...".
 */
const AnexoCreateSchema = z.object({
  entidade: z.string().min(1, 'Entidade é obrigatória'),
  entidade_id: z.coerce.number().int().positive('Registro inválido'),
  tipo: z.string().min(1, 'Tipo é obrigatório').max(60),
  descricao: z.string().max(300).optional(),
});

/**
 * Recebimento (Etapa 36, RN-11) — `tipo_recebimento` nas DUAS portas de escrita
 * (`POST /recebimentos` e `PUT /recebimentos/:id/fiscal`).
 */
// UMA literal para as DUAS portas: escrita a mao duas vezes, ela divergiria na primeira edicao e o
// operador veria texto diferente dependendo de qual porta recusou. A mensagem e propria porque o
// `z.enum` nu do Zod 4.4.3 responde EM INGLES e sem o valor recebido (medido na Fase 0), o que
// quebra a convencao de mensagens em portugues deste modulo.
// Continuacao 3 (Etapa 381, B1917): as opcoes como a tela as mostra (RecebimentosAlmoxarifado.js), nao o codigo guardado.
const TIPO_RECEBIMENTO_INVALIDO = 'forma de recebimento inválida (use Somente pela Nota Fiscal ou Por Pedido de Compra)';

// `looseObject`, NUNCA `object`: `validate()` substitui `req.body` por `parsed.data` e `z.object`
// descarta chave nao declarada — com `object`, `nota_fiscal` e `itens` SOMEM e todo POST valido
// responde 400 "Inclua ao menos um item" (`receiptService.js:126`). Quarta encarnacao do defeito
// ja comentado neste arquivo para `reserva_id`, `lote_id` e `series`.
// `.optional()` nao e estilo: `criarRecebimento` DERIVA o tipo quando o body nao traz (`:108`), e
// `recebimentoEntradaAtomica.api.test.js:192` / `alertaEventoJornada.api.test.js:82` chamam sem ele.
//
// (revisao final, R6) `itens` GANHOU schema, e o motivo e uma barreira que ficava desligada:
// SQLite tem tipagem fraca, entao `quantidade_esperada: 'abc'` era GRAVADO COMO TEXTO e a barreira
// de excedente da RN-18 — que le a coluna com `parseFloat` + `Number.isFinite` — dava `continue`
// naquele item. Mandar `'abc'` na criacao era a forma de desligar a RN-18 e depois receber
// qualquer quantidade. O conserto e na PORTA e nao na barreira: a barreira nao pode inventar um
// numero que ninguem informou.
// `z.coerce.number`, e nao `z.number()`: a tela manda `quantidade` de `<input>`, e `'5'` e payload
// legitimo. A mensagem vai nas DUAS pontas (construtor e `.positive()`) porque `'abc'` falha no
// `number` (vira NaN) e `0`/`-3` falham no `positive` — sem as duas, um dos casos sai em INGLES.
// `looseObject` no ITEM pelo mesmo motivo do objeto de fora: `z.object` descartaria `material_id`,
// `lote`, `series` e `observacoes`. E `itens` segue `.optional()`: no caminho PEDIDO_COMPRA o body
// nao traz itens, `criarRecebimento` os deriva do pedido.
const QTD_ITEM_INVALIDA = 'quantidade do item deve ser um número maior que zero';
const QTD_ESPERADA_ITEM_INVALIDA = 'quantidade esperada do item deve ser um número maior que zero';
const RecebimentoItemSchema = z.looseObject({
  quantidade: z.coerce.number({ message: QTD_ITEM_INVALIDA }).positive(QTD_ITEM_INVALIDA),
  quantidade_esperada: z.coerce.number({ message: QTD_ESPERADA_ITEM_INVALIDA })
    .positive(QTD_ESPERADA_ITEM_INVALIDA).optional(),
});
const RecebimentoCreateSchema = z.looseObject({
  tipo_recebimento: z.enum(TIPOS_RECEBIMENTO, { message: TIPO_RECEBIMENTO_INVALIDO }).optional(),
  itens: z.array(RecebimentoItemSchema).optional(),
  // Etapa 176 (RN-176.01): a OS opcional, com a regua da 171/172 (ausente/null/'' = sem; inteiro positivo, como numero ou
  // string de digitos; o resto -> `OS inválida`). Existencia, OS fechada, a OS do pedido e o dono moram no servico.
  os_id: osIdOpcional,
});
const RecebimentoFiscalSchema = z.looseObject({
  tipo_recebimento: z.enum(TIPOS_RECEBIMENTO, { message: TIPO_RECEBIMENTO_INVALIDO }).optional(),
});

module.exports = {
  TIPO_RECEBIMENTO_INVALIDO,
  CentroCustoSchema, AlmoxarifadoSchema, MovimentacaoSchema, TIPOS_MOVIMENTO_ROTA,
  LoteDaMovimentacaoV1Schema, // Etapa 202 (B1351): a v1 o usa; lista fechada — sem esta linha a v1 morre em undefined.safeParse

  RegularizacaoSchema, CancelamentoSchema, DevolucaoClienteSchema,
  MaterialSchema, MaterialUpdateSchema, IPI_DO_MATERIAL_INVALIDO, RequisicaoSchema, ItemRequisicaoSchema,
  ItemRemessaTerceiroSchema, RemessaTerceiroSchema, RetornoRemessaSchema,
  ResultadoTransformacaoSchema, TransformacaoRemessaSchema,
  EncerramentoRemessaSchema, CancelamentoRemessaSchema,
  SobraUpdateSchema, GerarRetalhoSchema,
  SucateamentoCreateSchema, SucateamentoDestinoSchema, SucateamentoDestinoFormSchema,
  SucateamentoDoReprovadoSchema,
  FerramentaCreateSchema, FerramentaUpdateSchema, EmprestimoSchema, DevolucaoEmprestimoSchema,
  CalibracaoSchema, JustificativaSchema, ManutencaoSchema, ManutencaoConcluirSchema,
  OcorrenciaSchema, AssinaturaEntregaFormSchema,
  // Etapa 32: este arquivo exporta por LISTA FECHADA, nao por spread — esquecer a linha aqui
  // deixa o binding `undefined` na extended e faz TODO POST /anexos morrer em
  // `undefined.safeParse`, 500 com stack, DEPOIS de o multer ja ter gravado.
  AnexoCreateSchema,
  // Etapa 36 (RN-11): as DUAS portas do recebimento. Mesma lista fechada, mesmo risco de 500 —
  // esquecer estas duas linhas deixa o binding `undefined` na extended e mata a rota em
  // `undefined.safeParse`, DEPOIS do gate de permissao.
  RecebimentoCreateSchema,
  RecebimentoFiscalSchema,
};
